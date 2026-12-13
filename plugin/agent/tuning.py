"""Central, validated, runtime-adjustable tuning for the UNISELV agent.

Every operational number that used to be hard coded lives in TUNING with its
default, type, allowed range and an explanation. Values are stored in the
plugin's existing ``settings`` table (key prefix ``tune_``) and edited from the
admin "Advanced Tuning" card or the ``save_feature_settings`` IPC action.

Design rules
------------
* Reading never raises: a missing DB, a malformed value or an out-of-range
  value silently falls back to the documented default (self-repair).
* Keys marked ``isolation`` are runtime knobs of the PHP isolation layer; they
  are mirrored to /etc/webuzo-isolation/tuning.json, which that layer reads on
  every admission without restarting any customer pool.
* Keys marked ``restart`` take effect after the agent restarts (the agent
  restarts itself through systemd when such a key changes).
"""
import json
import os
import pathlib
import sqlite3
import threading
import time

DB_PATH = '/var/lib/uniselv-resource-manager/resman.sqlite'
ISOLATION_TUNING = pathlib.Path('/etc/webuzo-isolation/tuning.json')
PREFIX = 'tune_'
CACHE_SECONDS = 30

# key: (default, kind, min, max, group, description, flags)
TUNING = {
    # ---- agent cadence -------------------------------------------------------
    'agent_enforcement_interval_sec': (15, int, 5, 300, 'Agent cadence',
        'Seconds between runaway-process watchdog and OpenSwoole/platform policy enforcement passes.', ()),
    'agent_log_scan_interval_sec': (600, int, 60, 86400, 'Agent cadence',
        'Seconds between application log size / inode scans.', ()),
    'agent_prune_interval_sec': (3600, int, 300, 86400, 'Agent cadence',
        'Seconds between telemetry database retention prunes.', ()),
    'agent_drift_check_interval_sec': (300, int, 60, 86400, 'Agent cadence',
        'Seconds between hardware capacity, Chrome and WARP permission drift checks.', ()),
    'agent_redis_check_interval_sec': (60, int, 15, 3600, 'Agent cadence',
        'Seconds between Redis ACL/config self-healing checks.', ()),
    'agent_report_check_interval_sec': (60, int, 15, 3600, 'Agent cadence',
        'Seconds between scheduled report checks.', ()),
    'agent_governance_interval_sec': (60, int, 30, 3600, 'Agent cadence',
        'Seconds between PHP runtime governance scans (new PHP versions, launcher and service checks).', ()),
    'agent_thread_watchdog_sec': (30, int, 10, 600, 'Self repair',
        'Seconds between checks that restart a crashed background thread of the agent.', ()),
    # ---- IPC -----------------------------------------------------------------
    'agent_ipc_max_clients': (24, int, 4, 256, 'Panel connection',
        'Maximum simultaneous panel requests served by the agent.', ('restart',)),
    'agent_ipc_client_timeout_sec': (10, int, 2, 120, 'Panel connection',
        'Seconds a panel request may take to send its data before it is dropped.', ()),
    'agent_ipc_max_payload_kib': (512, int, 64, 8192, 'Panel connection',
        'Largest panel request accepted, in KiB.', ()),
    # ---- governance ----------------------------------------------------------
    'governance_settle_timeout_sec': (150, int, 30, 900, 'PHP runtime governance',
        'Seconds to wait for a PHP runtime that is already starting/reloading before judging it. Prevents double restarts.', ()),
    # ---- pressure alert ------------------------------------------------------
    'admission_alert_per_hour': (30, int, 1, 100000, 'PHP capacity alerts',
        'Rejected PHP starts ("busy" pages) per hour that raise a dashboard warning.', ()),
    'admission_alert_cooldown_sec': (3600, int, 300, 86400, 'PHP capacity alerts',
        'Minimum seconds between two capacity warnings.', ()),
    # ---- OpenSSL ---------------------------------------------------------------
    'openssl_runtime_mode': ('php', str, None, None, 'OpenSSL',
        'Newer OpenSSL from /usr/local/uniselv-openssl: "php" = selected PHP 8.x pools, "php+apache" = also Apache TLS (applied on next Apache restart), "off" = Webuzo bundled OpenSSL. Used only after a live verification passes.', ('choices', ('off', 'php', 'php+apache'))),
    'openssl_php_versions': ('php85', str, None, None, 'OpenSSL',
        'Comma-separated PHP versions (e.g. "php85" or "php84,php85") or "all" to apply the newer OpenSSL preload to. Keeping older WordPress pools (e.g. php84) on Webuzo OpenSSL avoids cURL 56 EOF errors with curl-7.', ()),
    # ---- isolation runtime knobs (mirrored to tuning.json) -------------------
    'iso_admission_wait_sec': (10, int, 1, 30, 'PHP capacity (live, no restart)',
        'Seconds a cold site request waits for capacity before the busy page is shown.', ('isolation', 'admissionWaitSeconds')),
    'iso_worker_charge_mode': ('measured', str, None, None, 'PHP capacity (live, no restart)',
        '"measured" reserves each site\'s learned peak worker memory; "static" reserves the host worst case for every worker.', ('isolation', 'workerChargeMode', ('measured', 'static'))),
    'iso_worker_charge_headroom': (1.6, float, 1.0, 4.0, 'PHP capacity (live, no restart)',
        'Safety factor applied to a site\'s learned peak worker memory (covers heavier pages such as wp-admin).', ('isolation', 'workerChargeHeadroom')),
    'iso_worker_charge_floor_mib': (48, int, 8, 4096, 'PHP capacity (live, no restart)',
        'Smallest memory reservation per PHP worker, in MiB.', ('isolation', 'workerChargeFloorMiB')),
    'iso_worker_charge_min_samples': (20, int, 1, 100000, 'PHP capacity (live, no restart)',
        'Samples a site needs before its learned value replaces the host worst case.', ('isolation', 'workerChargeMinSamples')),
    'iso_worker_footprint_half_life_hours': (72, float, 1, 2160, 'PHP capacity (live, no restart)',
        'Hours after which a learned memory peak counts half. Keeps rare heavy admin work reserved for days.', ('isolation', 'workerFootprintHalfLifeHours')),
    'iso_footprint_sample_sec': (15, int, 5, 3600, 'PHP capacity (live, no restart)',
        'Seconds between worker memory samples of a running site.', ('isolation', 'footprintSampleSeconds')),
    'iso_opcache_charge_mib': (64, int, 0, 512, 'PHP capacity (live, no restart)',
        'MiB of OPcache reserved per running site (the configured segment is touched lazily).', ('isolation', 'opcacheChargeMiB')),
    'iso_master_base_mib': (48, int, 8, 1024, 'PHP capacity (live, no restart)',
        'MiB reserved for each running PHP-FPM master besides OPcache.', ('isolation', 'masterBaseMiB')),
    'iso_share_mode': ('plan', str, None, None, 'PHP capacity (live, no restart)',
        '"plan": when several sites are busy at once, shared PHP workers are split in proportion to each account\'s plan (a bigger plan gets a bigger share; every busy site always keeps at least one worker). "equal": every busy site gets the same share. Quiet sites always lend their share to busy ones.', ('isolation', 'shareMode', ('plan', 'equal'))),
    'iso_regrant_hold_sec': (30, int, 0, 600, 'PHP capacity (live, no restart)',
        'Seconds a site keeps workers it just grew into before a busy neighbour that is already running may take them back. A site that is waiting cold is never kept waiting by this. Prevents grow/shrink thrash.', ('isolation', 'regrantHoldSeconds')),
    'iso_regrant_drain_sec': (5, int, 1, 60, 'PHP capacity (live, no restart)',
        'Older sites without the live relay only: seconds the gateway stops dispatching while it waits for running requests before restarting PHP with a new worker count.', ('isolation', 'regrantDrainSeconds')),
    'iso_queue_wait_sec': (90, int, 5, 3600, 'PHP capacity (live, no restart)',
        'Seconds a request may wait in a site\'s queue for a free PHP worker before the busy page is shown. Waiting does not shorten the request\'s own time limit.', ('isolation', 'queueWaitSeconds')),
    'iso_stream_reserve_workers': (1, int, 0, 4, 'PHP capacity (live, no restart)',
        'Extra workers a site keeps while it has open streaming responses (Server-Sent Events, AI chat streams), so ordinary pages are not stuck behind long streams.', ('isolation', 'streamReserveWorkers')),
    # ---- shared services -----------------------------------------------------
    'warp_max_conns_per_account': (64, int, 0, 4096, 'Shared services',
        'Simultaneous connections one account may hold open through the shared Cloudflare WARP proxy (0 = no cap). Keeps one account from crowding out everyone else on the shared tunnel.', ()),
}

# Plain-language names for the admin screen; keys stay the stable storage ids.
LABELS = {
    'agent_enforcement_interval_sec': 'How often to check for runaway processes (seconds)',
    'agent_log_scan_interval_sec': 'How often to scan app log sizes (seconds)',
    'agent_prune_interval_sec': 'How often to clean old usage data (seconds)',
    'agent_drift_check_interval_sec': 'How often to re-check hardware and permissions (seconds)',
    'agent_redis_check_interval_sec': 'How often to self-repair Redis access (seconds)',
    'agent_report_check_interval_sec': 'How often to check scheduled reports (seconds)',
    'agent_governance_interval_sec': 'How often to check PHP versions (seconds)',
    'agent_thread_watchdog_sec': 'How often to restart a stopped background task (seconds)',
    'agent_ipc_max_clients': 'Panel requests handled at the same time',
    'agent_ipc_client_timeout_sec': 'Panel request time limit (seconds)',
    'agent_ipc_max_payload_kib': 'Largest panel request (KiB)',
    'governance_settle_timeout_sec': 'Wait for a starting PHP version before judging it (seconds)',
    'admission_alert_per_hour': 'Warn me after this many busy pages per hour',
    'admission_alert_cooldown_sec': 'Minimum time between two capacity warnings (seconds)',
    'openssl_runtime_mode': 'Use the newer OpenSSL for',
    'openssl_php_versions': 'PHP versions using newer OpenSSL (e.g. php85, or all)',
    'iso_admission_wait_sec': 'How long a visitor waits for free capacity (seconds)',
    'iso_worker_charge_mode': 'How to reserve memory for each PHP worker',
    'iso_worker_charge_headroom': 'Extra memory safety margin for heavy pages (e.g. wp-admin)',
    'iso_worker_charge_floor_mib': 'Smallest memory reserved per PHP worker (MiB)',
    'iso_worker_charge_min_samples': 'Measurements needed before learning a site',
    'iso_worker_footprint_half_life_hours': 'How long a heavy-page memory peak is remembered (hours)',
    'iso_footprint_sample_sec': 'How often to measure worker memory (seconds)',
    'iso_opcache_charge_mib': 'OPcache memory reserved per running site (MiB)',
    'iso_master_base_mib': 'Base memory reserved per running site (MiB)',
    'iso_share_mode': 'How busy sites share PHP workers',
    'iso_regrant_hold_sec': 'Keep newly grown workers at least this long (seconds)',
    'iso_regrant_drain_sec': 'Older sites: pause while restarting PHP (seconds)',
    'iso_queue_wait_sec': 'How long a request may wait for a free worker (seconds)',
    'iso_stream_reserve_workers': 'Extra workers while a site streams responses',
    'warp_max_conns_per_account': 'WARP proxy connections per account (0 = no cap)',
}
# Shown in Simple view; everything else is expert-only (Full view).
BASIC_KEYS = {'openssl_runtime_mode', 'openssl_php_versions', 'iso_admission_wait_sec', 'iso_worker_charge_headroom', 'admission_alert_per_hour',
              'iso_share_mode', 'iso_queue_wait_sec'}

_cache = {'at': 0.0, 'values': {}}
_lock = threading.Lock()


def _flags(key):
    return TUNING[key][6]


def _coerce(key, raw):
    default, kind, low, high, _, _, flags = TUNING[key]
    try:
        if kind is int:
            value = int(float(raw))
        elif kind is float:
            value = float(raw)
        else:
            value = str(raw).strip()
    except (TypeError, ValueError):
        return default
    if kind in (int, float):
        if low is not None and value < low:
            return default
        if high is not None and value > high:
            return default
    else:
        choices = next((f for f in flags if isinstance(f, tuple)), None)
        if choices and value not in choices:
            return default
    return value


def _read_db(db_path=DB_PATH):
    values = {}
    try:
        conn = sqlite3.connect(db_path, timeout=5)
        try:
            rows = conn.execute("SELECT key, value FROM settings WHERE key LIKE ?", (PREFIX + '%',)).fetchall()
        finally:
            conn.close()
        for key, value in rows:
            name = key[len(PREFIX):]
            if name in TUNING:
                values[name] = _coerce(name, value)
    except Exception:
        pass  # Unreadable DB: defaults apply.
    return values


def snapshot(db_path=DB_PATH, force=False):
    """All tuning values (stored or default). Never raises."""
    with _lock:
        if force or time.time() - _cache['at'] > CACHE_SECONDS:
            stored = _read_db(db_path)
            _cache['values'] = {k: stored.get(k, spec[0]) for k, spec in TUNING.items()}
            _cache['at'] = time.time()
        return dict(_cache['values'])


def get(key, db_path=DB_PATH):
    try:
        return snapshot(db_path).get(key, TUNING[key][0])
    except Exception:
        return TUNING[key][0] if key in TUNING else None


def describe(db_path=DB_PATH):
    """Metadata for the admin UI."""
    values = snapshot(db_path, force=True)
    rows = []
    for key, (default, kind, low, high, group, text, flags) in TUNING.items():
        choices = next((f for f in flags if isinstance(f, tuple)), None)
        rows.append({'key': key, 'value': values[key], 'default': default,
                     'type': kind.__name__, 'min': low, 'max': high, 'group': group,
                     'description': text, 'choices': list(choices) if choices else None,
                     'restart': 'restart' in flags, 'live': 'isolation' in flags,
                     'label': LABELS.get(key, key), 'level': 'basic' if key in BASIC_KEYS else 'expert'})
    return rows


def validate(params):
    """Return {key: string value} for submitted tuning keys that pass validation."""
    out = {}
    for key in TUNING:
        if key not in params:
            continue
        raw = params[key]
        value = _coerce(key, raw)
        # Reject (do not silently default) an explicit invalid submission.
        try:
            kind = TUNING[key][1]
            if kind in (int, float) and kind(float(raw)) != value:
                continue
            if kind is str and str(raw).strip() != value:
                continue
        except (TypeError, ValueError):
            continue
        out[PREFIX + key] = str(value)
    return out


def write_isolation_tuning(values=None, path=None):
    """Mirror isolation knobs to tuning.json atomically. Returns written dict."""
    path = pathlib.Path(path) if path else ISOLATION_TUNING  # resolved at call time
    values = values or snapshot(force=True)
    data = {}
    for key, spec in TUNING.items():
        flags = spec[6]
        if 'isolation' in flags:
            data[flags[1]] = values.get(key, spec[0])
    if not path.parent.is_dir():
        return data  # Isolation layer not installed on this host.
    temp = path.with_name(path.name + '.tmp.' + str(os.getpid()))
    temp.write_text(json.dumps(data, indent=2, sort_keys=True), encoding='utf-8')
    os.chmod(temp, 0o600)
    os.replace(temp, path)
    return data


def changed_restart_keys(before, after):
    return [k for k in TUNING if 'restart' in _flags(k) and before.get(k) != after.get(k)]


def default_php(apps_root='/usr/local/apps'):
    """Webuzo's default PHP branch, else the newest installed one. Never raises.

    Replaces hard-coded 'php84' fallbacks so new PHP releases are picked up
    without code changes.
    """
    import re as _re
    try:
        text = pathlib.Path('/usr/local/webuzo/universal.php').read_text(errors='replace')
        match = _re.search(r"WU_DEFAULT_PHP'\]\s*=\s*'(php\d{2,3})'", text)
        if match and os.path.isfile(os.path.join(apps_root, match.group(1), 'bin', 'php')):
            return match.group(1)
    except Exception:
        pass
    try:
        found = [p.parent.parent.name for p in pathlib.Path(apps_root).glob('php*/bin/php')
                 if _re.fullmatch(r'php\d{2,3}', p.parent.parent.name)]
        if found:
            return sorted(found, key=lambda b: int(b[3:]))[-1]
    except Exception:
        pass
    return 'php84'
