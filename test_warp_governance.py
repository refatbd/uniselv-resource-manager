"""Unit & security tests for Cloudflare WARP Proxy Governance & Access Control."""
import os
import pathlib
import sqlite3
import subprocess
import sys
import tempfile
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

import agent_daemon
import ipc_server as ipc_mod
import platform_manager as pm
import schema
from _resman_test_support import sandbox_agent_modules

sandbox_agent_modules()


class _FakeCollector:
    def __init__(self, db_path, users=None, limits_by_uid=None):
        self.db_path = db_path
        self.users = users or {
            'starter1': {'uid': 1001, 'plan_name': 'starter', 'domain': 'starter.example.com', 'owner': 'root'},
            'pro1': {'uid': 1002, 'plan_name': 'pro', 'domain': 'pro.example.com', 'owner': 'res1'},
        }
        self.limits_by_uid = limits_by_uid or {
            1001: {'cpuquota': 100, 'mem_max': 512 * 1024 * 1024, 'maxtask': 64},
            1002: {'cpuquota': 400, 'mem_max': 2048 * 1024 * 1024, 'maxtask': 256},
        }
        self.events = []

    def get_webuzo_users(self):
        return dict(self.users)

    def get_user_limits(self, uid, plan_name=''):
        return dict(self.limits_by_uid.get(uid, {'cpuquota': 100, 'mem_max': 512 * 1024 * 1024, 'maxtask': 64}))


class WarpGovernanceTestCase(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.base = pathlib.Path(self._tmp.name)
        self.db_path = str(self.base / 'test_warp.db')
        schema.init_db(self.db_path)
        self.collector = _FakeCollector(self.db_path)

    def tearDown(self):
        self._tmp.cleanup()

    def test_warp_permission_default_and_save(self):
        self.assertIn('platform_warp', pm.PLATFORM_PERMISSION_KEYS)
        self.assertFalse(pm.PLATFORM_PERMISSION_DEFAULTS.get('platform_warp'))
        perms = pm.get_user_platform_permissions(self.db_path, 'starter1')
        self.assertFalse(perms.get('platform_warp'))

        with mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True, 'synced_count': 2}) as sync_mock:
            res = pm.save_user_warp_permissions(self.collector, self.db_path, 'root', {'starter1': 1, 'pro1': 0})
            self.assertTrue(res['success'])
            self.assertTrue(res['applied']['starter1'])
            self.assertFalse(res['applied']['pro1'])
            sync_mock.assert_called_once()

        self.assertTrue(pm.get_user_platform_permissions(self.db_path, 'starter1').get('platform_warp'))
        self.assertFalse(pm.get_user_platform_permissions(self.db_path, 'pro1').get('platform_warp'))

    def test_warp_settings_port_validation_and_license_semantics(self):
        # Allocate a tenant port block to verify collision rejection
        with mock.patch.object(pm, 'APP_SOCKET_ROOT', self.base / 'run_apps'), \
             mock.patch.object(pm, '_is_port_open', return_value=False):
            alloc = pm.ensure_account_port_allocation(self.collector, self.db_path, 'starter1')
            colliding_port = alloc['ports']['reverb_port']

        for bad_port in ('abc', 80, 443, 2005, 6379, 9154, 1023, 70000, colliding_port):
            res = pm.save_warp_settings(self.collector, self.db_path, 'root', bad_port)
            self.assertFalse(res['success'], f'Port {bad_port} should have been rejected')

        # Valid port + license key application
        fake_cli = self.base / 'warp-cli'
        fake_cli.write_text('#!/bin/sh\n', encoding='utf-8')
        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['warp-cli'], 0, 'Success\n', '')) as run_mock:
            res = pm.save_warp_settings(
                self.collector, self.db_path, 'root', 40100, license_key='SECRET-WARP-KEY-1234'
            )
            self.assertTrue(res['success'])
            settings = pm.load_platform_settings(self.db_path)
            self.assertEqual(settings['platform_warp_proxy_port'], '40100')
            self.assertEqual(settings['platform_warp_license_configured'], '1')
            # Ensure license key is never echoed in status payload
            self.assertNotIn('SECRET-WARP-KEY-1234', str(res))
            cmds = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any('license' in cmd and 'SECRET-WARP-KEY-1234' in cmd for cmd in cmds))

            # Blank license_key must preserve existing license flag
            run_mock.reset_mock()
            res2 = pm.save_warp_settings(self.collector, self.db_path, 'root', 40102, license_key='')
            self.assertTrue(res2['success'])
            settings2 = pm.load_platform_settings(self.db_path)
            self.assertEqual(settings2['platform_warp_proxy_port'], '40102')
            self.assertEqual(settings2['platform_warp_license_configured'], '1')

            # Explicit reset_license=True reverts registration to Free and clears flag
            run_mock.reset_mock()
            res3 = pm.save_warp_settings(self.collector, self.db_path, 'root', 40102, reset_license=True)
            self.assertTrue(res3['success'])
            settings3 = pm.load_platform_settings(self.db_path)
            self.assertEqual(settings3['platform_warp_license_configured'], '0')
            cmds3 = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any('registration' in cmd and 'delete' in cmd for cmd in cmds3))
            self.assertTrue(any('registration' in cmd and 'new' in cmd for cmd in cmds3))

    def test_build_warp_nftables_ruleset(self):
        rules_on = pm.build_warp_nftables_ruleset(40000, globally_enabled=True, allowed_uids=[1001, 1005])
        self.assertIn('table inet uniselv_warp', rules_on)
        self.assertIn('oifname "lo" tcp dport 40000 meta skuid 0 accept', rules_on)
        self.assertIn('oifname "lo" tcp dport 40000 meta skuid { 1001, 1005 } accept', rules_on)
        self.assertIn('oifname "lo" tcp dport 40000 counter reject with tcp reset', rules_on)

        rules_off = pm.build_warp_nftables_ruleset(40000, globally_enabled=False, allowed_uids=[1001])
        self.assertNotIn('1001', rules_off)
        self.assertIn('oifname "lo" tcp dport 40000 meta skuid 0 accept', rules_off)
        self.assertIn('oifname "lo" tcp dport 40000 counter reject with tcp reset', rules_off)

    def test_install_uninstall_and_global_toggle_commands(self):
        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_detect_distro', return_value={'id': 'ubuntu', 'family': 'debian', 'codename': 'noble'}), \
             mock.patch.object(pm, '_write_warp_apt_sources', return_value=None), \
             mock.patch.object(pm, '_remove_warp_apt_sources', return_value=None), \
             mock.patch.object(pm, '_find_warp_cli', return_value='/usr/bin/warp-cli'), \
             mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}), \
             mock.patch.object(pm, 'get_warp_engine_status', return_value={'success': True, 'installed': True}), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['cmd'], 0, 'Success\n', '')) as run_mock:
            inst = pm.install_warp_engine(self.collector, self.db_path, actor='root')
            self.assertTrue(inst['success'])
            cmds = [c.args[0] for c in run_mock.call_args_list]
            mode_idx = next(i for i, cmd in enumerate(cmds) if 'mode' in cmd and 'proxy' in cmd)
            port_idx = next(i for i, cmd in enumerate(cmds) if 'proxy' in cmd and 'port' in cmd)
            conn_idx = next(i for i, cmd in enumerate(cmds) if 'connect' in cmd)
            self.assertLess(mode_idx, conn_idx)
            self.assertLess(port_idx, conn_idx)

            run_mock.reset_mock()
            tog_off = pm.set_warp_global_toggle(self.collector, self.db_path, actor='root', enabled=False)
            self.assertTrue(tog_off['success'])
            self.assertEqual(pm.load_platform_settings(self.db_path)['platform_warp_enabled'], '0')
            off_cmds = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any('disconnect' in cmd for cmd in off_cmds))
            self.assertTrue(any('systemctl' in cmd and ('stop' in cmd or 'disable' in cmd) and 'warp-svc.service' in cmd for cmd in off_cmds))

            run_mock.reset_mock()
            uninst = pm.uninstall_warp_engine(self.collector, self.db_path, actor='root')
            self.assertTrue(uninst['success'])
            u_cmds = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any('purge' in cmd and 'cloudflare-warp' in cmd for cmd in u_cmds))
            self.assertTrue(any('nft' in str(cmd[0]) and 'uniselv_warp' in cmd for cmd in u_cmds))

    def test_reconcile_warp_permissions_respects_disabled_and_heals_drift(self):
        fake_cli = self.base / 'warp-cli'
        fake_cli.write_text('#!/bin/sh\n', encoding='utf-8')
        # 1. When globally disabled, reconcile must NOT start warp-svc
        pm.set_warp_global_toggle(self.collector, self.db_path, 'root', enabled=False)
        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_warp_bin_mode_gid', return_value=(0o755, 0)), \
             mock.patch.object(pm, '_is_warp_nft_active', return_value=False), \
             mock.patch.object(pm, '_query_systemd_unit', return_value={'active_state': 'inactive'}), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}) as sync_mock, \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['cmd'], 0, '', '')) as run_mock:
            heal_off = pm.reconcile_warp_permissions(self.collector, self.db_path)
            self.assertTrue(heal_off['success'])
            sync_mock.assert_called_once()
            self.assertFalse(any('start' in c.args[0] and 'warp-svc.service' in c.args[0] for c in run_mock.call_args_list))

        # 2. When globally enabled and drifted (mode 0755, nft missing, service inactive, wrong mode), heal restores all
        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['cmd'], 0, '', '')):
            pm.set_warp_global_toggle(self.collector, self.db_path, 'root', enabled=True)

        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_warp_bin_mode_gid', return_value=(0o755, 0)), \
             mock.patch.object(pm, '_is_warp_nft_active', return_value=False), \
             mock.patch.object(pm, '_query_systemd_unit', return_value={'active_state': 'inactive'}), \
             mock.patch.object(pm, '_get_warp_cli_settings', return_value=('warp', 40000)), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}) as sync_mock, \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['cmd'], 0, '', '')) as run_mock:
            heal_on = pm.reconcile_warp_permissions(self.collector, self.db_path)
            self.assertTrue(heal_on['success'])
            self.assertTrue(heal_on['repaired'])
            sync_mock.assert_called_once()
            cmds = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any(('start' in cmd or 'enable' in cmd) and 'warp-svc.service' in cmd for cmd in cmds))
            self.assertTrue(any('mode' in cmd and 'proxy' in cmd for cmd in cmds))

    def test_run_user_warp_test_and_stack_all_skip(self):
        # Denied tenant fails direct test and service='warp'
        denied = pm.run_user_warp_test('starter1', self.db_path, is_admin=False)
        self.assertFalse(denied['success'])

        with mock.patch.object(pm, '_find_warp_cli', return_value=''), \
             mock.patch.object(pm, 'APP_SOCKET_ROOT', self.base / 'run_apps'), \
             mock.patch.object(pm, '_is_port_open', return_value=False), \
             mock.patch.object(pm, 'run_user_chrome_test', return_value={'success': True, 'duration_sec': 0.1}), \
             mock.patch.object(pm, 'get_redis_isolation_status', return_value={'redis_running': True, 'accounts': [{'username': 'starter1'}]}), \
             mock.patch.object(pm, 'get_supervisor_status', return_value={'installed': True, 'runtime_active': True}), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['php'], 0, 'COROUTINE_READY\n', '')):
            direct_fail = pm.run_enduser_service_test(self.collector, self.db_path, 'starter1', service='warp')
            self.assertFalse(direct_fail['result']['success'])

            all_res = pm.run_enduser_service_test(self.collector, self.db_path, 'starter1', service='all')
            self.assertIn('warp', all_res['results'])
            self.assertTrue(all_res['results']['warp']['skipped'])
            self.assertTrue(all_res['results']['warp']['success'])

        # Permitted tenant runs curl --socks5-hostname and parses cdn-cgi/trace
        with mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}):
            pm.save_user_warp_permissions(self.collector, self.db_path, 'root', {'starter1': 1})

        trace_out = 'fl=123f4\nh=www.cloudflare.com\nip=104.28.1.99\nts=1700000\nvisit_scheme=https\nloc=SG\nwarp=on\ncolo=SIN\n'
        with mock.patch.object(pm, '_find_warp_cli', return_value='/usr/bin/warp-cli'), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch('shutil.which', return_value='/usr/bin/systemd-run'), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['curl'], 0, trace_out, '')) as run_mock:
            ok_res = pm.run_user_warp_test('starter1', self.db_path, is_admin=False)
            self.assertTrue(ok_res['success'])
            self.assertEqual(ok_res['warp_state'], 'on')
            self.assertEqual(ok_res['exit_ip'], '104.28.1.99')
            self.assertEqual(ok_res['colo'], 'SIN')
            self.assertIn('--socks5-hostname 127.0.0.1:40000', ' '.join(run_mock.call_args.args[0]))

    def test_enduser_implementation_data_includes_warp(self):
        with mock.patch.object(pm, 'APP_SOCKET_ROOT', self.base / 'run_apps'), \
             mock.patch.object(pm, '_is_port_open', return_value=False):
            impl = pm.get_enduser_implementation_data(self.collector, self.db_path, 'starter1')
        self.assertIn('warp', impl)
        self.assertEqual(impl['warp']['proxy_port'], 40000)
        self.assertEqual(impl['warp']['proxy_url'], 'socks5h://127.0.0.1:40000')
        self.assertIn('WARP_PROXY_URL=socks5h://127.0.0.1:40000', impl['warp']['env_snippet'])
        self.assertIn('laravel_snippet', impl['warp'])
        self.assertIn('curl_snippet', impl['warp'])

    def test_ipc_warp_admin_and_enduser_routing(self):
        with mock.patch.object(ipc_mod.GoldenShieldManager, 'ensure_systemd_slice_persistence', return_value=None):
            handler = ipc_mod.IpcRequestHandler(db_path=self.db_path, collector=self.collector)

        # Enduser and reseller must be forbidden from admin WARP actions
        reseller_col = _FakeCollector(self.db_path, users={
            'starter1': {'uid': 1001, 'plan_name': 'starter', 'domain': 'starter.example.com', 'owner': 'res1'},
            'res1': {'uid': 1010, 'plan_name': 'pro', 'domain': 'res.example.com', 'reseller': True, 'owner': 'root'},
        })
        handler.collector = reseller_col
        for act in ('get_warp_status', 'install_warp_engine', 'uninstall_warp_engine',
                    'set_warp_global_toggle', 'save_warp_settings', 'sync_warp_permissions',
                    'run_admin_warp_test', 'save_user_warp_permissions'):
            r_eu = handler.handle_request({'action': act, 'auth': {'user': 'starter1', 'is_admin': False}, 'params': {}})
            self.assertIn('Forbidden', r_eu.get('error', ''), msg=f'Enduser should be forbidden from {act}')
            r_res = handler.handle_request({'action': act, 'auth': {'user': 'res1', 'is_admin': True}, 'params': {}})
            self.assertIn('Forbidden', r_res.get('error', ''), msg=f'Reseller should be forbidden from {act}')

        # Root admin can invoke get_warp_status, save_warp_settings, save_user_warp_permissions, run_admin_warp_test
        st = handler.handle_request({'action': 'get_warp_status', 'auth': {'user': 'root', 'is_admin': True}, 'params': {}})
        self.assertTrue(st.get('success'), msg=st)
        sv = handler.handle_request({
            'action': 'save_warp_settings',
            'auth': {'user': 'root', 'is_admin': True},
            'params': {'proxy_port': 40200, 'license_key': ''},
        })
        self.assertTrue(sv.get('success'), msg=sv)
        self.assertEqual(sv.get('proxy_port'), 40200)

        # Enduser get_enduser_platform_services includes 'warp' and enduser_warp_test enforces permissions
        with mock.patch.object(pm, 'list_laravel_services', return_value={'success': True, 'services': [], 'discovered_apps': []}), \
             mock.patch.object(pm, 'get_redis_isolation_status', return_value={'success': True, 'accounts': []}), \
             mock.patch.object(pm, 'ensure_account_port_allocation', return_value={'success': True, 'ports': {}}), \
             mock.patch.object(pm, 'scan_app_logs_and_inodes', return_value={'success': True, 'findings': []}), \
             mock.patch.object(pm, 'scan_tenant_runtimes_and_binaries', return_value={'success': True, 'processes': []}):
            ps = handler.handle_request({'action': 'get_enduser_platform_services', 'auth': {'user': 'starter1', 'is_admin': False}, 'params': {}})
            self.assertIn('warp', ps)
            self.assertEqual(ps['warp']['proxy_port'], 40200)

        denied = handler.handle_request({'action': 'enduser_warp_test', 'auth': {'user': 'starter1', 'is_admin': False}, 'params': {}})
        self.assertFalse(denied.get('success'))

    def test_daemon_startup_calls_warp_reconcile(self):
        with mock.patch.object(ipc_mod.GoldenShieldManager, 'ensure_systemd_slice_persistence', return_value=None), \
             mock.patch.object(agent_daemon.MetricsCollector, 'get_webuzo_users', return_value={}), \
             mock.patch.object(pm, 'reconcile_redis_health', return_value={'repaired_acl': False}), \
             mock.patch.object(pm, 'reconcile_chrome_permissions', return_value={'repaired': False}), \
             mock.patch.object(pm, 'reconcile_warp_permissions', return_value={'repaired': True, 'drifted': ['nft']}) as warp_rec:
            daemon = agent_daemon.AgentDaemon(socket_path=str(self.base / 'a.sock'), db_path=self.db_path)
            with mock.patch.object(daemon.golden_shield, 'reconcile_hardware_changes', return_value=None), \
                 mock.patch.object(agent_daemon.runtime_governance, 'sync_default_php_symlinks', return_value=None):
                daemon.ensure_startup_enforcement_boundaries()
            warp_rec.assert_called_once()

    def test_granular_account_and_role_overrides_sync_warp_firewall(self):
        with mock.patch.object(ipc_mod.GoldenShieldManager, 'ensure_systemd_slice_persistence', return_value=None):
            handler = ipc_mod.IpcRequestHandler(db_path=self.db_path, collector=self.collector)

        nft_inputs = []

        def fake_run(cmd, **kwargs):
            if cmd and 'nft' in str(cmd[0]) and '-f' in cmd:
                nft_inputs.append(kwargs.get('input', ''))
            return subprocess.CompletedProcess(cmd, 0, '', '')

        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch.object(pm, '_refresh_user_process_groups', return_value=None), \
             mock.patch('subprocess.run', side_effect=fake_run):
            r_grant = handler.handle_request({
                'action': 'save_account_permission',
                'auth': {'user': 'root', 'is_admin': True},
                'params': {'username': 'starter1', 'permission': 'platform_warp', 'granted': True},
            })
            self.assertEqual(r_grant.get('status'), 'success')
            self.assertTrue(nft_inputs, 'Granular account override must sync nftables')
            self.assertIn('1001', nft_inputs[-1])

            nft_inputs.clear()
            r_revoke = handler.handle_request({
                'action': 'save_account_permission',
                'auth': {'user': 'root', 'is_admin': True},
                'params': {'username': 'starter1', 'permission': 'platform_warp', 'granted': False},
            })
            self.assertEqual(r_revoke.get('status'), 'success')
            self.assertTrue(nft_inputs, 'Revoking via granular override must update nftables')
            self.assertNotIn('1001', nft_inputs[-1])

            nft_inputs.clear()
            r_role = handler.handle_request({
                'action': 'save_role_permission',
                'auth': {'user': 'root', 'is_admin': True},
                'params': {'role': 'enduser', 'permission': 'platform_warp', 'granted': True},
            })
            self.assertEqual(r_role.get('status'), 'success')
            self.assertTrue(nft_inputs, 'Role permission update for platform_warp must sync nftables')

    def test_apply_warp_nftables_is_single_atomic_batch(self):
        calls = []

        def fake_run(cmd, **kwargs):
            calls.append((cmd, kwargs.get('input', '')))
            return subprocess.CompletedProcess(cmd, 0, '', '')

        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch('subprocess.run', side_effect=fake_run):
            ok, state = pm._apply_warp_nftables(40000, True, [1001])

        self.assertTrue(ok)
        self.assertEqual(state, 'active')
        self.assertEqual(len(calls), 1, 'Must apply nftables atomically in a single subprocess call')
        self.assertIn('add table inet uniselv_warp', calls[0][1])
        self.assertIn('delete table inet uniselv_warp', calls[0][1])
        self.assertIn('meta skuid { 1001 } accept', calls[0][1])

    def test_is_warp_nft_active_and_reconcile_detect_uid_and_disabled_service_drift(self):
        # Stale UID 1002 in live nftables while only 1001 is permitted must be flagged as drifted
        stale_nft_out = (
            'table inet uniselv_warp {\n'
            '\tchain output {\n'
            '\t\ttype filter hook output priority filter; policy accept;\n'
            '\t\toifname "lo" tcp dport 40000 meta skuid 0 accept\n'
            '\t\toifname "lo" tcp dport 40000 meta skuid { 1002 } accept\n'
            '\t\toifname "lo" tcp dport 40000 counter packets 0 bytes 0 reject with tcp reset\n'
            '\t}\n'
            '}\n'
        )
        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['nft'], 0, stale_nft_out, '')):
            self.assertFalse(pm._is_warp_nft_active(40000, globally_enabled=True, allowed_uids=[1001]))
            self.assertTrue(pm._is_warp_nft_active(40000, globally_enabled=True, allowed_uids=[1002]))

        # When globally disabled but warp-svc is unexpectedly active (e.g. after reboot), reconcile stops it
        fake_cli = self.base / 'warp-cli'
        fake_cli.write_text('#!/bin/sh\n', encoding='utf-8')
        pm.set_warp_global_toggle(self.collector, self.db_path, 'root', enabled=False)
        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_warp_bin_mode_gid', return_value=(0o750, 0)), \
             mock.patch.object(pm, '_is_warp_nft_active', return_value=True), \
             mock.patch.object(pm, '_query_systemd_unit', return_value={'active_state': 'active'}), \
             mock.patch.object(pm, 'sync_warp_os_permissions', return_value={'success': True}), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['cmd'], 0, '', '')) as run_mock:
            heal = pm.reconcile_warp_permissions(self.collector, self.db_path)
            self.assertTrue(heal['repaired'])
            cmds = [c.args[0] for c in run_mock.call_args_list]
            self.assertTrue(any(('stop' in cmd or 'disable' in cmd) and 'warp-svc.service' in cmd for cmd in cmds))

    def test_save_warp_settings_not_installed_and_disabled_and_license_failure(self):
        # 1. Not installed + license_key must fail without marking license_configured=1
        with mock.patch.object(pm, '_find_warp_cli', return_value=''), \
             mock.patch.object(pm, '_is_posix_host', return_value=True):
            res_uninst = pm.save_warp_settings(self.collector, self.db_path, 'root', 40000, license_key='ABC-123')
            self.assertFalse(res_uninst['success'])
            self.assertEqual(pm.load_platform_settings(self.db_path)['platform_warp_license_configured'], '0')

        # 2. Invalid license must not desync proxy port in warp-cli or SQLite
        fake_cli = self.base / 'warp-cli'
        fake_cli.write_text('#!/bin/sh\n', encoding='utf-8')
        calls = []

        def fake_license_fail(cmd, **kwargs):
            calls.append(cmd)
            if 'license' in cmd:
                return subprocess.CompletedProcess(cmd, 1, '', 'Invalid license key')
            return subprocess.CompletedProcess(cmd, 0, 'Success\n', '')

        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch('subprocess.run', side_effect=fake_license_fail):
            res_bad_lic = pm.save_warp_settings(self.collector, self.db_path, 'root', 40333, license_key='BAD-KEY')
            self.assertFalse(res_bad_lic['success'])
            self.assertEqual(pm.load_platform_settings(self.db_path)['platform_warp_proxy_port'], '40000')
            self.assertFalse(any('port' in c and '40333' in c for c in calls), 'Must not change proxy port before license validates')

        # 3. Globally disabled allows updating proxy_port in SQLite & nftables without calling stopped daemon
        pm.set_warp_global_toggle(self.collector, self.db_path, 'root', enabled=False)
        with mock.patch.object(pm, '_find_warp_cli', return_value=str(fake_cli)), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch('subprocess.run', return_value=subprocess.CompletedProcess(['nft'], 0, '', '')) as run_mock:
            res_dis = pm.save_warp_settings(self.collector, self.db_path, 'root', 40444)
            self.assertTrue(res_dis['success'])
            self.assertEqual(pm.load_platform_settings(self.db_path)['platform_warp_proxy_port'], '40444')
            self.assertFalse(any('proxy' in c.args[0] and 'port' in c.args[0] for c in run_mock.call_args_list))

    def test_warp_cli_env_strips_systemd_runtime_directory(self):
        captured_envs = []

        def fake_run(cmd, **kwargs):
            captured_envs.append(kwargs.get('env'))
            return subprocess.CompletedProcess(cmd, 0, '(consumer overrides)\tMode: WarpProxy on port 40000\n', '')

        with mock.patch.dict(os.environ, {'RUNTIME_DIRECTORY': '/run/uniselv-resman', 'XDG_RUNTIME_DIR': '/run/user/1000'}), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch('subprocess.run', side_effect=fake_run):
            os.environ.pop('HOME', None)  # as under systemd; patch.dict restores it afterwards
            pm._run_warp_cli('/usr/bin/warp-cli', ['status'])
            mode_val, port_val = pm._get_warp_cli_settings('/usr/bin/warp-cli')

        self.assertEqual(mode_val, 'proxy')
        self.assertEqual(port_val, 40000)
        self.assertEqual(len(captured_envs), 2)
        for env_used in captured_envs:
            self.assertIsNotNone(env_used, 'warp-cli must pass sanitized env dict')
            self.assertNotIn('RUNTIME_DIRECTORY', env_used)
            self.assertNotIn('XDG_RUNTIME_DIR', env_used)
            self.assertEqual(env_used.get('HOME'), '/root')

    def test_csf_egress_detection_and_recheck_warp_connect(self):
        csf_file = self.base / 'csf.conf'
        csf_file.write_text(
            'TESTING = "0"\nIPV6 = "1"\nUDP_OUT = "53,113,123"\nUDP6_OUT = "53,113"\n',
            encoding='utf-8',
        )
        with mock.patch.object(pm, 'CSF_CONF_PATH', str(csf_file)):
            st_bad = pm.get_warp_csf_egress_status()
            self.assertTrue(st_bad['csf_installed'])
            self.assertTrue(st_bad['csf_active'])
            self.assertTrue(st_bad['egress_blocked'])
            self.assertIn('4443', st_bad['missing_udp_out'])
            self.assertIn('8095', st_bad['missing_udp6_out'])
            self.assertTrue(st_bad['webuzo_steps'])

            fail_res = pm.recheck_warp_csf_and_connect(self.collector, self.db_path, actor='root')
            self.assertFalse(fail_res['success'])
            self.assertTrue(fail_res['csf_egress']['egress_blocked'])

        # Once admin updates CSF (including port range covering 4443) -> egress_blocked=False & trace passes
        csf_file.write_text(
            'TESTING = "0"\nIPV6 = "1"\nUDP_OUT = "53,443,2408,4000:5000,8095,8443"\nUDP6_OUT = "53,443,2408,4443,8095,8443"\n',
            encoding='utf-8',
        )
        with mock.patch.object(pm, 'CSF_CONF_PATH', str(csf_file)), \
             mock.patch.object(pm, '_find_warp_cli', return_value='/usr/bin/warp-cli'), \
             mock.patch.object(pm, '_run_warp_cli', return_value=subprocess.CompletedProcess([], 0, 'ok', '')), \
             mock.patch.object(pm, 'run_user_warp_test', return_value={'success': True, 'warp_state': 'on', 'exit_ip': '104.28.0.1'}):
            st_ok = pm.get_warp_csf_egress_status()
            self.assertFalse(st_ok['egress_blocked'])
            self.assertEqual(st_ok['missing_udp_out'], [])
            ok_res = pm.recheck_warp_csf_and_connect(self.collector, self.db_path, actor='root')
            self.assertTrue(ok_res['success'])
            self.assertEqual(ok_res['trace']['warp_state'], 'on')

    def test_dynamic_port_inventory_and_live_conflict_prevention(self):
        ss_sample = (
            'tcp LISTEN 0 511 0.0.0.0:2005 0.0.0.0:* users:(("nginx",pid=100,fd=5))\n'
            'tcp LISTEN 0 511 0.0.0.0:22200 0.0.0.0:* users:(("custom-app",pid=150,fd=5))\n'
            'tcp LISTEN 0 511 0.0.0.0:30000 0.0.0.0:* users:(("nginx-1.30.6",pid=200,fd=5))\n'
            'tcp LISTEN 0 128 127.0.0.1:40000 0.0.0.0:* users:(("warp-svc",pid=300,fd=12))\n'
            'tcp LISTEN 0 244 127.0.0.1:5432 0.0.0.0:* users:(("postmaster",pid=400,fd=5))\n'
            'tcp LISTEN 0 128 [::]:9154 [::]:* users:(("sshd",pid=500,fd=3))\n'
        )
        # Allocate starter1 first normally, then force a collision on 30000 by checking live socket rejection
        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm, '_run_ss_tulnp', return_value=ss_sample):
            live_ports = pm._get_live_listening_ports()
            port_nums = {p['port'] for p in live_ports}
            self.assertTrue({2005, 30000, 40000, 5432, 9154}.issubset(port_nums))

            # WARP settings must reject 30000 (nginx-1.30.6) and 5432 (postmaster), while allowing 40000 (warp-svc)
            bad_30000 = pm.save_warp_settings(self.collector, self.db_path, 'root', 30000)
            self.assertFalse(bad_30000['success'])
            bad_5432 = pm.save_warp_settings(self.collector, self.db_path, 'root', 5432)
            self.assertFalse(bad_5432['success'])

            # New tenant whose deterministic seed hits 30000 must skip 30000
            with mock.patch.object(pm, 'APP_SOCKET_ROOT', self.base / 'run_apps'), \
                 mock.patch.object(pm, '_is_port_open', return_value=False):
                # Force seed to 30000 via uid=3000 -> (3000*10)%3900 = 2700 -> wait uid=1000 gives 20000+10000=30000!
                col_30000 = _FakeCollector(self.db_path, users={
                    'seed30k': {'uid': 1000, 'plan_name': 'starter', 'domain': 's30k.example.com', 'owner': 'root'}
                })
                alloc = pm.ensure_account_port_allocation(col_30000, self.db_path, 'seed30k')
                self.assertNotEqual(alloc['base_port'], 22200)

            inv = pm.get_server_port_inventory(self.collector, self.db_path)
            self.assertTrue(inv['success'])
            self.assertGreaterEqual(inv['summary']['total_live_ports'], 5)
            cats = {item['port']: item['category'] for item in inv['live_ports']}
            self.assertEqual(cats[2005], 'Webuzo Panel')
            self.assertEqual(cats[5432], 'Database / Cache')
            self.assertEqual(cats[40000], 'UNISELV Plugin')

    def test_ipc_routes_csf_test_and_port_inventory(self):
        with mock.patch.object(ipc_mod.GoldenShieldManager, 'ensure_systemd_slice_persistence', return_value=None):
            handler = ipc_mod.IpcRequestHandler(db_path=self.db_path, collector=self.collector)

        for act in ('test_warp_csf_and_connect', 'get_server_port_inventory'):
            r_eu = handler.handle_request({'action': act, 'auth': {'user': 'starter1', 'is_admin': False}, 'params': {}})
            self.assertIn('Forbidden', r_eu.get('error', ''), msg=f'Enduser should be forbidden from {act}')

        inv = handler.handle_request({'action': 'get_server_port_inventory', 'auth': {'user': 'root', 'is_admin': True}, 'params': {}})
        self.assertTrue(inv.get('success'), msg=inv)
        self.assertIn('live_ports', inv)
        self.assertIn('plugin_ports', inv)


if __name__ == '__main__':
    unittest.main()
