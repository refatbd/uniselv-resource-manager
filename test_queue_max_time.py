"""Managed queue workers restart before csf/lfd's PT_USERTIME process-time alert."""
import pathlib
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

import platform_manager as pm
from _resman_test_support import sandbox_agent_modules

sandbox_agent_modules()

PHP = '/usr/local/apps/php85/bin/php'
QUEUE_UNIT = (
    '[Service]\n'
    f'ExecStart={PHP} artisan queue:work live-replies --queue=live-replies --sleep=3 --tries=3 --max-time=3600 --memory=512\n'
    'Restart=always\n'
)
LOOP_UNIT = (
    '[Service]\n'
    f'ExecStart=/bin/bash -lc "for i in $(seq 1 2); do {PHP} artisan queue:work --queue=default --sleep=3 --tries=3 '
    '--max-time=3600 --memory=256 & done; wait"\n'
)
SCHEDULER_UNIT = f'[Service]\nExecStart={PHP} artisan schedule:work\n'


class QueueMaxTimeTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.root = pathlib.Path(td.name)
        self.csf = self.root / 'csf.conf'
        self.units = self.root / 'systemd'
        self.units.mkdir()
        for target, value in (('CSF_CONF_PATH', str(self.csf)), ('SYSTEMD_DIR', self.units)):
            patcher = mock.patch.object(pm, target, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def write_limit(self, text):
        self.csf.write_text(text + '\n', encoding='utf-8')

    def test_max_time_follows_pt_usertime(self):
        cases = [
            ('PT_LIMIT = "60"\nPT_USERTIME = "1800"', 1200),  # csf default: restart after 20 min, 10 min left for a job
            ('PT_USERTIME = "3600"', 2400),
            ('PT_USERTIME = "86400"', 3600),  # never longer than the old one-hour cycle
            ('PT_USERTIME = "600"', 300),     # never shorter than five minutes
            ('PT_USERTIME = "0"', 3600),      # user process time check off
            ('# PT_USERTIME = "60"\nPT_USERTIME = 900', 300),
            ('PT_LIMIT = "60"', 3600),        # PT_LIMIT is the suspicious-process check, not run time
            ('PT_USERTIME =\n"60"', 3600),    # a value on the next line is not this setting's
        ]
        for text, expected in cases:
            with self.subTest(text=text):
                self.write_limit(text)
                self.assertEqual(pm.queue_worker_max_time(), expected)

    def test_without_csf_the_hour_cycle_stays(self):
        self.assertFalse(self.csf.exists())
        self.assertEqual(pm.queue_worker_max_time(), 3600)

    def test_new_worker_commands_use_the_limit(self):
        self.write_limit('PT_USERTIME = "1800"')
        single = pm._build_laravel_exec_command('queue', PHP, 'live-replies', 1, 512, 0, 'live-replies')
        multi = pm._build_laravel_exec_command('queue', PHP, 'default', 3, 256, 0)
        self.assertIn('--max-time=1200', single)
        self.assertEqual(multi.count('--max-time=1200'), 1)
        self.assertNotIn('3600', single + multi)
        for service_type in ('scheduler', 'horizon', 'reverb', 'voice_relay'):
            self.assertNotIn('--max-time', pm._build_laravel_exec_command(service_type, PHP, 'default', 1, 256, 20011))

    def test_existing_units_are_rewritten_once_without_restart(self):
        self.write_limit('PT_USERTIME = "1800"')
        (self.units / 'uniselv-lrv-1004-queue-live.service').write_text(QUEUE_UNIT, encoding='utf-8')
        (self.units / 'uniselv-lrv-1004-queue-loop.service').write_text(LOOP_UNIT, encoding='utf-8')
        (self.units / 'uniselv-lrv-1004-scheduler.service').write_text(SCHEDULER_UNIT, encoding='utf-8')
        (self.units / 'other-worker.service').write_text(QUEUE_UNIT, encoding='utf-8')

        with mock.patch.object(pm, '_is_posix_host', return_value=True), \
                mock.patch.object(pm.subprocess, 'run') as run:
            first = pm.reconcile_queue_worker_max_time()
            second = pm.reconcile_queue_worker_max_time()

        self.assertEqual(first['max_time'], 1200)
        self.assertEqual(first['updated'], ['uniselv-lrv-1004-queue-live.service', 'uniselv-lrv-1004-queue-loop.service'])
        self.assertEqual(second['updated'], [])
        calls = [c.args[0] for c in run.call_args_list]
        self.assertEqual(calls, [['systemctl', 'daemon-reload']])  # reload only, never restart
        live = (self.units / 'uniselv-lrv-1004-queue-live.service').read_text(encoding='utf-8')
        self.assertEqual(live, QUEUE_UNIT.replace('--max-time=3600', '--max-time=1200'))
        self.assertIn('--max-time=1200 --memory=256 & done', (self.units / 'uniselv-lrv-1004-queue-loop.service').read_text(encoding='utf-8'))
        self.assertEqual((self.units / 'uniselv-lrv-1004-scheduler.service').read_text(encoding='utf-8'), SCHEDULER_UNIT)
        self.assertEqual((self.units / 'other-worker.service').read_text(encoding='utf-8'), QUEUE_UNIT)

    def test_rendered_unit_matches_reconciled_unit(self):
        """A later save from the panel renders the same body, so it does not restart the worker."""
        self.write_limit('PT_USERTIME = "1800"')
        cmd = pm._build_laravel_exec_command('queue', PHP, 'live-replies', 1, 512, 0, 'live-replies')
        old_cmd = cmd.replace('--max-time=1200', '--max-time=3600')
        rendered_old = pm._render_laravel_systemd_unit('demo', 'demo', 1004, 'queue', 'queue-live', '/home/demo/app', old_cmd, '/tmp/q.log')
        unit = self.units / 'uniselv-lrv-1004-queue-live.service'
        unit.write_text(rendered_old, encoding='utf-8')
        with mock.patch.object(pm, '_is_posix_host', return_value=True), mock.patch.object(pm.subprocess, 'run'):
            pm.reconcile_queue_worker_max_time()
        rendered_new = pm._render_laravel_systemd_unit('demo', 'demo', 1004, 'queue', 'queue-live', '/home/demo/app', cmd, '/tmp/q.log')
        self.assertEqual(unit.read_text(encoding='utf-8'), rendered_new)

    def test_non_posix_host_changes_nothing(self):
        self.write_limit('PT_USERTIME = "1800"')
        unit = self.units / 'uniselv-lrv-1004-queue-live.service'
        unit.write_text(QUEUE_UNIT, encoding='utf-8')
        with mock.patch.object(pm, '_is_posix_host', return_value=False):
            result = pm.reconcile_queue_worker_max_time()
        self.assertEqual(result['updated'], [])
        self.assertEqual(unit.read_text(encoding='utf-8'), QUEUE_UNIT)


if __name__ == '__main__':
    unittest.main()
