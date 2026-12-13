import _resman_test_support  # noqa: F401  (refuses to run as root)
import json
import os
import pathlib
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import types
import unittest
from contextlib import closing
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'agent'))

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

import ipc_server as ipc_mod
from collector import MetricsCollector
from ipc_server import IpcRequestHandler
from schema import init_db


EXPECTED_NOTE = 'Queue load from CPU-throttled accounts; cores not saturated'


class QueueLoadNoteBackendTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.db_path = str(pathlib.Path(td.name) / 'telemetry.db')
        init_db(self.db_path)

        self.collector = MetricsCollector.__new__(MetricsCollector)
        self.collector.db_path = self.db_path
        self.collector.host_cpu_count = 4
        self.collector.settings = {}
        self.collector.reload_settings()
        self.collector.get_webuzo_users = lambda: {}

        self.handler = IpcRequestHandler.__new__(IpcRequestHandler)
        self.handler.db_path = self.db_path
        self.handler.collector = self.collector
        self.handler.maintenance_mode = False
        self.handler._overview_shield_sample = (1e18, {
            'state': 'Active',
            'configured_policy': {
                'customerCpuPercent': 340,
                'reservedCpuPercent': 60,
                'hostingMemoryMaxMiB': 6471,
                'headroomMiB': 1280,
            },
        })

        class _NoLock:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        self.handler._overview_shield_lock = _NoLock()

    def _insert_system_metric(self, load1, cpu_percent, load5=5.5, load15=5.0):
        with closing(sqlite3.connect(self.db_path)) as conn, conn:
            conn.execute('DELETE FROM system_metrics')
            conn.execute(
                '''INSERT INTO system_metrics
                   (timestamp, cpu_percent, mem_used_bytes, mem_available_bytes, swap_used_bytes,
                    golden_slice_cpu_percent, golden_slice_mem_bytes, load1, load5, load15, sample_count)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)''',
                (1796311404, cpu_percent, 4000 * 1048576, 3600 * 1048576, 0, 235.25, 3850 * 1048576, load1, load5, load15),
            )

    def _overview(self, load1, cpu_percent, insert_metric=True):
        if insert_metric:
            self._insert_system_metric(load1=load1, cpu_percent=cpu_percent)
        else:
            with closing(sqlite3.connect(self.db_path)) as conn, conn:
                conn.execute('DELETE FROM system_metrics')
        with patch('os.getloadavg', return_value=(load1, 5.5, 5.0), create=True), \
             patch.object(ipc_mod, 'parse_int_file', return_value=0), \
             patch.object(ipc_mod.platform_manager, 'get_active_resource_boosts', return_value=[]):
            return self.handler.action_admin_overview()

    def test_schema_and_collector_seed_queue_load_defaults(self):
        self.assertIs(self.collector.settings.get('queue_load_note_enabled'), True)
        self.assertEqual(self.collector.settings.get('queue_load_min_load1'), 4.0)
        self.assertEqual(self.collector.settings.get('queue_load_max_cpu_percent'), 80)

    def test_overview_flags_throttled_queue_load_when_load_above_4_and_cpu_below_80(self):
        res = self._overview(load1=6.98, cpu_percent=63.01)
        host = res['host']
        self.assertTrue(host['throttled_queue_load_active'])
        self.assertEqual(host['throttled_queue_load_note'], EXPECTED_NOTE)
        self.assertEqual(host['queue_load_min_load1'], 4.0)
        self.assertEqual(host['queue_load_max_cpu_percent'], 80)

    def test_overview_boundaries_and_offline_telemetry(self):
        cases = [
            (4.0, 60.0, True, False),
            (4.01, 79.9, True, True),
            (6.5, 80.0, True, False),
            (6.5, 88.5, True, False),
            (6.5, 60.0, False, False),
        ]
        for load1, cpu_pct, has_telemetry, expected in cases:
            with self.subTest(load1=load1, cpu_pct=cpu_pct, has_telemetry=has_telemetry):
                res = self._overview(load1=load1, cpu_percent=cpu_pct, insert_metric=has_telemetry)
                host = res['host']
                self.assertIs(host['throttled_queue_load_active'], expected)
                self.assertEqual(host['throttled_queue_load_note'], EXPECTED_NOTE if expected else '')

    def test_feature_settings_configure_and_toggle_queue_load_note(self):
        save = self.handler.action_save_feature_settings('root', {
            'queue_load_note_enabled': '1',
            'queue_load_min_load1': '6.0',
            'queue_load_max_cpu_percent': '75',
        })
        self.assertTrue(save.get('success'))
        self.assertEqual(self.collector.settings['queue_load_min_load1'], 6.0)
        self.assertEqual(self.collector.settings['queue_load_max_cpu_percent'], 75)

        self.assertFalse(self._overview(load1=5.5, cpu_percent=60.0)['host']['throttled_queue_load_active'])
        self.assertTrue(self._overview(load1=6.5, cpu_percent=74.9)['host']['throttled_queue_load_active'])
        self.assertFalse(self._overview(load1=6.5, cpu_percent=75.0)['host']['throttled_queue_load_active'])

        disable = self.handler.action_save_feature_settings('root', {'queue_load_note_enabled': '0'})
        self.assertTrue(disable.get('success'))
        self.assertFalse(self._overview(load1=8.0, cpu_percent=50.0)['host']['throttled_queue_load_active'])


class QueueLoadNoteUiTests(unittest.TestCase):
    def test_php_helper_renders_banner_card_and_settings_controls(self):
        php = shutil.which('php')
        if not php:
            self.skipTest('php binary unavailable')
        plugin_php = (ROOT / 'plugin' / 'uniselv-resman.php').read_text(encoding='utf-8')
        self.assertIn('admin-banner-load-note', plugin_php)
        self.assertIn('admin-card-load-note', plugin_php)
        self.assertIn('setting-queue-load-note-enabled', plugin_php)
        self.assertIn('setting-queue-load-min-load1', plugin_php)
        self.assertIn('setting-queue-load-max-cpu', plugin_php)

        install_py = (ROOT / 'plugin' / 'install.php').read_text(encoding='utf-8')
        self.assertIn("'queue_load_note_enabled'", install_py)
        self.assertIn("'queue_load_min_load1'", install_py)
        self.assertIn("'queue_load_max_cpu_percent'", install_py)

        # Extract uniselv_queue_load_note_state() and exercise it in real PHP 8+
        code = r"""
        $src = file_get_contents($argv[1]);
        if (!preg_match('/function\s+uniselv_queue_load_note_state\s*\([^)]*\)\s*\{.*?\n\}/s', $src, $m)) {
            fwrite(STDERR, "Missing uniselv_queue_load_note_state\n");
            exit(2);
        }
        eval($m[0]);
        $active = uniselv_queue_load_note_state(['telemetry_available' => true, 'load1' => 6.98, 'cpu_percent' => 63.01]);
        $inactive_cpu = uniselv_queue_load_note_state(['telemetry_available' => true, 'load1' => 6.98, 'cpu_percent' => 82.0]);
        $inactive_low = uniselv_queue_load_note_state(['telemetry_available' => true, 'load1' => 3.5, 'cpu_percent' => 45.0]);
        echo json_encode([$active, $inactive_cpu, $inactive_low]);
        """
        proc = subprocess.run(
            [php, '-r', code, str(ROOT / 'plugin' / 'uniselv-resman.php')],
            capture_output=True, text=True, check=True,
        )
        res = json.loads(proc.stdout)
        self.assertTrue(res[0]['active'])
        self.assertEqual(res[0]['note'], EXPECTED_NOTE)
        self.assertFalse(res[1]['active'])
        self.assertFalse(res[2]['active'])

    def test_js_live_updater_displays_and_clears_queue_load_note(self):
        node = shutil.which('node')
        if not node:
            self.skipTest('node binary unavailable')
        app_js = [str(p) for p in sorted((ROOT / 'plugin' / 'assets').glob('app*.js'), key=lambda p: (p.name != 'app.js', p.name))]  # app.js first, then the split files
        script = r"""
const fs = require('fs');
const vm = require('vm');
const makeEl = (id) => ({
  id,
  textContent: '',
  innerHTML: '',
  hidden: false,
  classList: {
    _set: new Set(),
    toggle(cls, force) {
      if (force === undefined) { this._set.has(cls) ? this._set.delete(cls) : this._set.add(cls); return this._set.has(cls); }
      if (force) this._set.add(cls); else this._set.delete(cls);
      return !!force;
    },
    contains(cls) { return this._set.has(cls); }
  }
});
const els = {
  'admin-banner-load-values': makeEl('admin-banner-load-values'),
  'admin-banner-load-note': makeEl('admin-banner-load-note'),
  'admin-card-load-note': makeEl('admin-card-load-note'),
};
const ctx = {
  window: {},
  document: { getElementById: (id) => els[id] || null },
  localStorage: { getItem: () => null, setItem: () => {} },
  console,
  Math, Number, String, Boolean, JSON, Array, Object, Set, Map, RegExp, parseInt, parseFloat, isFinite, setTimeout, clearTimeout
};
vm.createContext(ctx);
vm.runInContext(process.argv.slice(1).map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'), ctx);
const U = ctx.window.UniselvResMan;
if (typeof U.getQueueLoadNoteState !== 'function' || typeof U.updateAdminLoadNotes !== 'function') {
  console.error('Missing getQueueLoadNoteState / updateAdminLoadNotes');
  process.exit(2);
}
const activeState = U.getQueueLoadNoteState({ telemetry_available: true, load1: 6.98, cpu_percent: 63.01 });
U.updateAdminLoadNotes({ telemetry_available: true, load1: 6.98, load5: 6.03, load15: 5.25, cpu_percent: 63.01 });
const activeDom = {
  bannerValues: els['admin-banner-load-values'].textContent,
  bannerNote: els['admin-banner-load-note'].textContent,
  bannerHidden: els['admin-banner-load-note'].hidden,
  cardNote: els['admin-card-load-note'].textContent,
  cardActive: els['admin-card-load-note'].classList.contains('is-active'),
};
U.updateAdminLoadNotes({ telemetry_available: true, load1: 6.98, load5: 6.03, load15: 5.25, cpu_percent: 85.0 });
const clearedDom = {
  bannerNote: els['admin-banner-load-note'].textContent,
  bannerHidden: els['admin-banner-load-note'].hidden,
  cardNote: els['admin-card-load-note'].textContent,
  cardActive: els['admin-card-load-note'].classList.contains('is-active'),
};
console.log(JSON.stringify({ activeState, activeDom, clearedDom }));
"""
        proc = subprocess.run([node, '-e', script, *app_js], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, msg=proc.stderr or proc.stdout)
        out = json.loads(proc.stdout)
        self.assertTrue(out['activeState']['active'])
        self.assertEqual(out['activeState']['note'], EXPECTED_NOTE)
        self.assertEqual(out['activeDom']['bannerValues'], '6.98, 6.03, 5.25')
        self.assertFalse(out['activeDom']['bannerHidden'])
        self.assertEqual(out['activeDom']['bannerNote'], EXPECTED_NOTE)
        self.assertEqual(out['activeDom']['cardNote'], EXPECTED_NOTE)
        self.assertTrue(out['activeDom']['cardActive'])
        self.assertTrue(out['clearedDom']['bannerHidden'])
        self.assertEqual(out['clearedDom']['bannerNote'], '')
        self.assertFalse(out['clearedDom']['cardActive'])
        self.assertEqual(out['clearedDom']['cardNote'], 'Runnable tasks and uninterruptible waits')


if __name__ == '__main__':
    unittest.main()
