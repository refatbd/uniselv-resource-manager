"""Agent background-scan cost: probes that only rerun when their inputs change.

The governance scan runs every minute. Before 1.9.2 every scan started one PHP
process per version for INI values, two more per version for the OpenSwoole
matrix, an `httpd -t`, and read the whole last hour of the journal (~1.3 s CPU
a minute in total). These tests pin the caches and the incremental journal read.
Nothing here starts PHP, systemd or journalctl.
"""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import errno
import json
import os
import pathlib
import struct
import sys
import tempfile
import time
import types
import unittest
from unittest import mock

if sys.platform == 'win32':
    for _mod_name in ('pwd', 'grp', 'fcntl'):
        if _mod_name not in sys.modules:
            _stub = types.ModuleType(_mod_name)
            _stub.getpwnam = lambda name: None
            _stub.getpwuid = lambda uid: None
            _stub.getgrnam = lambda name: None
            _stub.getgrgid = lambda gid: None
            _stub.flock = lambda *a, **k: None
            _stub.LOCK_EX = 2
            _stub.LOCK_NB = 4
            _stub.LOCK_UN = 8
            sys.modules[_mod_name] = _stub

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'agent'))

import runtime_governance as rg  # noqa: E402
import openswoole_manager as om  # noqa: E402
import openssl_runtime as osr  # noqa: E402
import extra_features as xf  # noqa: E402


def make_php(apps, version='php84', php_config=True):
    base = pathlib.Path(apps) / version
    (base / 'bin').mkdir(parents=True)
    (base / 'etc' / 'php.d').mkdir(parents=True)
    for rel in ['bin/php'] + (['bin/php-config'] if php_config else []):
        (base / rel).write_text('#!/bin/sh\n', encoding='utf-8')
        os.chmod(base / rel, 0o755)
    (base / 'etc' / 'php.ini').write_text('memory_limit=128M\n', encoding='utf-8')
    (base / 'etc' / 'php.d' / 'custom.ini').write_text('a=1\n', encoding='utf-8')
    return base


def bump(path, text):
    path.write_text(text, encoding='utf-8')
    later = time.time() + 5
    os.utime(path, (later, later))


class PhpValuesCacheTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.base = make_php(td.name)
        self.calls = []

        def command(args, timeout=20):
            self.calls.append(args)
            return 0, json.dumps({'memory_limit': '128M'})
        for patcher in (mock.patch.object(rg, 'APPS', pathlib.Path(td.name)),
                        mock.patch.object(rg, 'command', command),
                        mock.patch.dict(rg._php_values_cache, clear=True)):
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_unchanged_ini_files_reuse_the_values(self):
        first = rg.php_values('php84', ['memory_limit'])
        second = rg.php_values('php84', ['memory_limit'])
        self.assertEqual(first, second)
        self.assertEqual(len(self.calls), 1)

    def test_changed_or_new_ini_file_runs_php_again(self):
        rg.php_values('php84', ['memory_limit'])
        bump(self.base / 'etc' / 'php.ini', 'memory_limit=256M\n')
        rg.php_values('php84', ['memory_limit'])
        (self.base / 'etc' / 'php.d' / 'zz-new.ini').write_text('b=2\n', encoding='utf-8')
        rg.php_values('php84', ['memory_limit'])
        self.assertEqual(len(self.calls), 3)

    def test_other_keys_and_expired_entries_are_queried(self):
        rg.php_values('php84', ['memory_limit'])
        rg.php_values('php84', ['memory_limit', 'max_execution_time'])
        self.assertEqual(len(self.calls), 2)
        with mock.patch.object(rg, 'PHP_VALUES_TTL', -1):
            rg.php_values('php84', ['memory_limit'])
        self.assertEqual(len(self.calls), 3)

    def test_callers_cannot_change_the_cached_copy(self):
        rg.php_values('php84', ['memory_limit'])['memory_limit'] = 'tampered'
        self.assertEqual(rg.php_values('php84', ['memory_limit'])['memory_limit'], '128M')


class RuntimeStatesTests(unittest.TestCase):
    def test_one_systemctl_call_for_all_three_units(self):
        calls = []
        with mock.patch.object(rg, 'command', lambda args, timeout=20: calls.append(args) or (3, 'active\nactivating\ninactive')):
            self.assertEqual(rg.runtime_states('php84'), ('active', 'activating', 'inactive'))
        self.assertEqual(calls, [['systemctl', 'is-active', 'wpiso-manager-php84.service',
                                  'wpiso-health-php84.service', 'php-fpm84.service']])

    def test_unexpected_output_falls_back_to_one_call_per_unit(self):
        answers = iter([(1, ''), (0, 'active'), (0, 'active'), (3, 'failed')])
        with mock.patch.object(rg, 'command', lambda args, timeout=20: next(answers)):
            self.assertEqual(rg.runtime_states('php84'), ('active', 'active', 'failed'))


class JournalDiagnosticsTests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.answers = []
        patcher = mock.patch.dict(rg._journal_state, {'cursor': None, 'rows': []})
        patcher.start()
        self.addCleanup(patcher.stop)

        def command(args, timeout=20):
            self.calls.append(args)
            return self.answers.pop(0)
        patcher = mock.patch.object(rg, 'command', command)
        patcher.start()
        self.addCleanup(patcher.stop)

    @staticmethod
    def event(reason, at=None, unit='wpiso-fpm-php84-test.service'):
        return json.dumps({'event': 'php_proxy', 'at': time.time() if at is None else at, 'unit': unit, 'reason': reason})

    def test_first_scan_reads_the_hour_then_only_new_lines(self):
        self.answers = [(0, '\n'.join([self.event('relay_io_error'), self.event('runtime_grant_grown'), '-- cursor: c1'])),
                        (0, '\n'.join([self.event('queue_full'), '-- cursor: c2'])),
                        (0, '')]
        first = rg.diagnostics()
        second = rg.diagnostics()
        third = rg.diagnostics()
        self.assertIn('SYSLOG_IDENTIFIER=python3', self.calls[0])
        self.assertIn('--since=-1h', self.calls[0])
        self.assertIn('--after-cursor=c1', self.calls[1])
        self.assertIn('--after-cursor=c2', self.calls[2], 'an empty read keeps the last cursor')
        self.assertEqual(first['counts'], {'relay_io_error': 1})
        self.assertEqual(second['counts'], {'relay_io_error': 1, 'queue_full': 1})
        self.assertEqual(third['counts'], second['counts'])
        self.assertTrue(third['available'])

    def test_events_older_than_an_hour_drop_out(self):
        self.answers = [(0, '\n'.join([self.event('queue_full', at=time.time() - 3700), self.event('queue_full'), '-- cursor: c1']))]
        self.assertEqual(rg.diagnostics()['counts'], {'queue_full': 1})

    def test_lost_cursor_starts_over_from_the_last_hour(self):
        self.answers = [(0, '\n'.join([self.event('queue_full'), '-- cursor: old'])),
                        (1, ''),
                        (0, '\n'.join([self.event('request_deadline'), '-- cursor: fresh']))]
        rg.diagnostics()
        result = rg.diagnostics()
        self.assertIn('--after-cursor=old', self.calls[1])
        self.assertIn('--since=-1h', self.calls[2])
        self.assertEqual(result['counts'], {'request_deadline': 1})
        self.assertEqual(rg._journal_state['cursor'], 'fresh')

    def test_visitor_disconnects_are_not_counted_as_failures(self):
        self.answers = [(0, '\n'.join([self.event('client_closed'), self.event('relay_io_error'), '-- cursor: c1']))]
        self.assertEqual(rg.diagnostics()['counts'], {'relay_io_error': 1})

    def test_failed_read_reports_unavailable(self):
        self.answers = [(1, '')]
        result = rg.diagnostics()
        self.assertFalse(result['available'])
        self.assertIn('unavailable', result['error'])


class OpenSwooleProbeCacheTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.apps = pathlib.Path(td.name) / 'apps'
        self.base = make_php(self.apps)
        self.ext = pathlib.Path(td.name) / 'ext'
        self.ext.mkdir()
        self.calls = []

        def run(args, **kwargs):
            self.calls.append(args[0])
            if args[0].endswith('php-config'):
                return types.SimpleNamespace(returncode=0, stdout=str(self.ext) + '\n', stderr='')
            return types.SimpleNamespace(returncode=0, stdout=json.dumps(
                {'ver': '8.4.1', 'id': 80401, 'ext_dir': str(self.ext), 'loaded': False, 'ext_ver': ''}), stderr='')
        for patcher in (mock.patch.object(om.subprocess, 'run', run),
                        mock.patch.dict(om._probe_cache, clear=True),
                        mock.patch.object(om, 'STATE_FILE', pathlib.Path(td.name) / 'state.json')):
            patcher.start()
            self.addCleanup(patcher.stop)

    def discover(self):
        return om.discover_php_versions(apps_dir=self.apps)['php84']

    def test_unchanged_php_is_probed_once(self):
        first = self.discover()
        second = self.discover()
        self.assertEqual(len(self.calls), 2, 'php + php-config once, then cached')
        for key in ('php_version', 'php_version_id', 'extension_dir', 'php_config_ext_dir', 'loaded', 'status'):
            self.assertEqual(first[key], second[key], key)
        self.assertEqual(second['php_version'], '8.4.1')

    def test_new_ini_or_installed_extension_probes_again(self):
        self.discover()
        (self.base / 'etc' / 'php.d' / 'openswoole.ini').write_text('extension=openswoole.so\n', encoding='utf-8')
        self.assertEqual(self.discover()['status'], 'broken_ini')
        (self.ext / 'openswoole.so').write_bytes(b'\0')
        self.discover()
        self.assertEqual(len(self.calls), 6)

    def test_failed_probe_is_not_cached(self):
        with mock.patch.object(om.subprocess, 'run', side_effect=OSError('boom')):
            self.assertIn('PHP probe error', self.discover()['last_error'])
        self.discover()
        self.assertEqual(len(self.calls), 2)


class ApacheCheckCacheTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.httpd = pathlib.Path(td.name) / 'apache2' / 'bin' / 'httpd'
        self.httpd.parent.mkdir(parents=True)
        self.httpd.write_text('x', encoding='utf-8')
        self.results = []
        self.calls = 0

        def run(args, env=None, timeout=30):
            self.calls += 1
            rc = self.results.pop(0) if self.results else 0
            return types.SimpleNamespace(returncode=rc, stdout='', stderr='' if rc == 0 else 'Syntax error')
        for patcher in (mock.patch.object(osr, 'APPS', pathlib.Path(td.name)),
                        mock.patch.object(osr, '_run', run),
                        mock.patch.object(osr, 'preload_env', lambda build: {}),
                        mock.patch.dict(osr._apache_checks, clear=True)):
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_passing_check_is_reused_for_the_same_build(self):
        self.assertTrue(osr.verify_apache('/opt/ssl-a')['ok'])
        self.assertTrue(osr.verify_apache('/opt/ssl-a')['ok'])
        self.assertEqual(self.calls, 1)
        osr.verify_apache('/opt/ssl-b')
        self.assertEqual(self.calls, 2)

    def test_failures_are_checked_again_every_time(self):
        self.results = [1, 0]
        self.assertFalse(osr.verify_apache('/opt/ssl-a')['ok'])
        self.assertTrue(osr.verify_apache('/opt/ssl-a')['ok'])
        self.assertEqual(self.calls, 2)

    def test_upgraded_httpd_is_checked_again(self):
        osr.verify_apache('/opt/ssl-a')
        bump(self.httpd, 'xy')
        osr.verify_apache('/opt/ssl-a')
        self.assertEqual(self.calls, 2)


def acl_blob(*entries):
    return struct.pack('<I', 2) + b''.join(struct.pack('<HHI', tag, perm, ident) for tag, perm, ident in entries)


class TlsAclSyncTests(unittest.TestCase):
    """The 5-minute TLS permission sync changes only entries that differ."""
    UNSET = 0xFFFFFFFF

    def test_reads_named_users_and_mask_from_the_xattr(self):
        blob = acl_blob((0x01, 7, self.UNSET), (0x02, 5, 1004), (0x02, 7, 1018), (0x04, 5, self.UNSET),
                        (0x10, 5, self.UNSET), (0x20, 0, self.UNSET))
        with mock.patch.object(xf.os, 'getxattr', create=True, return_value=blob):
            self.assertEqual(xf._acl_entries('/x'), {'users': {1004: 5, 1018: 7}, 'mask': 5})

    def test_no_acl_and_unreadable_acl(self):
        with mock.patch.object(xf.os, 'getxattr', create=True, side_effect=OSError(errno.ENODATA, 'no data')):
            self.assertEqual(xf._acl_entries('/x'), {'users': {}, 'mask': None})
        with mock.patch.object(xf.os, 'getxattr', create=True, side_effect=OSError(errno.EACCES, 'denied')):
            self.assertIsNone(xf._acl_entries('/x'))
        with mock.patch.object(xf.os, 'getxattr', create=True, return_value=b'\x02\x00\x00\x00\x01'):
            self.assertIsNone(xf._acl_entries('/x'), 'a malformed ACL is never trusted')

    def test_needs_change(self):
        acl = {'users': {1004: 5, 1018: 7}, 'mask': 5}
        self.assertFalse(xf._acl_needs_change(acl, 1004, True))
        self.assertTrue(xf._acl_needs_change(acl, 1018, True), 'rwx is narrowed to r-x')
        self.assertTrue(xf._acl_needs_change(acl, 1004, False))
        self.assertFalse(xf._acl_needs_change(acl, 1023, False))
        self.assertTrue(xf._acl_needs_change(acl, 1023, True))
        self.assertTrue(xf._acl_needs_change({'users': {1004: 5}, 'mask': 0}, 1004, True), 'masked entry is re-applied')
        self.assertTrue(xf._acl_needs_change(None, 1004, False), 'unknown ACL: apply as before')
        self.assertTrue(xf._acl_needs_change(acl, None, False), 'unknown uid: apply as before')

    @unittest.skipUnless(os.name == 'posix', 'POSIX permissions')
    def test_sync_only_runs_setfacl_for_differences(self):
        import pwd
        me = pwd.getpwuid(os.getuid()).pw_name
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        tools = []
        for name in ('curl_chrome100', 'curl_chrome101'):
            path = pathlib.Path(td.name) / name
            path.write_text('#!/bin/sh\n', encoding='utf-8')
            os.chmod(path, 0o750)
            tools.append(str(path))
        calls = []
        acls = {}
        for patcher in (mock.patch.object(xf, 'discover_tls_binaries', return_value=[{'path': t, 'usable': True} for t in tools]),
                        mock.patch.object(xf, '_settings', return_value={'platform_tlsclient_enabled': '1'}),
                        mock.patch.object(xf, '_users', return_value={me: {}, 'nobody': {}}),
                        mock.patch.object(xf.pm, 'get_user_platform_permissions',
                                          side_effect=lambda db, user: {xf.TLSCLIENT_KEY: user == me}),
                        mock.patch.object(xf, '_acl_entries', side_effect=lambda path: acls.get(path, {'users': {}, 'mask': None})),
                        mock.patch.object(xf.subprocess, 'run', side_effect=lambda args, **kw: calls.append(args))):
            patcher.start()
            self.addCleanup(patcher.stop)
        first = xf.sync_tls_permissions(None, ':memory:')
        setfacl = [c for c in calls if c[0] == 'setfacl']
        self.assertEqual(setfacl, [['setfacl', '-m', f'u:{me}:rx', t] for t in tools])
        self.assertEqual(first['aclChanges'], 2)
        calls.clear()
        acls.update({t: {'users': {os.getuid(): 5}, 'mask': 5} for t in tools})
        second = xf.sync_tls_permissions(None, ':memory:')
        self.assertEqual([c for c in calls if c[0] in ('setfacl', 'chmod')], [])
        self.assertEqual(second['aclChanges'], 0)
        self.assertEqual([u['allowed'] for u in second['users']], [u['allowed'] for u in first['users']])


if __name__ == '__main__':
    unittest.main()
