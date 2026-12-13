"""Every customer service is charged to the customer's plan, and the panel can say which service uses what.

* service_usage: per-service CPU / RAM / process breakdown of an account slice
* account_exec_argv / Supervisor programs / panel self-tests start inside the plan slice
* WARP proxy: per-account connection cap, and a changed cap counts as drift
* native guard: orphaned D-Bus / AT-SPI helpers of ended Chrome sessions are reaped
"""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import ast
import os
import pathlib
import signal
import sys
import tempfile
import time
import types
import unittest
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'agent'))

from test_feature_prefs import make_db  # noqa: E402  (also stubs pwd/grp/fcntl on Windows)
import platform_manager as pm  # noqa: E402
import service_usage  # noqa: E402
import tuning  # noqa: E402


def write(path, text):
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')


class ServiceBreakdownTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.root = pathlib.Path(td.name)
        self.slice = self.root / 'golden.slice' / 'golden-1004.slice'
        write(self.slice / 'cpu.max', '200000 100000\n')
        write(self.slice / 'memory.max', str(2048 * 1048576))
        write(self.slice / 'memory.high', str(1536 * 1048576))
        write(self.slice / 'pids.max', '200')
        self.proc = self.root / 'proc'
        patcher = mock.patch.object(service_usage, 'PROC_ROOT', str(self.proc))
        patcher.start()
        self.addCleanup(patcher.stop)
        service_usage._samples.clear()

    def group(self, name, mem_mib, pids, usec, procs=()):
        g = self.slice / name
        write(g / 'memory.current', str(mem_mib * 1048576))
        write(g / 'pids.current', str(pids))
        write(g / 'cpu.stat', f'usage_usec {usec}\nuser_usec 0\nsystem_usec 0\n')
        write(g / 'cgroup.procs', '\n'.join(str(p) for p in procs) + '\n')
        return g

    def process(self, pid, comm, cmd, ppid=1):
        write(self.proc / str(pid) / 'stat', f'{pid} ({comm}) S {ppid} {pid} {pid} 0 -1 4194560 0 0 0 0 0 0 0 0 20 0 1 0 100 0 0')
        (self.proc / str(pid) / 'cmdline').write_bytes(cmd.replace(' ', '\0').encode() + b'\0')

    def build(self):
        self.group('wpiso-fpm-php85-uniselvin.service', 400, 6, 1_000_000)
        self.group('wpiso-proxy-php85-uniselvin.service', 30, 2, 10_000)
        self.group('uniselv-lrv-1004-profile-queue-1de930b6e0ae.service', 120, 1, 50_000)
        self.group('uniselv-lrv-1004-profile-scheduler-11c00b363e.service', 60, 1, 1_000)
        self.group('uniselv-lrv-1004-voice_relay-clone-uniselv-co.service', 90, 3, 2_000)
        self.process(500, 'cron', '/usr/sbin/cron -f -P')
        self.process(700, 'sh', 'sh -c php /home/uniselvin/job.php', ppid=500)
        self.group('resman-native-u1004-p700-1.scope', 80, 2, 300_000, procs=[700, 701])
        self.process(800, 'dbus-daemon', '/usr/bin/dbus-daemon --session --address=systemd:')
        self.group('resman-native-u1004-p800-2.scope', 3, 1, 0, procs=[800])
        self.process(900, 'chrome', '/opt/google/chrome/chrome --headless=new', ppid=1)
        self.group('run-r1.scope', 250, 9, 900_000, procs=[900])
        self.process(950, 'supervisord', '/usr/bin/python3 /usr/bin/supervisord -n')
        self.process(951, 'php', '/usr/local/apps/php85/bin/php /home/u/artisan queue:work', ppid=950)
        self.group('run-r2.scope', 70, 1, 0, procs=[951])
        self.group('empty.scope', 0, 0, 0)
        write(self.slice / 'memory.current', str(1200 * 1048576))
        write(self.slice / 'pids.current', '26')
        write(self.slice / 'cpu.stat', 'usage_usec 3000000\n')

    def test_breakdown_names_every_service_against_the_plan(self):
        self.build()
        first = service_usage.account_breakdown(1004, str(self.slice), live_sample=0)
        self.assertTrue(first['success'])
        self.assertEqual(first['limits']['cpu_cores'], 2.0)
        self.assertEqual(first['limits']['mem_max_bytes'], 2048 * 1048576)
        services = {row['key']: row for row in first['services']}
        self.assertEqual(services['website_php']['details'], ['PHP 8.5'])
        self.assertEqual(services['website_php']['mem_mib'], 400.0)
        self.assertEqual(services['laravel_queue']['units'], 1)
        self.assertIn('laravel_scheduler', services)
        self.assertIn('realtime', services)
        self.assertEqual(services['cron']['mem_mib'], 80.0)           # leader sh -c under cron
        self.assertEqual(services['browser_helpers']['processes'], 1)
        self.assertEqual(services['chrome']['processes'], 9)
        self.assertIn('supervisor', services)
        self.assertNotIn('other', services)                            # empty.scope skipped
        self.assertEqual(services['shared_cache']['mem_mib'], 1200 - 400 - 30 - 120 - 60 - 90 - 80 - 3 - 250 - 70)
        self.assertEqual(first['totals']['mem_plan_percent'], round(1200 / 2048 * 100, 1))
        self.assertEqual(first['totals']['processes'], 26)

        # Second call measures CPU from the first sample: PHP used 1 core-second per second.
        for key, value in service_usage._samples.items():
            service_usage._samples[key] = (value[0] - 2.0, value[1])
        write(self.slice / 'wpiso-fpm-php85-uniselvin.service' / 'cpu.stat', 'usage_usec 3000000\n')
        second = service_usage.account_breakdown(1004, str(self.slice), live_sample=0)
        php = next(r for r in second['services'] if r['key'] == 'website_php')
        self.assertAlmostEqual(php['cpu_cores'], 1.0, delta=0.05)
        self.assertAlmostEqual(php['cpu_plan_percent'], 50.0, delta=3)
        self.assertEqual(second['services'][0]['key'], 'website_php')  # largest share first

    def test_missing_slice_is_reported(self):
        result = service_usage.account_breakdown(1, str(self.root / 'nope'), live_sample=0)
        self.assertFalse(result['success'])

    def test_unit_and_process_classification(self):
        cu = service_usage.classify_unit
        self.assertEqual(cu('wpiso-fpm-php84-grameensh.service'), ('website_php', 'PHP 8.4'))
        self.assertEqual(cu('uniselv-lrv-1018-horizon-shop.service')[0], 'laravel_queue')
        self.assertEqual(cu('uniselv-lrv-1018-reverb-shop.service')[0], 'realtime')
        self.assertEqual(cu('uniselv-lrv-1018-custom-thing.service')[0], 'app_service')
        self.assertIsNone(cu('resman-native-u1-p2-3.scope'))
        cp = service_usage.classify_process
        self.assertEqual(cp('node', '/usr/bin/node server.js'), 'node')
        self.assertEqual(cp('php', '/usr/local/apps/php85/bin/php artisan schedule:work'), 'laravel_scheduler')
        self.assertEqual(cp('php', '/usr/local/apps/php85/bin/php script.php'), 'php_cli')
        self.assertEqual(cp('bash', '-bash'), 'terminal')
        self.assertEqual(cp('python3', 'python3 bot.py'), 'python')
        self.assertEqual(cp('weird', 'weird'), 'other')


class AccountPlacementTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        root = pathlib.Path(td.name)
        (root / 'golden.slice' / 'golden-1004.slice').mkdir(parents=True)
        setpriv = root / 'setpriv'
        setpriv.write_text('')
        for name, value in (('ACCOUNT_SLICE_ROOT', str(root / 'golden.slice')), ('SETPRIV_BIN', str(setpriv))):
            patcher = mock.patch.object(pm, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        for target, value in ((pm, '_is_posix_host'), ):
            patcher = mock.patch.object(pm, '_is_posix_host', return_value=True)
            patcher.start()
            self.addCleanup(patcher.stop)
        patcher = mock.patch.object(pm.shutil, 'which', side_effect=lambda b: '/usr/bin/' + b)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.setpriv = str(setpriv)

    def test_account_commands_start_inside_the_plan_with_their_own_groups(self):
        argv = pm.account_exec_argv('uniselvin', ['/usr/bin/php', '-v'], uid=1004, gid=1006)
        self.assertEqual(argv[:5], ['systemd-run', '--scope', '--quiet', '--collect', '--slice=golden-1004.slice'])
        tail = argv[argv.index(self.setpriv):]
        self.assertEqual(tail, [self.setpriv, '--reuid=1004', '--regid=1006', '--init-groups', '--reset-env', '--', '/usr/bin/php', '-v'])
        self.assertNotIn('--uid', argv)   # scope mode would keep root's supplementary groups

    def test_without_a_plan_slice_falls_back_to_runuser(self):
        argv = pm.account_exec_argv('olduser', ['id'], uid=1500, gid=1500)
        self.assertEqual(argv, ['/usr/sbin/runuser', '-u', 'olduser', '--', 'id'])

    def test_supervisor_programs_run_in_the_plan_slice(self):
        prog = {'slug': 'emails', 'app_path': '/home/uniselvin/app', 'numprocs': 2,
                'command': '/usr/local/apps/php85/bin/php /home/uniselvin/app/artisan queue:work --sleep=3',
                'stdout_logfile': '/home/uniselvin/app/storage/logs/worker.log'}
        with mock.patch.object(pm, '_resolve_user_ids', return_value=(1004, 1006, '/home/uniselvin')):
            name, conf = pm._render_supervisor_program_conf(1004, 'uniselvin', prog)
        self.assertEqual(name, 'uniselv-1004-laravel-worker-emails')
        command = next(line for line in conf.splitlines() if line.startswith('command='))
        self.assertIn('--slice=golden-1004.slice', command)
        self.assertIn('--init-groups', command)
        self.assertTrue(command.endswith('artisan queue:work --sleep=3'))
        self.assertNotIn('\nuser=', conf)
        with mock.patch.object(pm, 'ACCOUNT_SLICE_ROOT', '/nonexistent'):
            _, legacy = pm._render_supervisor_program_conf(1004, 'uniselvin', prog)
        self.assertIn('\nuser=uniselvin\n', legacy)
        self.assertIn('command=/usr/local/apps/php85/bin/php', legacy)

    def test_self_test_units_run_as_the_account_in_its_slice(self):
        args = pm.account_unit_args('uniselvin', 1004)
        self.assertEqual(args[:2], ['--uid', 'uniselvin'])
        self.assertIn('KillMode=control-group', args)
        self.assertIn('DBUS_SESSION_BUS_ADDRESS=disabled:', args)
        self.assertEqual(args[-2:], ['--slice', 'golden-1004.slice'])


class WarpConnectionCapTests(unittest.TestCase):
    def test_rules_cap_each_account_and_keep_the_allow_list(self):
        rules = pm.build_warp_nftables_ruleset(40000, True, [1004, 1018], max_conns_per_account=32)
        self.assertIn('meta skuid 1004 ct count over 32 counter reject with tcp reset comment "uniselv-cap-1004"', rules)
        self.assertIn('meta skuid 1018 ct count over 32 counter reject with tcp reset comment "uniselv-cap-1018"', rules)
        cap_at = rules.index('uniselv-cap-1004')
        self.assertLess(cap_at, rules.index('meta skuid { 1004, 1018 } accept'))
        self.assertEqual(pm._parse_nft_allowed_skuid_set(rules, 40000), [1004, 1018])
        self.assertNotIn('ct count', pm.build_warp_nftables_ruleset(40000, True, [1004]))

    def test_changed_cap_is_drift(self):
        live = pm.build_warp_nftables_ruleset(40000, True, [1004], max_conns_per_account=32)
        with mock.patch.object(pm, '_find_nft_bin', return_value='/usr/sbin/nft'), \
             mock.patch.object(pm, '_is_posix_host', return_value=True), \
             mock.patch.object(pm.subprocess, 'run', return_value=mock.Mock(returncode=0, stdout=live, stderr='')):
            self.assertTrue(pm._is_warp_nft_active(40000, True, [1004], conn_cap=32))
            self.assertFalse(pm._is_warp_nft_active(40000, True, [1004], conn_cap=64))
            self.assertFalse(pm._is_warp_nft_active(40000, True, [1004], conn_cap=0))
            self.assertTrue(pm._is_warp_nft_active(40000, True, [1004]))   # legacy callers unchanged

    def test_tuning_keys_are_valid_and_mirrored(self):
        self.assertEqual(tuning.get('warp_max_conns_per_account', make_db()), 64)
        rows = {r['key']: r for r in tuning.describe(make_db())}
        self.assertEqual(rows['iso_share_mode']['choices'], ['plan', 'equal'])
        with tempfile.TemporaryDirectory() as td:
            data = tuning.write_isolation_tuning(path=pathlib.Path(td) / 'tuning.json')
        for key in ('shareMode', 'regrantHoldSeconds', 'regrantDrainSeconds', 'queueWaitSeconds', 'streamReserveWorkers'):
            self.assertIn(key, data)
        # The isolation layer must accept every value the panel can write.
        src = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
        tree = ast.parse(src)
        wanted = {'_validate_runtime_tuning', 'RUNTIME_TUNING_KEYS'}
        body = [n for n in tree.body if (isinstance(n, ast.FunctionDef) and n.name in wanted)
                or (isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id in wanted for t in n.targets))]
        ns = {'re': __import__('re')}
        exec(compile(ast.Module(body=body, type_ignores=[]), 'iso', 'exec'), ns)
        self.assertTrue(set(data) <= set(ns['RUNTIME_TUNING_KEYS']), set(data) - set(ns['RUNTIME_TUNING_KEYS']))
        ns['_validate_runtime_tuning'](dict(data, opcacheMiB=256))


@unittest.skipIf(os.name == 'nt', 'uses /proc-style symlinks')
class OrphanHelperReaperTests(unittest.TestCase):
    def setUp(self):
        src = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
        tree = ast.parse(src)
        names = {'reap_orphan_session_helpers', 'ORPHAN_HELPER_EXES', 'BROWSER_EXE_NAMES'}
        body = [n for n in tree.body if (isinstance(n, ast.FunctionDef) and n.name in names)
                or (isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id in names for t in n.targets))]
        self.killed = []
        fake_os = types.SimpleNamespace(**{k: getattr(os, k) for k in ('readlink', 'sysconf', 'path')})
        fake_os.kill = lambda pid, sig: self.killed.append((pid, sig))
        self.ns = {'os': fake_os, 'pathlib': pathlib, 'signal': signal}
        exec(compile(ast.Module(body=body, type_ignores=[]), 'iso', 'exec'), self.ns)
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.root = pathlib.Path(td.name)
        self.proc = self.root / 'proc'
        self.proc.mkdir()
        (self.proc / 'uptime').write_text('100000.0 0\n')
        self.uid = os.getuid()

    def process(self, pid, exe, ppid=1, start_ticks=100, cmd=b'--session'):
        d = self.proc / str(pid)
        d.mkdir()
        os.symlink(exe, d / 'exe')
        fields = ['S', str(ppid)] + ['0'] * 17 + [str(start_ticks)]
        (d / 'stat').write_text(f'{pid} (x) ' + ' '.join(fields) + ' 0 0\n')
        (d / 'cmdline').write_bytes(b'/x\0' + cmd + b'\0')

    def reap(self, **kw):
        return self.ns['reap_orphan_session_helpers']({self.uid}, proc_root=self.proc, cgroup_root=self.root / 'cg', **kw)

    def test_old_orphans_are_reaped_but_young_or_parented_ones_stay(self):
        self.process(10, '/usr/bin/dbus-daemon')
        self.process(11, '/usr/libexec/at-spi-bus-launcher', cmd=b'')
        self.process(12, '/usr/bin/dbus-daemon', start_ticks=int(99900 * os.sysconf('SC_CLK_TCK')))   # 100 s old
        self.process(13, '/usr/bin/dbus-daemon', ppid=55)
        self.process(14, '/usr/bin/dbus-daemon', cmd=b'--system')
        self.process(15, '/usr/bin/php')
        self.process(16, '/usr/bin/dbus-daemon (deleted)')                                      # binary upgraded since
        self.assertEqual(sorted(self.reap()), [10, 11, 16])
        self.assertEqual(sorted(p for p, _ in self.killed), [10, 11, 16])

    def test_running_browser_or_user_manager_protects_the_helpers(self):
        self.process(10, '/usr/bin/dbus-daemon')
        self.process(20, '/opt/google/chrome/chrome', ppid=999)
        self.assertEqual(self.reap(), [])
        os.unlink(self.proc / '20' / 'exe')
        os.symlink('/usr/bin/true', self.proc / '20' / 'exe')
        (self.root / 'cg' / 'user.slice' / f'user-{self.uid}.slice' / f'user@{self.uid}.service').mkdir(parents=True)
        self.assertEqual(self.reap(), [])


if __name__ == '__main__':
    unittest.main()
