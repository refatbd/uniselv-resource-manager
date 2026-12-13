import _resman_test_support  # noqa: F401  (refuses to run as root)
import ast
import contextlib
import json
import os
import pathlib
import queue
import re
import sqlite3
import sys
import tempfile
import time
import types
import unittest
from contextlib import closing
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'agent'))

from collector import MetricsCollector
from schema import init_db


def _load_isolation_functions(names, overrides):
    src = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
    tree = ast.parse(src)
    selected = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    ns = {
        'os': os,
        're': re,
        'json': json,
        'time': time,
        'pathlib': pathlib,
        'queue': queue,
        'pwd': types.SimpleNamespace(getpwnam=lambda u: types.SimpleNamespace(pw_uid=1018 if u == 'grameensh' else 1004)),
        'lock': lambda _name: contextlib.nullcontext(),
        'atomic': lambda path, text, mode=0o600: (path.parent.mkdir(parents=True, exist_ok=True), path.write_text(text, encoding='utf-8')),
    }
    ns.update(overrides)
    exec(compile(ast.Module(body=selected, type_ignores=[]), 'isolation-test', 'exec'), ns)
    return ns


class ElasticLeaseCeilingTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.tmp = pathlib.Path(td.name)
        self.run_dir = self.tmp / 'run'
        self.cg_root = self.tmp / 'cgroup'
        (self.run_dir / 'slots').mkdir(parents=True)
        (self.run_dir / 'demand').mkdir(parents=True)
        (self.run_dir / 'waiting').mkdir(parents=True)
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'wpiso-fpm-php84-grameensh.service').mkdir(parents=True)
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.max').write_text('3356491776')
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.high').write_text('2684354560')
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.current').write_text(str(200 * 1048576))
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.stat').write_text(
            'file 0\ninactive_file 0\nfile_dirty 0\nfile_writeback 0\n'
        )
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'pids.max').write_text('192')
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'wpiso-fpm-php84-grameensh.service' / 'memory.current').write_text(
            str(300 * 1048576)
        )
        self.proc_meminfo = self.tmp / 'meminfo'
        self.proc_meminfo.write_text('MemTotal:        7937000 kB\nMemAvailable:    6000000 kB\n')
        self.policy_cfg = {
            'accountRuntimeCaps': True,
            'maxActivePools': 10,
            'hostReserveMiB': 1280,
            'poolBudgetMiB': 2649,
            'phpBudgetMiB': 3127,
            'workerRssMiB': 140,
            'opcacheMiB': 256,
            'idleSeconds': 30,
            'requestTimeoutSeconds': 120,
            'warmIdleSeconds': 600,
            'accountMaxWorkers': 32,
        }

    def _patch_paths_for(self, src_text):
        # Redirect hardcoded /sys/fs/cgroup and /proc/meminfo inside the test AST wrapper
        patched = (
            src_text
            .replace("'/sys/fs/cgroup'", repr(str(self.cg_root)))
            .replace("'/sys/fs/cgroup'+", repr(str(self.cg_root)) + "+")
            .replace("'/proc/meminfo'", repr(str(self.proc_meminfo)))
        )
        return patched

    def _compile_patched(self, names, extra=None):
        src = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
        tree = ast.parse(self._patch_paths_for(src))
        selected = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
        ns = {
            'os': os,
            're': re,
            'json': json,
            'time': time,
            'pathlib': pathlib,
            'queue': queue,
            'RUN': self.run_dir,
            'BASE': self.tmp / 'etc',
            'pwd': types.SimpleNamespace(getpwnam=lambda u: types.SimpleNamespace(pw_uid=1018 if u == 'grameensh' else 1004)),
            'lock': lambda _name: contextlib.nullcontext(),
            'atomic': lambda path, text, mode=0o600: (path.parent.mkdir(parents=True, exist_ok=True), path.write_text(text, encoding='utf-8')),
            'policy': lambda: dict(self.policy_cfg),
            'account_cgroup': lambda uid: f'/golden.slice/golden-{uid}.slice',
            'ensure_limits': lambda user, uid: None,
        }
        if extra:
            ns.update(extra)
        exec(compile(ast.Module(body=selected, type_ignores=[]), 'isolation-patched', 'exec'), ns)
        return ns

    def test_elastic_regrant_plan_accepts_account_ceiling_above_native(self):
        names = [
            'proxy_limits', 'account_worker_ceiling', 'runtime_ceiling',
            'publish_runtime_demand', 'waiting_units', 'peer_budget_pressure',
            'contention_ceiling', 'fair_demand_ceiling', 'share_workers', 'live_sharing', '_small_count', 'settle_live_shrink', 'clear_elastic_demand',
            'account_memory_usage', 'demand_grant', 'opcache_charge', 'master_charge', 'worker_charge', 'row_worker_charge', '_ceil', 'elastic_regrant_plan',
        ]
        ns = self._compile_patched(names, {'elastic_proxy_ready': lambda unit: True})
        unit = 'wpiso-fpm-php84-grameensh.service'
        (self.run_dir / 'slots' / unit).write_text(json.dumps({
            'uid': 1018,
            'nativeMaxChildren': 8,
            'accountCeiling': 15,
            'runtimeMaxChildren': 9,
            'costMiB': 9 * 140 + 48 + 256 + 114,
            'relayEnforced': True,
        }))
        limits = {'workers': 15, 'queue': 64, 'timeout': 114, 'memoryMiB': 114}
        plan = ns['elastic_regrant_plan'](unit, limits, demand=12)
        self.assertIsNotNone(plan)
        self.assertTrue(plan.get('liveGrowth'))
        self.assertEqual(plan['previous'], 9)
        self.assertEqual(plan['ceiling'], 12)
        updated = json.loads((self.run_dir / 'slots' / unit).read_text())
        self.assertEqual(updated['runtimeMaxChildren'], 12)

    def test_elastic_regrant_plan_shrinks_when_account_ceiling_drops_below_current(self):
        names = [
            'proxy_limits', 'account_worker_ceiling', 'runtime_ceiling',
            'publish_runtime_demand', 'waiting_units', 'peer_budget_pressure',
            'contention_ceiling', 'fair_demand_ceiling', 'share_workers', 'live_sharing', '_small_count', 'settle_live_shrink', 'clear_elastic_demand',
            'account_memory_usage', 'demand_grant', 'opcache_charge', 'master_charge', 'worker_charge', 'row_worker_charge', '_ceil', 'elastic_regrant_plan',
        ]
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.max').write_text(str(1600 * 1048576))
        (self.cg_root / 'golden.slice' / 'golden-1018.slice' / 'memory.high').write_text(str(1280 * 1048576))
        ns = self._compile_patched(names, {
            'elastic_proxy_ready': lambda unit: True,
        })
        unit = 'wpiso-fpm-php84-grameensh.service'
        (self.run_dir / 'slots' / unit).write_text(json.dumps({
            'uid': 1018,
            'nativeMaxChildren': 8,
            'accountCeiling': 15,
            'runtimeMaxChildren': 12,
            'costMiB': 12 * 140 + 48 + 256 + 114,
            'relayEnforced': True,
        }))
        limits = {'workers': 15, 'queue': 64, 'timeout': 114, 'memoryMiB': 114}
        plan = ns['elastic_regrant_plan'](unit, limits, demand=10)
        self.assertIsNotNone(plan)
        self.assertFalse(plan.get('liveGrowth'))
        self.assertEqual(plan['previous'], 12)
        self.assertEqual(plan['ceiling'], 6)
        self.assertEqual(plan['reasonDetail'], 'account_boundary')

    def test_fair_demand_ceiling_respects_peer_account_ceiling_above_native(self):
        names = ['contention_ceiling', 'peer_budget_pressure', 'fair_demand_ceiling', 'share_workers', 'live_sharing', '_small_count', 'settle_live_shrink', 'opcache_charge', 'master_charge', 'worker_charge', 'row_worker_charge', '_ceil']
        self.policy_cfg['phpBudgetMiB'] = 2400
        ns = self._compile_patched(names)
        u_self = 'wpiso-fpm-php84-uniselvin.service'
        u_peer = 'wpiso-fpm-php84-grameensh.service'
        leases = {
            u_self: {'uid': 1004, 'nativeMaxChildren': 8, 'accountCeiling': 21, 'runtimeMaxChildren': 6, 'costMiB': 6 * 140 + 368},
            u_peer: {'uid': 1018, 'nativeMaxChildren': 8, 'accountCeiling': 15, 'runtimeMaxChildren': 9, 'costMiB': 9 * 140 + 418},
        }
        (self.run_dir / 'demand' / u_peer).write_text(json.dumps({
            'uid': 1018, 'wanted': 12, 'ceiling': 15, 'expires': time.monotonic() + 30, 'minimumMiB': 558,
        }))
        target = ns['fair_demand_ceiling'](u_self, ceiling=21, demand=14, leases=leases, peers=set(), p=self.policy_cfg)
        # Available worker budget after overhead (~368+418=786): 2400-786=1614 MiB -> 11 workers split fairly (6 and 5),
        # NOT 21 (which happens if peer demand with ceiling=15 > native=8 is rejected).
        self.assertLess(target, 14)

    def test_admit_regrant_honors_elastic_ticket_above_native_max_children(self):
        names = [
            'request_seconds', 'proxy_limits', 'account_worker_ceiling', 'runtime_ceiling',
            'runtime_pool', 'private_backend', 'demand_grant', 'opcache_charge', 'master_charge', 'worker_charge', 'row_worker_charge', '_ceil', 'waiting_units',
            'contention_ceiling', 'account_memory_usage', 'admit',
        ]
        src = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
        # Replace /proc/self/cgroup check in admit with valid slice cgroup
        self.proc_self_cg = self.tmp / 'self_cgroup'
        self.proc_self_cg.write_text('0::/golden.slice/golden-1018.slice/wpiso-fpm-php84-grameensh.service\n')
        patched_src = self._patch_paths_for(src).replace("'/proc/self/cgroup'", repr(str(self.proc_self_cg)))
        tree = ast.parse(patched_src)
        selected = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
        (self.tmp / 'etc' / 'php84').mkdir(parents=True)
        (self.tmp / 'etc' / 'php84' / 'grameensh.conf').write_text(
            '[grameensh-user]\nlisten = /run/webuzo-isolation/php84-grameensh.sock\n'
            'listen.backlog = 64\npm = ondemand\npm.max_children = 15\nrequest_terminate_timeout = 120s\n'
        )
        unit = 'wpiso-fpm-php84-grameensh.service'
        (self.run_dir / 'waiting' / unit).write_text(json.dumps({
            'mode': 'elastic', 'uid': 1018, 'ceiling': 12, 'minimumMiB': 558, 'expires': time.monotonic() + 60,
        }))
        ns = {
            'os': os,
            're': re,
            'json': json,
            'time': time,
            'pathlib': pathlib,
            'queue': queue,
            'sys': sys,
            'RUN': self.run_dir,
            'BASE': self.tmp / 'etc',
            'pwd': types.SimpleNamespace(getpwnam=lambda u: types.SimpleNamespace(pw_uid=1018)),
            'lock': lambda _name: contextlib.nullcontext(),
            'atomic': lambda path, text, mode=0o600: (path.parent.mkdir(parents=True, exist_ok=True), path.write_text(text, encoding='utf-8')),
            'policy': lambda: dict(self.policy_cfg),
            'account_cgroup': lambda uid: f'/golden.slice/golden-{uid}.slice',
            'ensure_limits': lambda user, uid: None,
            'elastic_proxy_ready': lambda u: True,
        }
        exec(compile(ast.Module(body=selected, type_ignores=[]), 'admit-test', 'exec'), ns)
        ns['admit'](unit, 8)
        lease = json.loads((self.run_dir / 'slots' / unit).read_text())
        self.assertEqual(lease['nativeMaxChildren'], 8)
        self.assertEqual(lease['accountCeiling'], 15)
        self.assertEqual(lease['runtimeMaxChildren'], 12)


class CollectorCpuPrecisionTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.tmp = pathlib.Path(td.name)
        self.db_path = str(self.tmp / 'resman.sqlite')
        init_db(self.db_path)

    def test_collect_step_records_golden_slice_cpu_and_uses_per_user_elapsed(self):
        c = MetricsCollector.__new__(MetricsCollector)
        c.db_path = self.db_path
        c.prev_user_stats = {}
        c.prev_sys_cpu = (1000, 500)
        c.prev_time = 100.0
        c.prev_epoch = 100
        c.host_cpu_count = 4
        c.settings = {
            'telemetry_enabled': True,
            'telemetry_interval': 5,
            'snapshot_on_throttle': False,
            'snapshot_on_oom': False,
            'snapshot_on_task_limit': False,
            'snapshot_cooldown_sec': 60,
            'alert_threshold_cpu': 75,
            'alert_threshold_mem': 80,
            'alert_threshold_tasks': 80,
        }
        c.last_snapshot_time = {}
        c.last_hourly_snapshot_time = {}
        c.pressure_history = {}
        c.last_sustained_event_time = {}
        c.runaway_proc_tracker = {}
        c.proc_prev_ticks = {}

        c.get_webuzo_users = lambda force=False: {
            'grameensh': {'uid': 1018, 'plan_name': 'turbo', 'domain': 'grameenshadbymisti.com'}
        }
        c.get_user_limits = lambda uid, plan, force=False: {
            'cpuquota': 200, 'mem_max': 3356491776, 'memhigh': 2684354560,
            'maxtask': 192, 'read_bw': '294M', 'write_bw': '176M', 'diskread': 3529, 'diskwrite': 2352,
        }
        c.read_system_cpu = lambda: (2000, 900)

        # Simulate tick 1 at t=105.0 (user cgroup read at 105.0, golden.slice read at 105.0)
        # Simulate tick 2 where loop started at t=110.0 (elapsed=5.0),
        # but user cgroup read happened at 110.25 after snapshot work (user_elapsed=5.25)!
        # Exact 200% CPU over 5.25s = 10_500_000 usec.
        # Loop-elapsed math would wrongly report 10_500_000 / 5.0 = 210.0% (>200% quota)!
        user_reads = iter([
            ('/sys/fs/cgroup/golden.slice/golden-1018.slice', {
                'slice_path': '/sys/fs/cgroup/golden.slice/golden-1018.slice',
                'slice_paths': ['/sys/fs/cgroup/golden.slice/golden-1018.slice'],
                'isolation_drift': False,
                'cpu_usage_usec': 1_000_000,
                'nr_throttled': 0,
                'throttled_usec': 0,
                'mem_current': 500_000_000,
                'mem_anon': 400_000_000,
                'mem_file': 100_000_000,
                'mem_swap': 0,
                'oom_kill': 0,
                'mem_high_events': 0,
                'mem_max_events': 0,
                'tasks_current': 16,
                'task_limit_events': 0,
                'io': {'rbytes': 0, 'wbytes': 0, 'rios': 0, 'wios': 0},
                'sample_mono': 105.0,
            }),
            ('/sys/fs/cgroup/golden.slice/golden-1018.slice', {
                'slice_path': '/sys/fs/cgroup/golden.slice/golden-1018.slice',
                'slice_paths': ['/sys/fs/cgroup/golden.slice/golden-1018.slice'],
                'isolation_drift': False,
                'cpu_usage_usec': 11_500_000,
                'nr_throttled': 10,
                'throttled_usec': 500_000,
                'mem_current': 500_000_000,
                'mem_anon': 400_000_000,
                'mem_file': 100_000_000,
                'mem_swap': 0,
                'oom_kill': 0,
                'mem_high_events': 0,
                'mem_max_events': 0,
                'tasks_current': 16,
                'task_limit_events': 0,
                'io': {'rbytes': 0, 'wbytes': 0, 'rios': 0, 'wios': 0},
                'sample_mono': 110.25,
            }),
        ])
        c.read_user_cgroup = lambda uid: next(user_reads)

        golden_dir = self.tmp / 'golden.slice'
        golden_dir.mkdir()
        (golden_dir / 'memory.current').write_text('2147483648')
        golden_stat = golden_dir / 'cpu.stat'
        golden_stat.write_text('usage_usec 2000000\n')

        orig_parse_kv = sys.modules['collector'].parse_key_value_file
        orig_parse_int = sys.modules['collector'].parse_int_file

        def fake_parse_kv(path):
            if path == '/sys/fs/cgroup/golden.slice/cpu.stat':
                return orig_parse_kv(str(golden_stat))
            if path == '/proc/meminfo':
                return {'MemTotal:': '8000000kB', 'MemAvailable:': '4000000kB', 'SwapTotal:': '0kB', 'SwapFree:': '0kB'}
            return orig_parse_kv(path)

        def fake_parse_int(path):
            if path == '/sys/fs/cgroup/golden.slice/memory.current':
                return 2147483648
            return orig_parse_int(path)

        call_state = {'step': 1, 'idx': 0}

        def fake_monotonic():
            call_state['idx'] += 1
            if call_state['step'] == 1:
                return 105.0
            return 110.0 if call_state['idx'] == 1 else 110.25

        with patch('collector.parse_key_value_file', side_effect=fake_parse_kv), \
             patch('collector.parse_int_file', side_effect=fake_parse_int), \
             patch('collector.time.monotonic', side_effect=fake_monotonic), \
             patch('collector.time.time', side_effect=lambda: 105.0 if call_state['step'] == 1 else 110.0):
            c.collect_step()
            call_state['step'] = 2
            call_state['idx'] = 0
            # 12_500_000 - 2_000_000 = 10_500_000 usec over 5.25s = 200.0%
            golden_stat.write_text('usage_usec 12500000\n')
            c.collect_step()

        with closing(sqlite3.connect(self.db_path)) as conn:
            samples = conn.execute('SELECT cpu_percent FROM samples ORDER BY timestamp ASC').fetchall()
            sys_rows = conn.execute('SELECT golden_slice_cpu_percent FROM system_metrics ORDER BY timestamp ASC').fetchall()

        self.assertEqual(len(samples), 2)
        self.assertAlmostEqual(samples[1][0], 200.0, places=2)
        self.assertEqual(len(sys_rows), 2)
        self.assertAlmostEqual(sys_rows[1][0], 200.0, places=2)


if __name__ == '__main__':
    unittest.main()
