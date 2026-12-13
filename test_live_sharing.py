"""Live PHP worker sharing: plan-weighted shares, live shrink without restarts,
regrant hold time, stream-aware relay endings and the corrected relay deadline.

Everything runs in a temporary directory with loopback sockets; nothing touches
/run, /etc or systemd, so it is safe on a developer machine and on Linux CI.
"""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import ast
import contextlib
import json
import os
import pathlib
import queue
import re
import select
import signal
import socket
import struct
import sys
import tempfile
import threading
import time
import types
import unittest

ROOT = pathlib.Path(__file__).resolve().parent
SOURCE = (ROOT / 'core' / 'webuzo-isolation.py').read_text(encoding='utf-8')
CONSTANTS = {'CAPACITY_BUSY_HTML', 'GATEWAY_TIMEOUT_HTML', 'STREAM_CONTENT_TYPES'}


def load(names, overrides, replace=None):
    src = SOURCE
    for old, new in (replace or {}).items():
        src = src.replace(old, new)
    tree = ast.parse(src)
    body = []
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name in names:
            body.append(node)
        elif isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id in CONSTANTS for t in node.targets):
            body.append(node)
    ns = {'os': os, 're': re, 'json': json, 'time': time, 'pathlib': pathlib, 'queue': queue,
          'select': select, 'signal': signal, 'socket': socket, 'struct': struct, 'sys': sys,
          'threading': threading, 'subprocess': __import__('subprocess'),
          'lock': lambda _name: contextlib.nullcontext(),
          'atomic': lambda path, text, mode=0o600: (pathlib.Path(path).parent.mkdir(parents=True, exist_ok=True),
                                                    pathlib.Path(path).write_text(text, encoding='utf-8'))}
    ns.update(overrides)
    exec(compile(ast.Module(body=body, type_ignores=[]), 'isolation-live-sharing', 'exec'), ns)
    return ns


def record(kind, rid, payload=b''):
    return struct.pack('!BBHHBB', 1, kind, rid, len(payload), 0, 0) + payload


def parse_records(data):
    out = []
    while len(data) >= 8:
        _, kind, rid, length, padding, _ = struct.unpack('!BBHHBB', data[:8])
        if len(data) < 8 + length + padding:
            break
        out.append((kind, rid, data[8:8 + length]))
        data = data[8 + length + padding:]
    return out


class ShareWorkersTests(unittest.TestCase):
    def setUp(self):
        self.ns = load({'share_workers', 'live_sharing', '_small_count'}, {})

    def claims(self, **extra):
        rows = {'a-site': {'wanted': 20, 'rss': 100, 'weight': 32}, 'b-site': {'wanted': 20, 'rss': 100, 'weight': 8}}
        for name, values in extra.items():
            rows[name.replace('_', '-')].update(values)
        return rows

    def test_plan_mode_shares_in_proportion_to_plan_ceiling(self):
        grants = self.ns['share_workers'](self.claims(), 1000, {'shareMode': 'plan'})
        self.assertEqual(grants, {'a-site': 8, 'b-site': 2})

    def test_equal_mode_shares_evenly(self):
        grants = self.ns['share_workers'](self.claims(), 1000, {'shareMode': 'equal'})
        self.assertEqual(grants, {'a-site': 5, 'b-site': 5})

    def test_every_busy_site_gets_one_worker_before_weights_apply(self):
        claims = self.claims()
        claims['b-site']['weight'] = 1
        grants = self.ns['share_workers'](claims, 200, {'shareMode': 'plan'})
        self.assertEqual(grants, {'a-site': 1, 'b-site': 1})

    def test_streaming_site_keeps_a_worker_for_ordinary_pages(self):
        claims = self.claims(b_site={'streams': 1, 'weight': 4})
        grants = self.ns['share_workers'](claims, 300, {'shareMode': 'plan', 'streamReserveWorkers': 1})
        self.assertEqual(grants, {'a-site': 1, 'b-site': 2})
        grants = self.ns['share_workers'](claims, 300, {'shareMode': 'plan', 'streamReserveWorkers': 0})
        self.assertEqual(grants['b-site'], 1)

    def test_wanted_caps_and_budget_are_respected(self):
        claims = self.claims(a_site={'wanted': 2})
        grants = self.ns['share_workers'](claims, 10000, {'shareMode': 'plan'})
        self.assertEqual(grants, {'a-site': 2, 'b-site': 20})


class StreamDetectionTests(unittest.TestCase):
    def setUp(self):
        self.ns = load({'stream_response', 'fcgi_record', 'fcgi_page'}, {})

    def test_stream_content_types(self):
        sr = self.ns['stream_response']
        self.assertTrue(sr(b'Status: 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\n\r\ndata: 1'))
        self.assertTrue(sr(b'Content-type: application/connect+proto\r\n\r\n'))
        self.assertTrue(sr(b'Content-Type: text/html\r\nX-Accel-Buffering: no\r\n\r\n'))
        self.assertFalse(sr(b'Content-Type: text/html; charset=utf-8\r\n\r\n<p>text/event-stream</p>'))
        self.assertFalse(sr(b'Content-Type: application/json\r\n\r\n'))

    def test_fcgi_page_is_a_complete_responder_answer(self):
        data = self.ns['fcgi_page'](7, b'504 Gateway Timeout', b'x' * 70000)
        rows = parse_records(data)
        self.assertTrue(all(rid == 7 for _, rid, _ in rows))
        self.assertEqual([k for k, _, _ in rows][-2:], [6, 3])
        body = b''.join(p for k, _, p in rows if k == 6)
        self.assertTrue(body.startswith(b'Status: 504 Gateway Timeout\r\n'))
        self.assertEqual(body.split(b'\r\n\r\n', 1)[1], b'x' * 70000)


class LiveShrinkTests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.tmp = pathlib.Path(td.name)
        self.run = self.tmp / 'run'
        for sub in ('slots', 'demand', 'waiting'):
            (self.run / sub).mkdir(parents=True)
        self.cg = self.tmp / 'cgroup'
        group = self.cg / 'golden.slice' / 'golden-1018.slice'
        (group / 'wpiso-fpm-php84-grameensh.service').mkdir(parents=True)
        (group / 'memory.max').write_text(str(1600 * 1048576))
        (group / 'memory.high').write_text(str(1280 * 1048576))
        (group / 'memory.current').write_text(str(200 * 1048576))
        (group / 'memory.stat').write_text('file 0\ninactive_file 0\nfile_dirty 0\nfile_writeback 0\n')
        (group / 'pids.max').write_text('192')
        (group / 'wpiso-fpm-php84-grameensh.service' / 'memory.current').write_text(str(300 * 1048576))
        self.meminfo = self.tmp / 'meminfo'
        self.meminfo.write_text('MemTotal: 7937000 kB\nMemAvailable: 6000000 kB\n')
        self.policy = {'accountRuntimeCaps': True, 'maxActivePools': 10, 'hostReserveMiB': 1280, 'poolBudgetMiB': 2649,
                       'phpBudgetMiB': 3127, 'workerRssMiB': 140, 'opcacheMiB': 256, 'idleSeconds': 30,
                       'requestTimeoutSeconds': 120, 'warmIdleSeconds': 600, 'accountMaxWorkers': 32}
        names = {'proxy_limits', 'account_worker_ceiling', 'runtime_ceiling', 'publish_runtime_demand', 'waiting_units',
                 'peer_budget_pressure', 'contention_ceiling', 'fair_demand_ceiling', 'share_workers', 'live_sharing',
                 '_small_count', 'clear_elastic_demand', 'account_memory_usage', 'demand_grant', 'opcache_charge',
                 'master_charge', 'worker_charge', 'row_worker_charge', '_ceil', 'elastic_regrant_plan', 'settle_live_shrink'}
        self.ns = load(names, {
            'RUN': self.run, 'BASE': self.tmp / 'etc', 'policy': lambda: dict(self.policy),
            'pwd': types.SimpleNamespace(getpwnam=lambda u: types.SimpleNamespace(pw_uid=1018 if u == 'grameensh' else 1004)),
            'account_cgroup': lambda uid: f'/golden.slice/golden-{uid}.slice',
            'elastic_proxy_ready': lambda unit: True,
        }, replace={"'/sys/fs/cgroup'": repr(str(self.cg)), "'/proc/meminfo'": repr(str(self.meminfo))})
        self.unit = 'wpiso-fpm-php84-grameensh.service'
        self.limits = {'workers': 15, 'queue': 64, 'timeout': 114, 'memoryMiB': 114}
        self.overhead = 48 + 64 + 114  # master base + charged OPcache + relay memory

    def lease(self, **values):
        row = {'uid': 1018, 'nativeMaxChildren': 8, 'accountCeiling': 15, 'runtimeMaxChildren': 12,
               'costMiB': 12 * 140 + self.overhead, 'relayEnforced': True}
        row.update(values)
        (self.run / 'slots' / self.unit).write_text(json.dumps(row))

    def read_lease(self):
        return json.loads((self.run / 'slots' / self.unit).read_text())

    def test_account_boundary_shrinks_live_and_settles_as_work_finishes(self):
        self.lease()
        plan = self.ns['elastic_regrant_plan'](self.unit, self.limits, 10, 10, 0)
        self.assertTrue(plan['liveShrink'])
        self.assertEqual((plan['previous'], plan['ceiling'], plan['reasonDetail']), (12, 6, 'account_boundary'))
        row = self.read_lease()
        self.assertEqual(row['runtimeMaxChildren'], 6)
        self.assertEqual(row['costMiB'], 10 * 140 + self.overhead)  # ten requests are still running
        self.assertEqual(row['settleCostMiB'], 6 * 140 + self.overhead)
        self.assertFalse((self.run / 'waiting' / self.unit).exists(), 'a live shrink needs no restart ticket')
        self.assertEqual(self.ns['settle_live_shrink'](self.unit, self.limits, 8), 2 * 140)
        self.assertEqual(self.ns['settle_live_shrink'](self.unit, self.limits, 3), 2 * 140)
        row = self.read_lease()
        self.assertEqual(row['costMiB'], 6 * 140 + self.overhead)
        self.assertNotIn('settleCostMiB', row)
        self.assertIsNone(self.ns['settle_live_shrink'](self.unit, self.limits, 0))

    def test_legacy_lease_still_requests_a_drained_regrant(self):
        self.lease(relayEnforced=False)
        plan = self.ns['elastic_regrant_plan'](self.unit, self.limits, 10, 10, 0)
        self.assertNotIn('liveShrink', plan)
        ticket = json.loads((self.run / 'waiting' / self.unit).read_text())
        self.assertEqual((ticket['mode'], ticket['ceiling']), ('elastic', 6))
        self.assertLessEqual(ticket['expires'] - time.monotonic(), 20.5, 'restart tickets must not live for the whole timeout')

    def test_busy_running_neighbour_waits_out_the_hold_but_a_cold_one_does_not(self):
        self.policy['accountMaxWorkers'] = 12
        self.lease(lastGrowAt=time.time())
        self.ns['fair_demand_ceiling'] = lambda *args, **kwargs: 4
        peer = 'wpiso-fpm-php84-uniselvin.service'
        (self.run / 'slots' / peer).write_text(json.dumps({'uid': 1004, 'nativeMaxChildren': 8, 'runtimeMaxChildren': 2, 'costMiB': 600}))
        (self.run / 'waiting' / peer).write_text(json.dumps({'mode': 'elastic', 'uid': 1004, 'ceiling': 6, 'minimumMiB': 400,
                                                             'expires': time.monotonic() + 10}))
        self.assertIsNone(self.ns['elastic_regrant_plan'](self.unit, self.limits, 12, 12, 0))
        self.assertEqual(self.read_lease()['runtimeMaxChildren'], 12)
        cold = 'wpiso-fpm-php84-coldsite.service'
        (self.run / 'waiting' / cold).write_text(json.dumps({'uid': 1004, 'ceiling': 2, 'minimumMiB': 400, 'expires': time.monotonic() + 10}))
        plan = self.ns['elastic_regrant_plan'](self.unit, self.limits, 12, 12, 0)
        self.assertTrue(plan['liveShrink'])
        self.assertEqual(self.read_lease()['runtimeMaxChildren'], 4)

    def test_growth_records_the_hold_start(self):
        self.policy['accountMaxWorkers'] = 32
        (self.cg / 'golden.slice' / 'golden-1018.slice' / 'memory.max').write_text('3356491776')
        (self.cg / 'golden.slice' / 'golden-1018.slice' / 'memory.high').write_text('2684354560')
        self.lease(runtimeMaxChildren=9, costMiB=9 * 140 + self.overhead, settleCostMiB=1)
        plan = self.ns['elastic_regrant_plan'](self.unit, self.limits, 12, 9, 0)
        self.assertTrue(plan['liveGrowth'])
        row = self.read_lease()
        self.assertAlmostEqual(row['lastGrowAt'], time.time(), delta=5)
        self.assertNotIn('settleCostMiB', row)

    def test_demand_record_publishes_open_streams(self):
        self.ns['publish_runtime_demand'](self.unit, 1018, 15, 4, 500, 2)
        record = json.loads((self.run / 'demand' / self.unit).read_text())
        self.assertEqual(record['streams'], 2)


class FakeBackend:
    """A FastCGI 'PHP' on loopback: answers per scenario, then stalls."""

    def __init__(self, scenario):
        self.scenario = scenario
        self.server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.server.bind(('127.0.0.1', 0))
        self.server.listen(8)
        self.port = self.server.getsockname()[1]
        self.connections = []
        threading.Thread(target=self.serve, daemon=True).start()

    def serve(self):
        while True:
            try:
                conn, _ = self.server.accept()
            except OSError:
                return
            self.connections.append(conn)
            threading.Thread(target=self.answer, args=(conn,), daemon=True).start()

    def answer(self, conn):
        try:
            conn.recv(65536)
            if self.scenario == 'stream':
                conn.sendall(record(6, 1, b'Status: 200 OK\r\nContent-Type: text/event-stream\r\n\r\ndata: hello\n\n'))
            elif self.scenario == 'html':
                conn.sendall(record(6, 1, b'Status: 200 OK\r\nContent-Type: text/html\r\n\r\n<p>partial'))
            elif self.scenario == 'quick':
                conn.sendall(record(6, 1, b'Status: 200 OK\r\nContent-Type: text/plain\r\n\r\nok') + record(6, 1) + record(3, 1, b'\0' * 8))
            elif self.scenario == 'flood':
                conn.sendall(record(6, 1, b'Status: 200 OK\r\nContent-Type: text/html\r\n\r\n'))
                for _ in range(200):
                    conn.sendall(record(6, 1, b'<p>' + b'x' * 4000))
                    time.sleep(.02)
            elif self.scenario == 'reset':
                conn.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack('ii', 1, 0))
                conn.close()
                return
            time.sleep(30)
        except OSError:
            pass

    def connect(self, *args, **kwargs):
        return socket.create_connection(('127.0.0.1', self.port), timeout=5)

    def close(self):
        self.server.close()
        for conn in self.connections:
            with contextlib.suppress(OSError):
                conn.close()


class RelayEndingTests(unittest.TestCase):
    """serve_proxy with a loopback listener and a fake FastCGI backend."""

    @staticmethod
    def no_user(name):
        raise KeyError(name)

    def run_proxy(self, scenario, timeout=2, queue_wait=None, workers=2, script=None, upgrade_check=30):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        backend = FakeBackend(scenario)
        self.addCleanup(backend.close)
        ns = load({'serve_proxy', 'idle_retirement_reason', 'waiting_units', 'fcgi_record', 'fcgi_page', 'stream_response',
                   'code_identity', 'code_upgrade_ready'},
                  {'RUN': pathlib.Path(td.name), 'connect_backend': backend.connect,
                   'pwd': types.SimpleNamespace(getpwnam=self.no_user),
                   'policy': lambda: {'regrantDrainSeconds': 5}})
        listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        listener.bind(('127.0.0.1', 0))
        listener.listen(8)
        self.addCleanup(listener.close)
        limits = {'workers': workers, 'queue': 8, 'timeout': timeout, 'memoryMiB': 32}
        if queue_wait is not None:
            limits['queueWait'] = queue_wait
        self.logs = []
        original = sys.stderr

        class Capture:
            def write(inner, text):
                self.logs.append(text)

            def flush(inner):
                pass
        ns['sys'] = types.SimpleNamespace(stderr=Capture())
        if script:
            ns['__file__'] = script
        thread = threading.Thread(target=ns['serve_proxy'],
                                  args=(listener, 'wpiso-fpm-php85-test.service', None, 2, limits, False, 0),
                                  kwargs={'upgrade_check_seconds': upgrade_check}, daemon=True)
        thread.start()
        self.thread = thread
        self.addCleanup(thread.join, 8)
        return listener.getsockname()[1], original

    def request(self, port, wait=8):
        client = socket.create_connection(('127.0.0.1', port), timeout=wait)
        client.sendall(record(1, 1, struct.pack('!HB5x', 1, 0)) + record(4, 1) + record(5, 1))
        data = b''
        deadline = time.monotonic() + wait
        while time.monotonic() < deadline:
            try:
                chunk = client.recv(65536)
            except socket.timeout:
                break
            if not chunk:
                break
            data += chunk
            if any(kind == 3 for kind, _, _ in parse_records(data)):
                break
        client.close()
        return parse_records(data)

    def events(self):
        return [json.loads(line) for line in ''.join(self.logs).splitlines() if line.startswith('{')]

    def test_stream_ends_cleanly_at_the_deadline(self):
        port, _ = self.run_proxy('stream', timeout=2)
        rows = self.request(port)
        kinds = [kind for kind, _, _ in rows]
        self.assertEqual(kinds[-2:], [6, 3], 'stream must finish with end-of-stdout and END_REQUEST')
        self.assertIn(b'data: hello', b''.join(p for k, _, p in rows if k == 6))
        event = next(e for e in self.events() if e['reason'] == 'request_deadline')
        self.assertTrue(event['streaming'])

    def test_silent_backend_gets_a_504_page(self):
        port, _ = self.run_proxy('silent', timeout=2)
        rows = self.request(port)
        body = b''.join(p for k, _, p in rows if k == 6)
        self.assertTrue(body.startswith(b'Status: 504 Gateway Timeout'))
        self.assertEqual(rows[-1][0], 3)

    def test_partial_ordinary_page_is_not_disguised_as_complete(self):
        port, _ = self.run_proxy('html', timeout=2)
        rows = self.request(port)
        self.assertNotIn(3, [kind for kind, _, _ in rows])

    def test_queue_wait_does_not_shorten_the_run_budget(self):
        # One relay worker: the second request waits ~2 s in the queue behind the
        # first, then still gets its own full 3 s run budget.
        port, _ = self.run_proxy('stream', timeout=3, queue_wait=10, workers=1)
        results = {}

        def first():
            results['first'] = self.request(port, wait=10)
        thread = threading.Thread(target=first)
        thread.start()
        time.sleep(1)
        started = time.monotonic()
        rows = self.request(port, wait=12)
        elapsed = time.monotonic() - started
        thread.join(12)
        self.assertEqual([k for k, _, _ in rows][-1], 3)
        self.assertGreater(elapsed, 4.0, 'second request must get a full run budget after queueing')
        deadlines = [e for e in self.events() if e['reason'] == 'request_deadline']
        self.assertEqual(len(deadlines), 2)
        self.assertTrue(all(2.5 <= e['runSeconds'] <= 4.5 for e in deadlines))

    def test_visitor_disconnect_is_client_closed_not_a_relay_error(self):
        port, _ = self.run_proxy('flood', timeout=5)
        client = socket.create_connection(('127.0.0.1', port), timeout=5)
        client.sendall(record(1, 1, struct.pack('!HB5x', 1, 0)) + record(4, 1) + record(5, 1))
        client.recv(4096)
        client.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, struct.pack('ii', 1, 0))
        client.close()
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline and not any(e['reason'] in ('client_closed', 'relay_io_error') for e in self.events()):
            time.sleep(.05)
        reasons = [e['reason'] for e in self.events()]
        self.assertIn('client_closed', reasons)
        self.assertNotIn('relay_io_error', reasons)

    def test_backend_reset_is_still_a_relay_error(self):
        port, _ = self.run_proxy('reset', timeout=3)
        self.request(port, wait=4)
        deadline = time.monotonic() + 3
        while time.monotonic() < deadline and not any(e['reason'] == 'relay_io_error' for e in self.events()):
            time.sleep(.05)
        errors = [e for e in self.events() if e['reason'] == 'relay_io_error']
        self.assertEqual([e['side'] for e in errors], ['backend'])
        self.assertNotIn('client_closed', [e['reason'] for e in self.events()])

    def gateway_script(self, text='VALUE = 1\n'):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        path = pathlib.Path(td.name) / 'webuzo-isolation.py'
        path.write_text(text, encoding='utf-8')
        return path

    def test_deploy_retires_the_gateway_only_after_in_flight_work(self):
        script = self.gateway_script()
        port, _ = self.run_proxy('stream', timeout=3, workers=1, script=str(script), upgrade_check=.1)
        results = {}
        client = threading.Thread(target=lambda: results.update(rows=self.request(port, wait=10)))
        client.start()
        time.sleep(.6)
        script.write_text('VALUE = 22\n', encoding='utf-8')  # a deploy while a stream is in flight
        time.sleep(1)
        self.assertTrue(self.thread.is_alive(), 'must not retire while a request is in flight')
        client.join(10)
        self.assertEqual(results['rows'][-1][0], 3, 'the in-flight stream still ends cleanly')
        self.thread.join(5)
        self.assertFalse(self.thread.is_alive(), 'gateway retires once nothing is in flight')
        reasons = [e['reason'] for e in self.events()]
        self.assertIn('code_upgrade_pending', reasons)
        self.assertLess(reasons.index('request_deadline'), reasons.index('code_upgrade_retire'))

    def test_broken_deploy_keeps_the_running_gateway(self):
        script = self.gateway_script()
        port, _ = self.run_proxy('quick', timeout=3, script=str(script), upgrade_check=.1)
        script.write_text('def broken(:\n', encoding='utf-8')
        time.sleep(.8)
        self.assertTrue(self.thread.is_alive())
        rows = self.request(port)
        self.assertEqual(rows[-1][0], 3)
        self.assertEqual([e['reason'] for e in self.events()].count('code_upgrade_blocked'), 1,
                         'a broken file is reported once, not recompiled every check')

    def test_code_upgrade_ready_needs_a_changed_file_that_compiles(self):
        ns = load({'code_identity', 'code_upgrade_ready'}, {})
        script = self.gateway_script()
        started = ns['code_identity'](str(script))
        self.assertEqual(ns['code_upgrade_ready'](str(script), started)[0], False)
        script.write_text('VALUE = 100\n', encoding='utf-8')
        self.assertTrue(ns['code_upgrade_ready'](str(script), started)[0])
        script.write_text('def broken(:\n', encoding='utf-8')
        ready, bad = ns['code_upgrade_ready'](str(script), started)
        self.assertFalse(ready)
        self.assertEqual(ns['code_upgrade_ready'](str(script), started, bad), (False, bad))
        self.assertEqual(ns['code_upgrade_ready'](str(script) + '.missing', started), (False, None))

    def test_queue_wait_limit_returns_the_busy_page(self):
        port, _ = self.run_proxy('stream', timeout=4, queue_wait=1, workers=1)
        thread = threading.Thread(target=lambda: self.request(port, wait=10))
        thread.start()
        time.sleep(.5)
        rows = self.request(port, wait=10)
        thread.join(12)
        body = b''.join(p for k, _, p in rows if k == 6)
        self.assertTrue(body.startswith(b'Status: 503 Service Unavailable'))
        self.assertTrue(any(e['reason'] == 'queue_deadline' for e in self.events()))


class RelayBudgetTests(unittest.TestCase):
    def test_unit_argument_is_already_the_relay_budget(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        tmp = pathlib.Path(td.name)
        stat = tmp / 'stat'
        stat.write_text('1 (python3) ' + ' '.join(['0'] * 30))
        captured = {}
        fake_socket = types.SimpleNamespace(fromfd=lambda *a: types.SimpleNamespace(close=lambda: None),
                                            AF_UNIX=1, SOCK_STREAM=1)
        ns = load({'fastcgi_proxy', 'proxy_limits', 'live_sharing'},
                  {'RUN': tmp, 'BASE': tmp, 'socket': fake_socket,
                   'policy': lambda: {'hostReserveMiB': 1, 'queueWaitSeconds': 60},
                   'serve_proxy': lambda listener, unit, backend, idle, limits, **kw: captured.update(limits)},
                  replace={"'/proc/self/stat'": repr(str(stat))})
        ns['fastcgi_proxy']('wpiso-fpm-php85-uniselvin.service', '/run/x.sock', 600, 21, 64, 114)
        self.assertEqual(captured['timeout'], 114)
        self.assertEqual(captured['queueWait'], 60)


if __name__ == '__main__':
    unittest.main()
