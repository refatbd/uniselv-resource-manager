"""Tests for WebSocket Relay, TLS client tool governance and the PHP 8.5 readiness entry."""
import pathlib
import sqlite3
import tempfile
import unittest
from unittest import mock

from test_feature_prefs import make_db, grant  # also stubs pwd/grp/fcntl on Windows

import extra_features as xf
import feature_prefs
import platform_manager


class FakeCollector:
    def get_webuzo_users(self):
        return {'alice': {'uid': 1001, 'plan_name': 'pro'}, 'bob': {'uid': 1002, 'plan_name': 'basic'}}


INFO_UPGRADE = {'available': True, 'version': '2.4.68', 'wstunnel': False, 'upgrade_param': True,
                'modules': {m: True for m in xf.APACHE_MODULES_NEEDED}}


class RelayBlockTests(unittest.TestCase):
    def test_block_uses_upgrade_param_on_new_apache(self):
        block = xf.build_relay_block([{'path': '/app', 'port': 20001, 'upstream_tls': 0}], INFO_UPGRADE)
        self.assertIn('<Location "/app">', block)
        self.assertIn('ProxyPass "http://127.0.0.1:20001/app" upgrade=websocket', block)
        self.assertNotIn('SSLProxyEngine', block)
        self.assertTrue(block.startswith(xf.WS_BEGIN))

    def test_block_uses_wstunnel_on_old_apache_and_tls(self):
        info = dict(INFO_UPGRADE, upgrade_param=False, wstunnel=True)
        block = xf.build_relay_block([{'path': '/ws', 'port': 20002, 'upstream_tls': 1}], info)
        self.assertIn('ProxyPass "wss://127.0.0.1:20002/ws"', block)
        self.assertIn('SSLProxyEngine On', block)

    def test_split_keeps_other_content(self):
        text = '# Reverb\nRewriteEngine On\n' + xf.build_relay_block([{'path': '/a', 'port': 1, 'upstream_tls': 0}], INFO_UPGRADE)
        rest, ok = xf._split_block(text)
        self.assertTrue(ok)
        self.assertEqual(rest, '# Reverb\nRewriteEngine On\n')

    def test_split_refuses_malformed(self):
        _, ok = xf._split_block(xf.WS_BEGIN + '\nfoo\n')
        self.assertFalse(ok)

    def test_apache_readiness_needs_proxy_and_websocket_support(self):
        self.assertTrue(xf._apache_ready(INFO_UPGRADE)[0])
        self.assertFalse(xf._apache_ready(dict(INFO_UPGRADE, upgrade_param=False, wstunnel=False))[0])
        self.assertFalse(xf._apache_ready(dict(INFO_UPGRADE, modules={'proxy_module': False}))[0])


class RelayFlowTests(unittest.TestCase):
    def setUp(self):
        self.db = make_db()
        self.tmp = tempfile.TemporaryDirectory()
        self.conf_dir = pathlib.Path(self.tmp.name)
        feature_prefs.initialize(self.db, ['alice', 'bob'], lambda u: platform_manager.get_user_platform_grants(self.db, u))
        self.patches = [
            mock.patch.object(platform_manager, 'APACHE_CONF_DIR', self.conf_dir),
            mock.patch.object(xf, 'apache_info', return_value=INFO_UPGRADE),
            mock.patch.object(xf, 'user_domains', side_effect=lambda u: {'alice': ['alice.com'], 'bob': ['bob.com']}.get(u, [])),
            mock.patch.object(xf, 'user_port_range', return_value=(20000, 20009, {'reverb_port': 20001})),
            mock.patch.object(xf, '_managed_domains_on_disk', side_effect=lambda: [p.stem for p in self.conf_dir.glob('*.conf')
                                                                                  if xf.WS_BEGIN in p.read_text()]),
        ]
        for p in self.patches:
            p.start()
        self.apache = mock.patch.object(xf, '_apache_cmd', return_value=(True, 'Syntax OK'))
        self.apache_cmd = self.apache.start()

    def tearDown(self):
        self.apache.stop()
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def allow(self, user='alice'):
        grant(self.db, user, xf.WSRELAY_KEY)
        feature_prefs.set_choice(self.db, user, xf.WSRELAY_KEY, True)

    def save(self, **kw):
        params = {'op': 'save', 'domain': 'alice.com', 'path': '/app', 'port': 20001}
        params.update(kw)
        return xf.save_user_wsrelay(FakeCollector(), self.db, 'alice', 'alice', params)

    def test_not_allowed_is_refused(self):
        res = self.save()
        self.assertIn('error', res)
        self.assertEqual(res['status_code'], 403)

    def test_new_grant_starts_off_until_customer_switches_on(self):
        grant(self.db, 'alice', xf.WSRELAY_KEY)
        self.assertIn('Feature Switches', self.save()['error'])

    def test_save_writes_block_and_reloads(self):
        self.allow()
        res = self.save()
        self.assertTrue(res.get('success'), res)
        text = (self.conf_dir / 'alice.com.conf').read_text()
        self.assertIn('ProxyPass "http://127.0.0.1:20001/app" upgrade=websocket', text)
        self.assertEqual([c.args[0] for c in self.apache_cmd.call_args_list], ['configtest', 'graceful'])

    def test_validation(self):
        self.allow()
        self.assertIn('error', self.save(domain='bob.com'))           # not her domain
        self.assertIn('error', self.save(path='/'))                   # whole site
        self.assertIn('error', self.save(path='/a b'))                # bad characters
        self.assertIn('error', self.save(path='/../etc'))
        self.assertIn('error', self.save(port=8080))                  # not her port
        self.assertIn('error', self.save(path='/x"\nProxyPass /'))   # injection attempt

    def test_configtest_failure_restores_file(self):
        self.allow()
        (self.conf_dir / 'alice.com.conf').write_text('# custom admin line\n')
        self.apache_cmd.side_effect = lambda c: (False, 'Syntax error') if c == 'configtest' else (True, '')
        res = self.save()
        self.assertFalse(res.get('success'))
        self.assertIn('configtest failed', res['error'])
        self.assertEqual((self.conf_dir / 'alice.com.conf').read_text(), '# custom admin line\n')

    def test_revoke_removes_route_from_apache(self):
        self.allow()
        self.save()
        grant(self.db, 'alice', xf.WSRELAY_KEY, 0)
        res = xf.reconcile_ws_relays(FakeCollector(), self.db)
        self.assertEqual(res['changed'], 1)
        self.assertFalse((self.conf_dir / 'alice.com.conf').exists())

    def test_customer_switch_off_and_global_off_remove_routes(self):
        self.allow()
        self.save()
        feature_prefs.set_choice(self.db, 'alice', xf.WSRELAY_KEY, False)
        xf.reconcile_ws_relays(FakeCollector(), self.db)
        self.assertFalse((self.conf_dir / 'alice.com.conf').exists())
        feature_prefs.set_choice(self.db, 'alice', xf.WSRELAY_KEY, True)
        xf.reconcile_ws_relays(FakeCollector(), self.db)
        self.assertTrue((self.conf_dir / 'alice.com.conf').exists())
        xf.set_wsrelay_global(FakeCollector(), self.db, 'root', False)
        self.assertFalse((self.conf_dir / 'alice.com.conf').exists())

    def test_reconcile_is_idempotent(self):
        self.allow()
        self.save()
        self.apache_cmd.reset_mock()
        self.assertEqual(xf.reconcile_ws_relays(FakeCollector(), self.db)['changed'], 0)
        self.apache_cmd.assert_not_called()

    def test_other_account_cannot_take_path_or_delete(self):
        self.allow()
        rid = self.save()['routes'][0]['id']
        self.allow('bob')
        res = xf.save_user_wsrelay(FakeCollector(), self.db, 'bob', 'bob', {'op': 'delete', 'id': rid})
        self.assertEqual(res.get('status_code'), 404)

    def test_rate_limit(self):
        self.allow()
        for i in range(xf.WS_MAX_CHANGES_PER_HOUR):
            platform_manager._record_audit(self.db, 'alice', 'ws_relay_save', 'alice', {})
        self.assertEqual(self.save().get('status_code'), 429)


class TlsClientTests(unittest.TestCase):
    def test_name_pattern(self):
        for ok in ('curl_chrome131', 'curl_ff117', 'curl-impersonate-chrome', 'utls-client', 'curl_safari17_0'):
            self.assertTrue(xf.TLS_NAME_RE.match(ok), ok)
        for bad in ('curl', 'chrome', 'python3', 'curl_config'):
            self.assertFalse(xf.TLS_NAME_RE.match(bad), bad)

    def test_vet_rejects_paths_outside_allowed_folders(self):
        self.assertFalse(xf._vet_binary('/home/alice/curl_chrome131')[0])
        self.assertFalse(xf._vet_binary('/usr/local/bin/../../home/x')[0])

    def test_user_info_needs_grant_switch_and_global(self):
        db = make_db()
        feature_prefs.initialize(db, ['alice'], lambda u: platform_manager.get_user_platform_grants(db, u))
        with mock.patch.object(xf, 'discover_tls_binaries', return_value=[
                {'path': '/usr/local/bin/curl_chrome131', 'name': 'curl_chrome131', 'kind': 'curl-impersonate', 'usable': True, 'problem': ''}]):
            self.assertFalse(xf.get_user_tlsclient(FakeCollector(), db, 'alice')['effective_allowed'])
            grant(db, 'alice', xf.TLSCLIENT_KEY)
            feature_prefs.set_choice(db, 'alice', xf.TLSCLIENT_KEY, True)
            info = xf.get_user_tlsclient(FakeCollector(), db, 'alice')
            self.assertFalse(info['effective_allowed'])          # off for the server by default
            self.assertIn('administrator', info['note'])
            xf._save_setting(db, 'platform_tlsclient_enabled', '1')
            info = xf.get_user_tlsclient(FakeCollector(), db, 'alice')
            self.assertTrue(info['effective_allowed'])
            self.assertEqual(info['default_path'], '/usr/local/bin/curl_chrome131')


class Php85ReadinessTests(unittest.TestCase):
    def test_readiness_has_php85_entry(self):
        db = make_db()
        with mock.patch.object(platform_manager, '_php85_readiness', return_value={'key': 'php85', 'installed': True}):
            r = platform_manager.get_laravel_stack_readiness(db)
        self.assertIn('php85', r)

    def test_version_compare(self):
        self.assertGreaterEqual(xf._ver_tuple('OpenSSL 3.5.10 1 Jul 2026'), (3, 5))
        self.assertLess(xf._ver_tuple('OpenSSL/3.0.13'), (3, 5))


if __name__ == '__main__':
    unittest.main()
