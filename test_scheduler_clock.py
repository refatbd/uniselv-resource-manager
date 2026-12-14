"""Managed schedulers run `schedule:run` every minute instead of a days-long `schedule:work`."""
import json
import pathlib
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import types
import unittest
from contextlib import closing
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

import platform_manager as pm
import schema
from _resman_test_support import sandbox_agent_modules

sandbox_agent_modules()

PHP = '/usr/local/apps/php85/bin/php'
UNIT = 'uniselv-lrv-1004-profile-scheduler-11c00b363e.service'
APP = '/home/demo/app.example.com'
OK = types.SimpleNamespace(returncode=0, stdout='', stderr='')


def old_unit(log_file=''):
    return pm._render_laravel_systemd_unit('demo', 'demo', 1004, 'scheduler', 'profile-scheduler-11c00b363e', APP,
                                           f'{PHP} artisan schedule:work', log_file)


def clock_unit(log_file=''):
    return pm._render_laravel_systemd_unit('demo', 'demo', 1004, 'scheduler', 'profile-scheduler-11c00b363e', APP,
                                           pm._scheduler_clock_command(PHP, 1004, 1005), log_file, launcher=True)


def shell_of(exec_start):
    """The bash script systemd passes to `bash -c` ($$ -> $, %% -> %)."""
    m = re.fullmatch(r'/bin/bash -c "([^"]*)"', exec_start)
    return m.group(1).replace('$$', '$').replace('%%', '%')


class ClockCommandTests(unittest.TestCase):
    def test_command_is_unit_syntax_and_drops_to_the_account(self):
        cmd = pm._scheduler_clock_command(PHP, 1004, 1005)
        self.assertIsNone(re.search(r'(?<!\$)\$(?!\$)', cmd.replace('$$', '')), 'every $ must be $$ for systemd')
        self.assertIsNone(re.search(r'%(?!%)', cmd.replace('%%', '')), 'every % must be %% for systemd')
        script = shell_of(cmd)
        self.assertIn(f'{pm.SETPRIV_BIN} --reuid=1004 --regid=1005 --init-groups --reset-env -- {PHP} artisan schedule:run &', script)
        self.assertNotIn('schedule:work', script)

    @unittest.skipUnless(sys.platform != 'win32' and shutil.which('bash'), 'needs Linux bash')
    def test_script_parses_and_sleeps_to_the_next_minute(self):
        script = shell_of(pm._scheduler_clock_command(PHP, 1004, 1005))
        subprocess.run(['bash', '-n', '-c', script], check=True)
        probe = script.split('; sleep ')[0].replace('while :; do ', '')
        for second, wait in (('00', 60), ('08', 52), ('59', 1)):
            out = subprocess.run(['bash', '-c', f's={second}; echo $((60 - 10#$s))'], capture_output=True, text=True, check=True)
            self.assertEqual(out.stdout.strip(), str(wait))
        now = subprocess.run(['bash', '-c', probe + '; echo "$s"'], capture_output=True, text=True, check=True).stdout.strip()
        self.assertRegex(now, r'^[0-5][0-9]$')

    def test_launcher_unit_has_no_account_identity(self):
        body = clock_unit()
        self.assertNotIn('User=', body)
        self.assertNotIn('Group=', body)
        self.assertIn('Slice=golden-1004.slice', body)
        self.assertIn('NoNewPrivileges=yes', body)
        self.assertIn('User=demo\nGroup=demo\n', old_unit())


class InstallTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.base = pathlib.Path(td.name)
        self.db_path = str(self.base / 'resman.db')
        schema.init_db(self.db_path)

    def test_new_scheduler_uses_the_clock(self):
        app = self.base / 'home' / 'public_html'
        app.mkdir(parents=True)
        (app / 'artisan').write_text('<?php\n', encoding='utf-8')
        budget = {'uid': 1004, 'services_globally_enabled': True, 'global_allowed_service_types': ['scheduler'],
                  'user_permissions': {}, 'mem_max_mib': 1024, 'max_queue_workers': 2, 'max_worker_memory_mb': 512,
                  'supervisor_allowed': False, 'supervisor_active': False}
        real_isfile, real_access = pm.os.path.isfile, pm.os.access
        with mock.patch.object(pm, 'compute_laravel_service_budget', return_value=budget), \
                mock.patch.object(pm.os.path, 'isfile', side_effect=lambda p: p == PHP or real_isfile(p)), \
                mock.patch.object(pm.os, 'access', side_effect=lambda p, m: p == PHP or real_access(p, m)), \
                mock.patch.object(pm, '_platform_feature_enabled', return_value=True, create=True), \
                mock.patch.object(pm, '_safe_home_subpath', return_value=app), \
                mock.patch.object(pm, '_resolve_user_ids', return_value=(1004, 1005, str(self.base / 'home'))), \
                mock.patch.object(pm, 'ensure_account_port_allocation', return_value={'base_port': 0, 'ports': {}}):
            res = pm.save_and_install_laravel_service(types.SimpleNamespace(get_webuzo_users=lambda: {'demo': {}}), self.db_path, 'demo', {
                'username': 'demo', 'service_type': 'scheduler', 'app_path': str(app), 'php_branch': 'php85',
                'service_slug': 'profile-scheduler-abc'}, profile_preview=True)
        self.assertTrue(res.get('success'), res)
        self.assertNotIn('User=', res['unit_body'])
        self.assertIn('--reuid=1004 --regid=1005 --init-groups --reset-env -- ', res['unit_body'])
        self.assertIn('artisan schedule:run & done', res['command'])


class MigrationTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.base = pathlib.Path(td.name)
        self.units = self.base / 'systemd'
        self.units.mkdir()
        self.db_path = str(self.base / 'resman.db')
        schema.init_db(self.db_path)
        for target, value in (('SYSTEMD_DIR', self.units),
                              ('ACCOUNT_SLICE_ROOT', str(self.base / 'sys' / 'fs' / 'cgroup' / 'golden.slice'))):
            patcher = mock.patch.object(pm, target, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        for patcher in (mock.patch.object(pm, '_is_posix_host', return_value=True),
                        mock.patch.object(pm, '_resolve_user_ids', return_value=(1004, 1005, '/home/demo'))):
            patcher.start()
            self.addCleanup(patcher.stop)

    def put(self, body, name=UNIT):
        (self.units / name).write_text(body, encoding='utf-8')

    def read(self, name=UNIT):
        return (self.units / name).read_text(encoding='utf-8')

    def baseline(self, fp, domain='app.example.com'):
        with closing(sqlite3.connect(self.db_path)) as db, db:
            db.execute('INSERT INTO laravel_site_profiles (username, domain, config_json, baseline_json, updated_at, sampled_at) VALUES (?, ?, ?, ?, 1, 99)',
                       ('demo', domain, '{}', json.dumps({'PHP CLI binary': 'x', 'Managed unit definitions': {UNIT: fp}})))

    def stored(self, domain='app.example.com'):
        with closing(sqlite3.connect(self.db_path)) as db:
            raw, sampled = db.execute('SELECT baseline_json, sampled_at FROM laravel_site_profiles WHERE domain=?', (domain,)).fetchone()
        return json.loads(raw)['Managed unit definitions'][UNIT], sampled

    def reconcile(self, active=True, idle=True, run=None):
        state = {'active_state': 'active' if active else 'inactive', 'main_pid': 4242 if active else 0, 'enabled': active}
        with mock.patch.object(pm, '_query_systemd_unit', return_value=state), \
                mock.patch.object(pm, '_unit_runs_only_main_process', return_value=idle), \
                mock.patch.object(pm.subprocess, 'run', side_effect=run or (lambda *a, **k: OK)) as calls:
            result = pm.reconcile_scheduler_clock(db_path=self.db_path)
        return result, [c.args[0] for c in calls.call_args_list]

    def test_idle_running_scheduler_switches_and_restarts(self):
        for log_file in ('', '/home/demo/.uniselv-logs/scheduler.log'):
            with self.subTest(log_file=log_file):
                self.put(old_unit(log_file))
                result, calls = self.reconcile()
                self.assertEqual(result['switched'], [UNIT])
                self.assertEqual(self.read(), clock_unit(log_file))
                self.assertEqual(calls, [['systemctl', 'daemon-reload'], ['systemctl', 'restart', UNIT]])
                again, calls = self.reconcile()
                self.assertEqual((again['switched'], calls), ([], []))

    def test_busy_scheduler_waits_for_its_task(self):
        self.put(old_unit())
        result, calls = self.reconcile(idle=False)
        self.assertEqual(result['waiting'], [UNIT])
        self.assertEqual(calls, [])
        self.assertEqual(self.read(), old_unit())

    def test_stopped_scheduler_gets_the_file_and_stays_stopped(self):
        self.put(old_unit())
        result, calls = self.reconcile(active=False)
        self.assertEqual(result['switched'], [UNIT])
        self.assertEqual(calls, [['systemctl', 'daemon-reload']])

    def test_units_resman_did_not_write_are_left_alone(self):
        self.put(old_unit().replace('PrivateTmp=yes\n', 'PrivateTmp=yes\nEnvironment=X=1\n'))
        self.put(old_unit().replace('golden-1004.slice', 'golden-1009.slice'), 'uniselv-lrv-1004-other.service')
        result, calls = self.reconcile()
        self.assertEqual(sorted(result['skipped']), sorted([UNIT, 'uniselv-lrv-1004-other.service']))
        self.assertEqual(calls, [])

    def test_failed_restart_restores_the_old_unit(self):
        self.put(old_unit())

        def run(command, **options):
            if command[:2] == ['systemctl', 'restart'] and options.get('check'):
                raise subprocess.CalledProcessError(1, command)
            return OK

        result, calls = self.reconcile(run=run)
        self.assertEqual(result['switched'], [])
        self.assertEqual(result['failed'][0]['unit'], UNIT)
        self.assertEqual(self.read(), old_unit())
        self.assertEqual(calls[-2:], [['systemctl', 'daemon-reload'], ['systemctl', 'restart', UNIT]])

    def test_accepted_baseline_follows_resman_rewrite_only(self):
        self.put(old_unit())
        self.baseline(pm._unit_fingerprint(old_unit()))
        self.baseline('someone-elses-body', domain='other.example.com')
        result, _ = self.reconcile()
        self.assertEqual(result['baselines'], 1)
        self.assertEqual(self.stored(), (pm._unit_fingerprint(clock_unit()), 0))
        self.assertEqual(self.stored('other.example.com'), ('someone-elses-body', 99))

    def test_idle_check_reads_the_unit_control_group(self):
        group = self.base / 'sys' / 'fs' / 'cgroup' / 'golden.slice' / 'golden-1004.slice' / UNIT
        group.mkdir(parents=True)
        show = types.SimpleNamespace(returncode=0, stdout=f'/golden.slice/golden-1004.slice/{UNIT}\n', stderr='')
        with mock.patch.object(pm.subprocess, 'run', return_value=show):
            (group / 'cgroup.procs').write_text('4242\n', encoding='utf-8')
            self.assertTrue(pm._unit_runs_only_main_process(UNIT, 4242))
            (group / 'cgroup.procs').write_text('4242\n4300\n', encoding='utf-8')
            self.assertFalse(pm._unit_runs_only_main_process(UNIT, 4242))
            self.assertFalse(pm._unit_runs_only_main_process(UNIT, 0))


class QueueBaselineTests(unittest.TestCase):
    def test_max_time_rewrite_keeps_accepted_baseline(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        base = pathlib.Path(td.name)
        units, csf, db_path = base / 'systemd', base / 'csf.conf', str(base / 'resman.db')
        units.mkdir()
        schema.init_db(db_path)
        csf.write_text('PT_USERTIME = "1800"\n', encoding='utf-8')
        name = 'uniselv-lrv-1004-profile-queue-aa.service'
        hour = pm._render_laravel_systemd_unit('demo', 'demo', 1004, 'queue', 'profile-queue-aa', APP,
                                               f'{PHP} artisan queue:work --queue=default --sleep=3 --tries=3 --max-time=3600 --memory=512', '')
        (units / name).write_text(hour, encoding='utf-8')
        with closing(sqlite3.connect(db_path)) as db, db:
            db.execute('INSERT INTO laravel_site_profiles (username, domain, config_json, baseline_json, updated_at) VALUES (?, ?, ?, ?, 1)',
                       ('demo', 'app.example.com', '{}', json.dumps({'Managed unit definitions': {name: pm._unit_fingerprint(hour)}})))
        with mock.patch.object(pm, 'SYSTEMD_DIR', units), mock.patch.object(pm, '_is_posix_host', return_value=True), \
                mock.patch.object(pm.subprocess, 'run', return_value=OK):
            first = pm.reconcile_queue_worker_max_time(str(csf), db_path=db_path)
            second = pm.reconcile_queue_worker_max_time(str(csf), db_path=db_path)
        now = (units / name).read_text(encoding='utf-8')
        self.assertIn('--max-time=1200', now)
        self.assertEqual((first['baselines'], second['baselines']), (1, 0))
        with closing(sqlite3.connect(db_path)) as db:
            stored = json.loads(db.execute('SELECT baseline_json FROM laravel_site_profiles').fetchone()[0])
        self.assertEqual(stored['Managed unit definitions'][name], pm._unit_fingerprint(now))


if __name__ == '__main__':
    unittest.main()
