import os
import sys
import time
import json
import socket
import signal
import threading
import pathlib
import subprocess
import shutil
import struct
import secrets
import grp
import pwd
import sqlite3

from collector import MetricsCollector
from ipc_server import IpcRequestHandler
from golden_shield_manager import GoldenShieldManager
import openswoole_manager
import platform_manager
import app_profiles
import runtime_governance
import tuning
import openssl_runtime

SOCKET_PATH = '/run/uniselv-resman/agent.sock'
TOKEN_PATH = '/run/uniselv-resman/broker.token'
DB_PATH = '/var/lib/uniselv-resource-manager/resman.sqlite'
MAX_PAYLOAD_BYTES = 524288      # default; live value: tuning agent_ipc_max_payload_kib
MAX_CONCURRENT_CLIENTS = 24     # default; live value: tuning agent_ipc_max_clients
ADMISSION_REJECT_LOG = pathlib.Path('/run/webuzo-isolation/stats/admission-rejects.log')


def _log(tag, error):
    try:
        print(f"[{tag}] {type(error).__name__}: {error}", file=sys.stderr, flush=True)
    except Exception:
        pass

class AgentDaemon:
    def __init__(self, socket_path: str = SOCKET_PATH, db_path: str = DB_PATH):
        self.socket_path = socket_path
        self.db_path = db_path
        self.running = True
        self.collector = MetricsCollector(db_path=self.db_path)
        self.handler = IpcRequestHandler(db_path=self.db_path, collector=self.collector)
        self.golden_shield = GoldenShieldManager(db_conn_factory=self.handler.get_db)
        self.server_sock = None
        self.broker_token = None
        self.max_clients = int(tuning.get('agent_ipc_max_clients', self.db_path))
        self.client_semaphore = threading.BoundedSemaphore(self.max_clients)
        self.threads = {}
        self.last_admission_alert = 0.0

    def generate_broker_token(self):
        """Generate ephemeral high-entropy token readable only by root and webuzo group."""
        self.broker_token = secrets.token_hex(32)
        token_file = pathlib.Path(TOKEN_PATH)
        token_file.parent.mkdir(parents=True, exist_ok=True)
        token_file.write_text(self.broker_token, encoding='utf-8')
        try:
            gid = grp.getgrnam('webuzo').gr_gid
            os.chown(str(token_file), 0, gid)
            os.chmod(str(token_file), 0o640)
        except Exception:
            os.chmod(str(token_file), 0o600)

    def check_expired_overrides(self):
        """Serialize boost recovery and only finish after effective restoration."""
        with self.handler._override_lock:
            conn = self.handler.get_db()
            try:
                expired = conn.execute("SELECT * FROM temporary_overrides WHERE (status IN ('applying','active','failed_restoration') AND expires_at <= ?) OR status = 'applying'", (int(time.time()),)).fetchall()
            finally:
                conn.close()
            for row in expired:
                try:
                    result = self.handler.restore_temporary_override(row, 'system')
                except Exception as error:
                    result = {'error': str(error)}
                success = result.get('success') is True
                status = 'expired' if success else 'failed_restoration'
                conn = self.handler.get_db()
                try:
                    changed = conn.execute("UPDATE temporary_overrides SET status = ? WHERE id = ? AND status IN ('applying','active','failed_restoration')", (status, row['id'])).rowcount
                    if changed and (success or row['status'] != status):
                        conn.execute("INSERT INTO audit_log (timestamp, actor, action, target_account, details_json) VALUES (?, 'system', ?, ?, ?)",
                            (int(time.time()), 'override_expired' if success else 'override_restoration_failed', row['username'], json.dumps({'override_id': row['id'], 'restored_plan': row['original_plan'], 'result': result})))
                    conn.commit()
                finally:
                    conn.close()

    def ensure_startup_enforcement_boundaries(self):
        """Verify that every registered Webuzo account has its cgroup limits active before workloads run."""
        try:
            tuning.write_isolation_tuning()
        except Exception as e:
            _log('Agent Tuning Init Error', e)
        try:
            # One-time: features accounts already use stay switched on in their Feature Switches.
            fp = self.handler.initialize_feature_prefs()
            if fp.get('switched_on'):
                print(f"[Agent Feature Switches Init] {json.dumps(fp)}", file=sys.stderr)
        except Exception as e:
            _log('Agent Feature Switches Init Error', e)
        try:
            import extra_features
            extra_features.ensure_schema(self.db_path)
        except Exception as e:
            _log('Agent Extra Features Schema Error', e)
        try:
            users = self.collector.get_webuzo_users()
        except Exception as e:
            _log('Agent Startup Users Error', e)
            users = {}
        for uname, udata in users.items():
            uid = udata['uid']
            golden_slice = pathlib.Path(f'/sys/fs/cgroup/golden.slice/golden-{uid}.slice')
            if not golden_slice.exists():
                try:
                    subprocess.run(['python3', '/usr/local/sbin/golden-shield.py', 'prepare-account', str(uid)], capture_output=True, timeout=15)
                except Exception:
                    pass

        try:
            self.golden_shield.reconcile_hardware_changes()
        except Exception as e:
            print(f"[Agent Hardware Init Error] {e}", file=sys.stderr)

        try:
            sync_res = runtime_governance.sync_default_php_symlinks()
            if sync_res and sync_res.get('drifts'):
                print(f"[Agent Default PHP Init] Healed {len(sync_res['drifts'])} CLI symlink drift(s) to {sync_res['defaultVersion']}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Default PHP Init Error] {e}", file=sys.stderr)

        try:
            redis_heal = platform_manager.reconcile_redis_health(self.db_path, restart_service=True)
            if redis_heal and (redis_heal.get('repaired_acl') or redis_heal.get('repaired_conf') or redis_heal.get('restarted_service')):
                print(f"[Agent Redis Self-Heal Init] {json.dumps(redis_heal)}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Redis Self-Heal Init Error] {e}", file=sys.stderr)

        try:
            chr_heal = platform_manager.reconcile_chrome_permissions(self.collector, self.db_path)
            if chr_heal and chr_heal.get('repaired'):
                print(f"[Agent Chrome Self-Heal Init] {json.dumps(chr_heal)}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Chrome Self-Heal Init Error] {e}", file=sys.stderr)

        try:
            warp_heal = platform_manager.reconcile_warp_permissions(self.collector, self.db_path)
            if warp_heal and warp_heal.get('repaired'):
                print(f"[Agent WARP Self-Heal Init] {json.dumps(warp_heal)}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent WARP Self-Heal Init Error] {e}", file=sys.stderr)

        try:
            qmt = platform_manager.reconcile_queue_worker_max_time(db_path=self.db_path)
            if qmt.get('updated') or qmt.get('baselines'):
                print(f"[Agent Queue Max-Time Init] {json.dumps(qmt)}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Queue Max-Time Init Error] {e}", file=sys.stderr)

        try:
            clock = platform_manager.reconcile_scheduler_clock(db_path=self.db_path)
            if any(clock.get(k) for k in ('switched', 'waiting', 'skipped', 'failed')):
                print(f"[Agent Scheduler Clock Init] {json.dumps(clock)}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Scheduler Clock Init Error] {e}", file=sys.stderr)

        try:
            if getattr(self.collector, 'circuit_breaker_active', False):
                print(f"[Agent Startup] Circuit breaker active with {len(self.collector.circuit_breaker_throttled_users)} throttled users. Checking load...", file=sys.stderr)
                load1, _, _ = os.getloadavg()
                if load1 <= self.collector.circuit_breaker_recovery_threshold:
                    print(f"[Agent Startup] Load healthy ({load1:.2f} <= {self.collector.circuit_breaker_recovery_threshold}), restoring quotas...", file=sys.stderr)
                    self.collector._restore_circuit_breaker_quotas()
                else:
                    print(f"[Agent Startup] Load elevated ({load1:.2f} > {self.collector.circuit_breaker_recovery_threshold}), maintaining throttled state.", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Circuit Breaker Init Error] {e}", file=sys.stderr)

    def check_scheduled_reports(self):
        """A16: Automatic background execution of daily/weekly capacity & security reports."""
        conn = sqlite3.connect(self.db_path)
        try:
            cur = conn.cursor()
            cur.execute("SELECT key, value FROM settings WHERE key IN ('report_schedule', 'last_scheduled_report_ts')")
            settings = dict(cur.fetchall())
            schedule = settings.get('report_schedule', 'daily').lower()
            if schedule == 'disabled' or schedule == '0':
                return

            last_ts = int(settings.get('last_scheduled_report_ts', 0))
            now = int(time.time())
            interval = 86400 if schedule == 'daily' else (7 * 86400)

            if now - last_ts >= interval:
                print(f"[Agent Scheduled Report] Triggering {schedule} background report...", file=sys.stderr)
                res = self.handler.action_dispatch_scheduled_report('daemon_scheduler', {'report_type': schedule})
                if res.get('success'):
                    print(f"[Agent Scheduled Report] Successfully stored report #{res.get('report_id')}", file=sys.stderr)
        except Exception as e:
            print(f"[Agent Scheduled Report Error] {e}", file=sys.stderr)
        finally:
            conn.close()

    def collector_loop(self):
        """Periodic background collection thread."""
        last_prune = 0
        last_drift_check = 0
        last_redis_check = 0
        last_report_check = 0
        last_log_scan = 0
        last_policy_enforcement = 0
        last_profile_tick = 0
        profile_worker = None
        self.ensure_startup_enforcement_boundaries()

        while self.running:
            try:
                # 1. ALWAYS check expired overrides, even during maintenance mode
                self.check_expired_overrides()

                # 2. Collect telemetry only if not in maintenance mode
                if not self.handler.maintenance_mode:
                    if time.monotonic() - last_profile_tick >= 15 and (profile_worker is None or not profile_worker.is_alive()):
                        profile_worker = threading.Thread(target=app_profiles.tick, args=(self.db_path,), daemon=True)
                        profile_worker.start()
                        last_profile_tick = time.monotonic()
                    self.collector.collect_step()
                    self.collector.check_overload_circuit_breaker()

                    # Heavy /proc process scans, watchdog, & policy enforcement throttled to 15s cadence
                    now_enf = time.time()
                    if now_enf - last_policy_enforcement >= tuning.get('agent_enforcement_interval_sec', self.db_path):
                        try:
                            self.collector.check_runaway_watchdog()
                        except Exception as wdog_err:
                            print(f"[Agent Watchdog Error] {wdog_err}", file=sys.stderr)
                        try:
                            openswoole_manager.enforce_runtime_policies(self.collector, self.db_path)
                        except Exception as osw_err:
                            print(f"[Agent OpenSwoole Enforcement Error] {osw_err}", file=sys.stderr)
                        try:
                            platform_manager.enforce_platform_tick(self.collector, self.db_path)
                        except Exception as plat_err:
                            print(f"[Agent Platform Containment Error] {plat_err}", file=sys.stderr)
                        last_policy_enforcement = now_enf

                    if time.time() - last_log_scan > tuning.get('agent_log_scan_interval_sec', self.db_path):
                        try:
                            platform_manager.scan_app_logs_and_inodes(self.collector, self.db_path)
                        except Exception as log_err:
                            print(f"[Agent Log Watchdog Error] {log_err}", file=sys.stderr)
                        last_log_scan = time.time()

                # 3. Prune database once per hour if auto_prune_hourly is enabled
                if self.collector.settings.get('auto_prune_hourly', True) and (time.time() - last_prune > tuning.get('agent_prune_interval_sec', self.db_path)):
                    try:
                        self.collector.prune_retention()
                    except Exception as prune_err:
                        _log('Agent Prune Error', prune_err)
                    last_prune = time.time()

                # 4. Check hardware capacity changes & Chrome permission drift every 5 minutes
                if time.time() - last_drift_check > tuning.get('agent_drift_check_interval_sec', self.db_path):
                    try:
                        rec = self.golden_shield.reconcile_hardware_changes()
                        if rec and rec.get('reconciled'):
                            print(f"[Agent Hardware Reconciled] {rec['description']}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent Hardware Check Error] {e}", file=sys.stderr)
                    try:
                        chr_heal = platform_manager.reconcile_chrome_permissions(self.collector, self.db_path)
                        if chr_heal and chr_heal.get('repaired'):
                            print(f"[Agent Chrome Self-Heal] {json.dumps(chr_heal)}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent Chrome Check Error] {e}", file=sys.stderr)
                    try:
                        warp_heal = platform_manager.reconcile_warp_permissions(self.collector, self.db_path)
                        if warp_heal and warp_heal.get('repaired'):
                            print(f"[Agent WARP Self-Heal] {json.dumps(warp_heal)}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent WARP Check Error] {e}", file=sys.stderr)
                    try:
                        qmt = platform_manager.reconcile_queue_worker_max_time(db_path=self.db_path)
                        if qmt.get('updated') or qmt.get('baselines'):
                            print(f"[Agent Queue Max-Time] {json.dumps(qmt)}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent Queue Max-Time Error] {e}", file=sys.stderr)
                    try:
                        clock = platform_manager.reconcile_scheduler_clock(db_path=self.db_path)
                        if any(clock.get(k) for k in ('switched', 'failed')):
                            print(f"[Agent Scheduler Clock] {json.dumps(clock)}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent Scheduler Clock Error] {e}", file=sys.stderr)
                    try:
                        import extra_features
                        relay = extra_features.reconcile_ws_relays(self.collector, self.db_path, 'system')
                        if relay.get('changed') or relay.get('error'):
                            print(f"[Agent WS Relay] {json.dumps({k: relay.get(k) for k in ('changed', 'domains', 'error', 'errors')})}", file=sys.stderr)
                        if extra_features.discover_tls_binaries(self.db_path):
                            extra_features.sync_tls_permissions(self.collector, self.db_path)
                    except Exception as e:
                        print(f"[Agent WS Relay / TLS Error] {e}", file=sys.stderr)
                    try:
                        sent = self.handler.refresh_feature_notices()
                        if sent:
                            print(f"[Agent Feature Notices] sent {sent}", file=sys.stderr)
                    except Exception as e:
                        print(f"[Agent Feature Notices Error] {e}", file=sys.stderr)
                    last_drift_check = time.time()

                # 5. Check background scheduled reports & Redis self-healing every 60s
                if time.time() - last_redis_check >= tuning.get('agent_redis_check_interval_sec', self.db_path):
                    try:
                        redis_heal = platform_manager.reconcile_redis_health(self.db_path, restart_service=not self.handler.maintenance_mode)
                        if redis_heal and (redis_heal.get('repaired_acl') or redis_heal.get('repaired_conf') or redis_heal.get('restarted_service')):
                            print(f"[Agent Redis Self-Heal] {json.dumps(redis_heal)}", file=sys.stderr)
                    except Exception as red_err:
                        print(f"[Agent Redis Self-Heal Error] {red_err}", file=sys.stderr)
                    last_redis_check = time.time()

                if time.time() - last_report_check > tuning.get('agent_report_check_interval_sec', self.db_path):
                    self.check_scheduled_reports()
                    try:
                        self.check_admission_pressure()
                    except Exception as alert_err:
                        _log('Agent Capacity Alert Error', alert_err)
                    last_report_check = time.time()

            except Exception as e:
                print(f"[Agent Collector Error] {e}", file=sys.stderr)

            # Configurable dynamic sampling interval
            try:
                interval = int(self.collector.settings.get('telemetry_interval', 5))
            except (TypeError, ValueError):
                interval = 5
            time.sleep(max(3, min(60, interval)))

    def governance_loop(self):
        while self.running:
            try:
                if not self.handler.maintenance_mode:
                    self.handler.governance_tick()
            except Exception as error:
                print('[Runtime Governance Error] ' + str(error), file=sys.stderr)
            try:
                if not self.handler.maintenance_mode:
                    self.handler.openswoole_background_tick()
            except Exception as error:
                print('[OpenSwoole Background Error] ' + str(error), file=sys.stderr)
            try:
                if not self.handler.maintenance_mode:
                    report = openssl_runtime.reconcile(
                        tuning.get('openssl_runtime_mode', self.db_path),
                        target_versions=tuning.get('openssl_php_versions', self.db_path),
                        db_path=self.db_path,
                    )
                    if report.get('changed'):
                        print('[OpenSSL Runtime] ' + json.dumps({k: report.get(k) for k in ('mode', 'build', 'changed', 'apacheRestartNeeded')}), file=sys.stderr, flush=True)
            except Exception as error:
                _log('OpenSSL Runtime Error', error)
            for _ in range(int(tuning.get('agent_governance_interval_sec', self.db_path))):
                if not self.running: return
                time.sleep(1)

    def check_admission_pressure(self):
        """Raise a dashboard warning when many PHP starts were rejected (busy pages)."""
        path = ADMISSION_REJECT_LOG
        if not path.exists():
            return
        now = time.time()
        recent = []
        try:
            for line in path.read_text(encoding='utf-8', errors='replace').splitlines()[-20000:]:
                try:
                    row = json.loads(line)
                    if now - float(row.get('at', 0)) <= 3600:
                        recent.append(row)
                except (ValueError, TypeError, AttributeError):
                    continue
            # Self-maintaining log: keep only the last hour.
            tmp = path.with_name(path.name + '.tmp')
            tmp.write_text(''.join(json.dumps(r) + '\n' for r in recent), encoding='utf-8')
            os.chmod(tmp, 0o600)
            os.replace(tmp, path)
        except OSError as error:
            _log('Agent Capacity Log Error', error)
            return
        threshold = tuning.get('admission_alert_per_hour', self.db_path)
        cooldown = tuning.get('admission_alert_cooldown_sec', self.db_path)
        if len(recent) >= threshold and now - self.last_admission_alert >= cooldown:
            self.last_admission_alert = now
            units = {}
            for row in recent:
                units[row.get('unit', '?')] = units.get(row.get('unit', '?'), 0) + 1
            top = sorted(units.items(), key=lambda kv: -kv[1])[:5]
            message = f"{len(recent)} PHP starts were refused in the last hour (visitors saw the busy page). Top: " + ', '.join(f"{u.replace('wpiso-fpm-', '').replace('.service', '')} x{n}" for u, n in top)
            try:
                self.collector.record_event('system', 0, 'php_capacity_pressure', 'warning', message, {'rejections': len(recent), 'top': top})
            except Exception as error:
                _log('Agent Capacity Event Error', error)
            print('[Agent Capacity Alert] ' + message, file=sys.stderr, flush=True)

    def _start_thread(self, name, target):
        thread = threading.Thread(target=self._guarded(name, target), name=name, daemon=True)
        thread.start()
        self.threads[name] = (thread, target)

    def _guarded(self, name, target):
        def run():
            try:
                target()
            except Exception as error:
                _log(f'Agent Thread {name} Crashed', error)
        return run

    def thread_watchdog(self):
        """Self-repair: restart any background loop that died."""
        while self.running:
            for _ in range(int(tuning.get('agent_thread_watchdog_sec', self.db_path))):
                if not self.running:
                    return
                time.sleep(1)
            for name, (thread, target) in list(self.threads.items()):
                if self.running and not thread.is_alive():
                    print(f'[Agent Self-Repair] restarting background thread {name}', file=sys.stderr, flush=True)
                    try:
                        self._start_thread(name, target)
                    except Exception as error:
                        _log('Agent Self-Repair Error', error)

    def run_ipc_server(self):
        """UNIX domain socket server loop with strict permissions and peer credentials."""
        sock_dir = os.path.dirname(self.socket_path)
        os.makedirs(sock_dir, exist_ok=True)
        if os.path.exists(self.socket_path):
            os.unlink(self.socket_path)

        self.generate_broker_token()

        self.server_sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.server_sock.bind(self.socket_path)
        self.server_sock.listen(self.max_clients)

        # Set restrictive permissions: 0660 root:webuzo
        try:
            gid = grp.getgrnam('webuzo').gr_gid
            os.chown(self.socket_path, 0, gid)
            os.chmod(self.socket_path, 0o660)
        except Exception:
            os.chmod(self.socket_path, 0o600)

        print(f"UNISELV Agent listening securely on {self.socket_path}")

        failures = 0
        while self.running:
            try:
                conn, _ = self.server_sock.accept()
                failures = 0
                if not self.client_semaphore.acquire(blocking=False):
                    conn.sendall(json.dumps({'error': 'Server busy: Max concurrent connections reached'}).encode('utf-8') + b"\n")
                    conn.close()
                    continue

                t = threading.Thread(target=self._client_worker, args=(conn,), daemon=True)
                t.start()
            except Exception as error:
                if not self.running:
                    break
                failures += 1
                _log('Agent IPC Accept Error', error)
                time.sleep(min(5, 0.2 * failures))
                if failures >= 5 or self.server_sock.fileno() < 0 or not os.path.exists(self.socket_path):
                    # Self-repair: recreate the panel socket.
                    try:
                        self.server_sock.close()
                    except Exception:
                        pass
                    try:
                        if os.path.exists(self.socket_path):
                            os.unlink(self.socket_path)
                        self.server_sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
                        self.server_sock.bind(self.socket_path)
                        self.server_sock.listen(self.max_clients)
                        try:
                            os.chown(self.socket_path, 0, grp.getgrnam('webuzo').gr_gid)
                            os.chmod(self.socket_path, 0o660)
                        except Exception:
                            os.chmod(self.socket_path, 0o600)
                        print('[Agent Self-Repair] panel socket recreated', file=sys.stderr, flush=True)
                        failures = 0
                    except Exception as rebuild_error:
                        _log('Agent IPC Rebuild Error', rebuild_error)

    def _client_worker(self, conn: socket.socket):
        try:
            self.client_thread(conn)
        finally:
            self.client_semaphore.release()

    def client_thread(self, conn: socket.socket):
        try:
            conn.settimeout(float(tuning.get('agent_ipc_client_timeout_sec', self.db_path)))

            # 1. Peer credential verification via SO_PEERCRED
            creds = conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12)
            peer_pid, peer_uid, peer_gid = struct.unpack('3i', creds)

            # Only root (UID 0) or webuzo broker (UID 999) permitted
            webuzo_uid = 999
            try:
                webuzo_uid = pwd.getpwnam('webuzo').pw_uid
            except Exception:
                pass

            if peer_uid != 0 and peer_uid != webuzo_uid:
                err_resp = json.dumps({'error': 'Security Refusal: Unauthorized socket peer credentials'}).encode('utf-8') + b"\n"
                conn.sendall(err_resp)
                conn.close()
                return

            # 2. Read bounded request payload (max 64 KiB)
            max_payload = int(tuning.get('agent_ipc_max_payload_kib', self.db_path)) * 1024
            data = b""
            while len(data) < max_payload:
                chunk = conn.recv(4096)
                if not chunk:
                    break
                data += chunk
                if b"\n" in chunk:
                    break

            if len(data) >= max_payload:
                err_resp = json.dumps({'error': f'Payload too large: Max {max_payload // 1024} KiB allowed'}).encode('utf-8') + b"\n"
                conn.sendall(err_resp)
                return

            if data:
                raw_req = data.strip().decode('utf-8', errors='replace')
                req = json.loads(raw_req)

                # 3. Verify broker token
                req_token = req.get('broker_token') or req.get('auth', {}).get('broker_token', '')
                if peer_uid == webuzo_uid or req_token:
                    if not self.broker_token or not secrets.compare_digest(str(req_token), self.broker_token):
                        err_resp = json.dumps({'error': 'Security Refusal: Invalid or missing broker authentication token'}).encode('utf-8') + b"\n"
                        conn.sendall(err_resp)
                        return


                response = self.handler.handle_request(req)
                resp_bytes = json.dumps(response).encode('utf-8') + b"\n"
                conn.sendall(resp_bytes)
        except Exception as e:
            try:
                err_resp = json.dumps({'error': str(e)}).encode('utf-8') + b"\n"
                conn.sendall(err_resp)
            except Exception:
                pass
        finally:
            try:
                conn.close()
            except Exception:
                pass

    def start(self):
        def sig_handler(signum, frame):
            print("Shutting down UNISELV Resource Manager Agent...")
            self.running = False
            if self.server_sock:
                try:
                    self.server_sock.close()
                except Exception:
                    pass
            if os.path.exists(self.socket_path):
                try:
                    os.unlink(self.socket_path)
                except Exception:
                    pass
            if os.path.exists(TOKEN_PATH):
                try:
                    os.unlink(TOKEN_PATH)
                except Exception:
                    pass
            sys.exit(0)

        signal.signal(signal.SIGTERM, sig_handler)
        signal.signal(signal.SIGINT, sig_handler)

        try:
            os.makedirs('/dev/shm/uniselv_fpm', mode=0o1777, exist_ok=True)
            os.chmod('/dev/shm/uniselv_fpm', 0o1777)
        except Exception:
            pass

        self._start_thread('collector', self.collector_loop)
        self._start_thread('governance', self.governance_loop)
        threading.Thread(target=self._guarded('watchdog', self.thread_watchdog), name='watchdog', daemon=True).start()
        self.run_ipc_server()

if __name__ == '__main__':
    daemon = AgentDaemon()
    daemon.start()
