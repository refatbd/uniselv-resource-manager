"""Tenant-scoped Laravel operations, health and restore rehearsals."""
import base64
import hashlib
import http.client
import ipaddress
import json
import os
import pathlib
import re
import secrets
import selectors
import socket
import sqlite3
import ssl
import subprocess
import threading
import time
from contextlib import closing

import extra_features
import platform_manager as pm

LOCK = threading.RLock()
PROBE_SLOTS = threading.BoundedSemaphore(2)
SERVICE_TYPES = {'queue', 'scheduler', 'horizon', 'reverb', 'voice_relay'}
COMMANDS = {'queue': 'queue:work', 'scheduler': 'schedule:work', 'horizon': 'horizon',
            'reverb': 'reverb:start', 'voice_relay': 'claude:voice-relay-serve'}
ALERTS = {'queue', 'scheduler', 'relay', 'drift'}
MAX_PROFILES = 8
HERE = pathlib.Path(__file__).resolve().parent
PROFILE_DEFAULTS = {
    'queue_connection': '', 'queue': 'default', 'queue_age': 180, 'heartbeat_age': 180,
    'check_interval': 60, 'cooldown': 3600, 'monitor': False, 'alerts': [],
    'worker_cache_store': '', 'worker_heartbeat_key': '',
    'scheduler_cache_store': '', 'scheduler_heartbeat_key': '',
    'relay_id': 0, 'backup_dir': 'storage/app/backups/db', 'required_tables': ['migrations', 'users'],
    'backup_engine': 'sqlite', 'backup_schema': 'restore_check',
}


def connect(db_path):
    db = sqlite3.connect(db_path, timeout=8)
    db.row_factory = sqlite3.Row
    return db


def require_name(value, pattern, message):
    if not isinstance(value, str) or not re.fullmatch(pattern, value):
        raise ValueError(message)
    return value


def integer(value, low, high, field):
    try:
        value = int(value)
    except (TypeError, ValueError):
        raise ValueError(f'{field} must be an integer') from None
    if not low <= value <= high:
        raise ValueError(f'{field} must be between {low} and {high}')
    return value


def domain_for(username, domain):
    if not isinstance(domain, str):
        raise ValueError('Select an owned domain')
    domain = domain.strip().lower()
    require_name(domain, r'(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}', 'Select an owned domain')
    if not pm._owns_webuzo_domain(username, domain):
        raise ValueError('Domain does not belong to this account')
    return domain


def project_for(username, value):
    require_name(value, r'[A-Za-z0-9_/. -]{1,240}', 'Invalid Laravel project path')
    path = pm._safe_home_subpath(username, value)
    if not path or not all((path / f).is_file() for f in ('artisan', 'bootstrap/app.php', 'vendor/autoload.php')):
        raise ValueError('Select an installed Laravel project in this account')
    # systemd unit paths in profiles are intentionally limited to literal path characters.
    require_name(str(path), r'[A-Za-z0-9_/.-]{1,280}', 'Managed project paths cannot contain spaces or special characters')
    return str(path)


def profile_config(username, params):
    params = {**PROFILE_DEFAULTS, 'required_tables': ','.join(PROFILE_DEFAULTS['required_tables']), **params}
    config = {'app_path': project_for(username, params.get('app_path')),
              'php_branch': require_name(params.get('php_branch'), r'php\d{2,3}', 'Select a PHP version')}
    if config['php_branch'] not in pm._discover_available_php_branches():
        raise ValueError('Selected PHP version is unavailable')
    config['monitor'] = params['monitor'] in (True, 1, '1')
    config['queue_connection'] = require_name(params['queue_connection'], r'(?:[A-Za-z0-9][A-Za-z0-9_-]{0,63})?', 'Invalid queue connection')
    config['queue'] = require_name(params['queue'], r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}', 'Invalid queue name')
    config['queue_age'] = integer(params['queue_age'], 30, 86400, 'Queue age threshold (seconds)')
    config['heartbeat_age'] = integer(params['heartbeat_age'], 60, 86400, 'Heartbeat threshold (seconds)')
    config['check_interval'] = integer(params['check_interval'], 30, 3600, 'Health check interval (seconds)')
    for kind in ('worker', 'scheduler'):
        config[f'{kind}_cache_store'] = require_name(params[f'{kind}_cache_store'], r'[A-Za-z0-9_-]{0,64}', f'Invalid {kind} cache store')
        config[f'{kind}_heartbeat_key'] = require_name(params[f'{kind}_heartbeat_key'], r'[A-Za-z0-9_.:-]{0,150}', f'Invalid {kind} heartbeat key')
    config['cooldown'] = integer(params['cooldown'], 300, 86400, 'Alert repeat interval (seconds)')
    raw = params['alerts']
    if isinstance(raw, str) and len(raw) <= 80:
        raw = json.loads(raw)
    if not isinstance(raw, list) or any(not isinstance(item, str) or item not in ALERTS for item in raw):
        raise ValueError('Invalid alert selection')
    config['alerts'] = sorted(set(raw))
    config['relay_id'] = integer(params['relay_id'], 0, 2147483647, 'WebSocket relay ID')
    backup_dir = require_name(params['backup_dir'], r'[A-Za-z0-9_./-]{1,180}', 'Invalid backup directory')
    if pathlib.PurePosixPath(backup_dir).is_absolute() or '..' in pathlib.PurePosixPath(backup_dir).parts:
        raise ValueError('Backup directory must be relative to the application')
    config['backup_dir'] = backup_dir
    config['backup_engine'] = require_name(params['backup_engine'], r'sqlite|mariadb', 'Select a supported backup engine')
    config['backup_schema'] = require_name(params['backup_schema'], r'[A-Za-z_][A-Za-z0-9_]{0,63}', 'Invalid SQL database name')
    if config['backup_schema'].lower() in ('mysql', 'sys', 'performance_schema', 'information_schema'):
        raise ValueError('Select a non-system SQL database name')
    raw_tables = params['required_tables']
    if not isinstance(raw_tables, str):
        raise ValueError('Enter required SQLite table names')
    tables = raw_tables.split(',')
    if not 1 <= len(tables) <= 16:
        raise ValueError('Enter 1 to 16 required SQLite table names')
    config['required_tables'] = [require_name(table.strip(), r'[A-Za-z_][A-Za-z0-9_]{0,63}', 'Invalid required table name')
                                 for table in tables]
    return config


def profile_row(db_path, username, domain):
    with closing(connect(db_path)) as db:
        row = db.execute('SELECT * FROM laravel_site_profiles WHERE username=? AND domain=?', (username, domain)).fetchone()
    if row is None:
        raise ValueError('Save the site profile first')
    return dict(row)


def panel_profile(row):
    return {'domain': row['domain'], 'config': {**PROFILE_DEFAULTS, **json.loads(row['config_json'])},
            'report': json.loads(row['report_json']), 'restore': json.loads(row['restore_json']),
            'sampled_at': row['sampled_at']}


def owned_relay(db_path, username, domain, relay_id):
    return next((r for r in extra_features._relay_rows(db_path, username)
                 if r['domain'] == domain and int(r['id']) == relay_id and r.get('enabled', 1)), None)


def tenant_probe(username, directory, args, timeout=12, *, restore=False, sql=False):
    if not PROBE_SLOTS.acquire(blocking=False):
        return {'ok': False, 'error': 'Diagnostics are busy. Try again shortly'}
    try:
        return run_tenant_probe(username, directory, args, timeout, restore=restore, sql=sql)
    finally:
        PROBE_SLOTS.release()


def run_tenant_probe(username, directory, args, timeout, *, restore=False, sql=False):
    uid, _, _ = pm._resolve_user_ids(username)
    if uid < 1 or os.name == 'nt':
        return {'ok': False, 'error': 'A Linux hosting account is required'}
    unit_name = f'uniselv-profile-probe-{secrets.token_hex(8)}'
    command = ['systemd-run', '--quiet', '--wait', '--pipe', '--collect', '--unit', unit_name,
               '--uid', username, '--slice', f'golden-{uid}.slice',
               '--property', f'WorkingDirectory={directory}', '--property', f'RuntimeMaxSec={timeout}',
               '--property', 'MemoryMax=384M' if sql else 'MemoryMax=192M',
               '--property', 'TasksMax=64' if sql else 'TasksMax=16',
               '--property', 'CPUQuota=40%', '--property', 'PrivateTmp=yes',
               '--property', 'NoNewPrivileges=yes']
    if restore:
        command.extend(['--property', 'PrivateNetwork=yes', '--property', 'ProtectHome=read-only',
                        '--property', 'ProtectSystem=strict', '--property', 'LimitFSIZE=268435456'])
    command.extend(['--', *args])
    try:
        with subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as process:
            deadline = time.monotonic() + timeout + 3
            output = bytearray()
            with selectors.DefaultSelector() as selector:
                selector.register(process.stdout, selectors.EVENT_READ)
                while time.monotonic() < deadline and len(output) <= 16384:
                    if not selector.select(max(0, deadline - time.monotonic())):
                        break
                    chunk = os.read(process.stdout.fileno(), 4096)
                    if not chunk:
                        if process.wait(timeout=2) != 0:
                            break
                        result = json.loads(output)
                        return result if isinstance(result, dict) else {'ok': False}
                    output.extend(chunk)
            process.kill()
        subprocess.run(['systemctl', 'stop', unit_name], timeout=3, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except (OSError, ValueError, subprocess.SubprocessError):
        pass
    return {'ok': False, 'error': 'Account probe failed, exceeded its time or output limit, or returned invalid data'}


def php_probe(username, config, connection, queue, mode):
    php = f"/usr/local/apps/{config['php_branch']}/bin/php"
    return tenant_probe(username, config['app_path'], [php, '-f', str(HERE / 'laravel_probe.php'), '--', connection, queue, mode,
                        config.get('worker_cache_store', ''), config.get('worker_heartbeat_key', ''),
                        config.get('scheduler_cache_store', ''), config.get('scheduler_heartbeat_key', '')])


def public_upgrade(domain, path):
    # Pin a public address for this owned host. Redirects and private destinations are never followed.
    try:
        require_name(path, r'/[A-Za-z0-9_./~-]{1,179}', 'Invalid WebSocket relay path')
        answers = socket.getaddrinfo(domain, 443, type=socket.SOCK_STREAM)
        addresses = list(dict.fromkeys(answer[4][0] for answer in answers if ipaddress.ip_address(answer[4][0]).is_global))
    except (OSError, ValueError):
        addresses = []
    if not addresses:
        return {'state': 'fail'}
    first = addresses[0]
    alternate = next((ip for ip in addresses if (':' in ip) != (':' in first)), None)
    if alternate is None and len(addresses) > 1:
        alternate = addresses[1]
    for ip in filter(None, (first, alternate)):
        try:
            return upgrade_at(domain, path, ip)
        except (OSError, http.client.HTTPException):
            continue
    return {'state': 'fail'}


def upgrade_at(domain, path, ip):
    nonce = base64.b64encode(secrets.token_bytes(16)).decode()
    with socket.create_connection((ip, 443), timeout=3) as raw:
        with ssl.create_default_context().wrap_socket(raw, server_hostname=domain) as client:
            request = (f'GET {path} HTTP/1.1\r\nHost: {domain}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n'
                       f'Sec-WebSocket-Key: {nonce}\r\nSec-WebSocket-Version: 13\r\n\r\n')
            client.sendall(request.encode('ascii'))
            with http.client.HTTPResponse(client) as response:
                response.begin()
                code = response.status
                accept = base64.b64encode(hashlib.sha1((nonce + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
                if code == 101 and secrets.compare_digest(response.getheader('Sec-WebSocket-Accept', ''), accept):
                    return {'state': 'pass', 'status': 101}
                return {'state': 'gated' if code in (401, 403) else 'fail', 'status': code}


def checked_file(path):
    try:
        info = path.stat()
        if path.is_file() and not path.is_symlink() and info.st_size <= 512 * 1024:
            return hashlib.sha256(path.read_bytes()).hexdigest()[:24]
    except OSError:
        pass
    return None


def scoped_units(db_path, username, config):
    with closing(connect(db_path)) as db:
        rows = db.execute('SELECT * FROM managed_app_services WHERE username=? AND app_path=? ORDER BY id',
                          (username, config['app_path'])).fetchall()
    return [dict(row) for row in rows]


def fingerprint(db_path, username, domain, config):
    php = pathlib.Path(f"/usr/local/apps/{config['php_branch']}/bin/php")
    try:
        info = php.stat()
        version_stamp = f'{info.st_size}:{info.st_mtime_ns}'
    except OSError:
        version_stamp = None
    return {
        'PHP CLI binary': version_stamp,
        'Account PHP-FPM configuration': checked_file(pathlib.Path(f"/etc/webuzo-isolation/{config['php_branch']}/{username}.conf")),
        'Apache domain configuration': checked_file(pm.APACHE_CONF_DIR / f'{domain}.conf'),
        'Managed unit definitions': {row['unit_name']: checked_file(pm._service_unit_path(row['unit_name']))
                                     for row in scoped_units(db_path, username, config)},
    }


def plan_token(config_json, form, preview, current):
    values = [config_json, form, preview['command'], preview['enabled'], current]
    return hashlib.sha256(json.dumps(values, sort_keys=True).encode()).hexdigest()


def prepare_plan(collector, db_path, username, domain, row, params):
    config = json.loads(row['config_json'])
    config['app_path'] = project_for(username, config['app_path'])
    service_type = require_name(params.get('service_type'), r'queue|scheduler|horizon|reverb|voice_relay', 'Invalid service type')
    queue = require_name(params.get('queue', config['queue']), r'[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}', 'Invalid queue name')
    connection = require_name(params.get('queue_connection', config['queue_connection']), r'(?:[A-Za-z0-9][A-Za-z0-9_-]{0,63})?', 'Invalid queue connection') if service_type == 'queue' else ''
    workers = integer(params.get('workers', 1), 1, 32, 'Workers') if service_type == 'queue' else 1
    enabled = params.get('enabled') in (True, 1, '1')
    identity = hashlib.sha256(f'{domain}:{service_type}:{connection}:{queue if service_type == "queue" else ""}'.encode()).hexdigest()[:12]
    form = {'service_type': service_type, 'queues': queue, 'queue_connection': connection, 'workers': workers,
            'username': username, 'app_path': config['app_path'], 'php_branch': config['php_branch'],
            'service_slug': f'profile-{service_type}-{identity}', 'enabled': '1' if enabled else '0'}
    with closing(connect(db_path)) as db:
        all_services = db.execute('SELECT * FROM managed_app_services WHERE username=?', (username,)).fetchall()
    for existing in all_services:
        if existing['service_slug'] == form['service_slug']:
            if existing['app_path'] != form['app_path']:
                raise ValueError('Remove the previous managed service before changing its project')
            continue
        if existing['service_type'] == service_type and existing['enabled'] and (
            service_type in ('reverb', 'voice_relay') or (
                existing['app_path'] == form['app_path'] and (
                    service_type != 'queue' or
                    (queue in existing['queues'].split(',') and
                     (not connection or not existing['queue_connection'] or existing['queue_connection'] == connection))
                )
            )
        ) and enabled:
            raise ValueError('An enabled service already owns this queue, project role or account port')
    if enabled and service_type == 'queue':
        active_workers = sum(s['workers'] for s in all_services if s['service_type'] == 'queue'
                             and s['enabled'] and s['service_slug'] != form['service_slug'])
        budget = pm.compute_laravel_service_budget(collector, username, db_path)
        if active_workers + workers > budget['max_queue_workers']:
            raise ValueError('Requested workers exceed the remaining account queue worker budget')
    preview = pm.save_and_install_laravel_service(collector, db_path, username, form, profile_preview=True)
    if not preview['success']:
        raise ValueError(preview['error'])
    if service_type in ('reverb', 'voice_relay') and not preview['port']:
        raise ValueError('No service port is reserved for this account. Save the site profile to provision its port block.')
    current = checked_file(pm._service_unit_path(preview['unit_name']))
    token = plan_token(row['config_json'], form, preview, current)
    return form, preview, token


def record_alerts(db, username, domain, config, row, issues, now):
    states = json.loads(row['alert_json'])
    uid, _, _ = pm._resolve_user_ids(username)
    for kind in config['alerts']:
        old = states.get(kind, {})
        if kind in issues:
            count = old.get('samples', 0) + 1
            emitted = old.get('sent_at', 0)
            if count >= 2 and now - emitted >= config['cooldown']:
                db.execute('INSERT INTO events (username,uid,timestamp,event_type,severity,message,details_json) VALUES (?,?,?,?,?,?,?)',
                           (username, uid, now, 'app_profile_alert', 'warning', f'{domain}: {issues[kind]}', json.dumps({'check': kind})))
                emitted = now
            states[kind] = {'samples': count, 'sent_at': emitted}
        else:
            if old.get('sent_at'):
                db.execute('INSERT INTO events (username,uid,timestamp,event_type,severity,message,details_json) VALUES (?,?,?,?,?,?,?)',
                           (username, uid, now, 'app_profile_recovery', 'info', f'{domain}: {kind} check recovered', json.dumps({'check': kind})))
            states.pop(kind, None)
    return {kind: value for kind, value in states.items() if kind in config['alerts']}


def sample(db_path, username, domain, row):
    config = json.loads(row['config_json'])
    config['app_path'] = project_for(username, config['app_path'])
    now = int(time.time())
    if row['sampled_at'] and now - row['sampled_at'] < 20:
        return panel_profile(row)
    probe = php_probe(username, config, config['queue_connection'], config['queue'], 'sample')
    # The hosting account controls its app code. Only store typed, bounded telemetry.
    info = {}
    for key in ('pending', 'oldest_seconds', 'scheduler_heartbeat', 'worker_heartbeat'):
        value = probe.get(key)
        if type(value) is int and 0 <= value <= 2**53 - 1:
            info[key] = value
    for key in ('connection', 'driver', 'php'):
        value = probe.get(key)
        if isinstance(value, str) and re.fullmatch(r'[A-Za-z0-9_.+-]{1,64}', value):
            info[key] = value
    info['ok'] = probe.get('ok') is True
    relay = owned_relay(db_path, username, domain, config['relay_id']) if config['relay_id'] else None
    ws = public_upgrade(domain, relay['path']) if relay else {'state': 'unconfigured'}
    baseline = json.loads(row['baseline_json'])
    actual = fingerprint(db_path, username, domain, config)
    changes = [{'item': key, 'expected': baseline.get(key), 'observed': value}
               for key, value in actual.items() if baseline and baseline.get(key) != value]
    units = [{'type': s['service_type'], 'name': s['service_slug'], 'queue': s['queues'],
              'enabled': bool(s['enabled']), 'state': pm._query_systemd_unit(s['unit_name'])['active_state']}
             for s in scoped_units(db_path, username, config)]
    report = {'sampled_at': now, 'telemetry': info, 'relay': ws, 'drift': changes,
              'baseline_set': bool(baseline), 'services': units}
    issues = {}
    if not info['ok'] or info.get('oldest_seconds', 0) >= config['queue_age']:
        issues['queue'] = 'Queue probe unavailable' if not info['ok'] else 'Oldest queued job crossed its age threshold'
    elif config.get('worker_heartbeat_key') or 'worker_heartbeat' in info:
        if now - info.get('worker_heartbeat', 0) >= config['heartbeat_age']:
            issues['queue'] = 'Worker heartbeat has not arrived within its threshold'
    expects_scheduler = config.get('scheduler_heartbeat_key') or 'scheduler' in config['alerts'] or 'scheduler_heartbeat' in info
    if expects_scheduler and now - info.get('scheduler_heartbeat', 0) >= config['heartbeat_age']:
        issues['scheduler'] = 'Scheduler heartbeat has not arrived within its threshold'
    if config['relay_id'] and ws['state'] in ('fail', 'unconfigured'):
        issues['relay'] = 'Configured WebSocket relay failed its public health check'
    if changes:
        issues['drift'] = 'Hosting configuration changed since the accepted baseline'
    report['attention'] = issues
    with closing(connect(db_path)) as db, db:
        # A settings change while the worker was probing invalidates that observation.
        updated = db.execute('UPDATE laravel_site_profiles SET report_json=?,sampled_at=? WHERE username=? AND domain=? AND config_json=? AND baseline_json=? AND sampled_at=?',
                             (json.dumps(report), now, username, domain, row['config_json'], row['baseline_json'], row['sampled_at']))
        if updated.rowcount and config['monitor']:
            alerts = record_alerts(db, username, domain, config, row, issues, now)
            db.execute('UPDATE laravel_site_profiles SET alert_json=? WHERE username=? AND domain=?', (json.dumps(alerts), username, domain))
    return panel_profile(profile_row(db_path, username, domain))


def handle(collector, db_path, username, params):
    action = params.get('operation', 'list')
    try:
        if action == 'list':
            domains = extra_features.user_domains(username)
            with closing(connect(db_path)) as db:
                rows = db.execute('SELECT * FROM laravel_site_profiles WHERE username=? ORDER BY domain', (username,)).fetchall()
            return {'success': True, 'domains': domains, 'defaults': PROFILE_DEFAULTS,
                    'profiles': [panel_profile(row) for row in rows if row['domain'] in domains],
                    'php_branches': pm._discover_available_php_branches(),
                    'projects': [app['app_path'] for app in pm.discover_laravel_apps(username) if app['has_vendor']],
                    'relays': [{k: r[k] for k in ('id', 'path', 'domain')} for r in extra_features._relay_rows(db_path, username)]}
        domain = domain_for(username, params.get('domain'))
        if action == 'save':
            config = profile_config(username, params)
            if config['relay_id'] and not owned_relay(db_path, username, domain, config['relay_id']):
                raise ValueError('Select a WebSocket relay registered for this domain')
            payload = json.dumps(config, sort_keys=True)
            with LOCK, closing(connect(db_path)) as db, db:
                old = db.execute('SELECT config_json FROM laravel_site_profiles WHERE username=? AND domain=?', (username, domain)).fetchone()
                if not old and db.execute('SELECT count(*) FROM laravel_site_profiles WHERE username=?', (username,)).fetchone()[0] >= MAX_PROFILES:
                    raise ValueError(f'This account may manage up to {MAX_PROFILES} domain profiles')
                if old and json.loads(old[0])['app_path'] != config['app_path']:
                    raise ValueError('Existing domain profiles are bound to their original project')
                if not db.execute('SELECT 1 FROM account_port_allocations WHERE username=?', (username,)).fetchone():
                    allocation = pm.ensure_account_port_allocation(collector, db_path, username)
                    if not allocation.get('success'):
                        raise ValueError(allocation.get('error', 'Application port allocation failed'))
                db.execute('INSERT INTO laravel_site_profiles (username,domain,config_json,updated_at) VALUES(?,?,?,?) '
                           "ON CONFLICT(username,domain) DO UPDATE SET config_json=excluded.config_json,updated_at=excluded.updated_at,"
                           "report_json='{}',sampled_at=0",
                           (username, domain, payload, int(time.time())))
            return {'success': True, 'profile': panel_profile(profile_row(db_path, username, domain))}
        row = profile_row(db_path, username, domain)
        config = json.loads(row['config_json'])
        if action == 'remove':
            with LOCK, closing(connect(db_path)) as db, db:
                if db.execute('SELECT 1 FROM managed_app_services WHERE username=? AND app_path=? AND profile_managed=1 AND enabled=1',
                              (username, config['app_path'])).fetchone():
                    raise ValueError('Disable the profile-managed services before removing this profile')
                db.execute('DELETE FROM laravel_site_profiles WHERE username=? AND domain=?', (username, domain))
            return {'success': True}
        if action == 'sample':
            return {'success': True, 'profile': sample(db_path, username, domain, row)}
        if action == 'restore':
            config['app_path'] = project_for(username, config['app_path'])
            previous = json.loads(row['restore_json'])
            if time.time() - previous.get('tested_at', 0) < 30:
                raise ValueError('Wait 30 seconds before repeating the restore drill')
            engine = config.get('backup_engine', PROFILE_DEFAULTS['backup_engine'])
            schema = config.get('backup_schema', PROFILE_DEFAULTS['backup_schema'])
            result = tenant_probe(username, config['app_path'], ['/usr/bin/python3', str(HERE / 'profile_restore.py'),
                                  config['app_path'], config['backup_dir'], json.dumps(config['required_tables']), engine, schema],
                                  timeout=50 if engine == 'mariadb' else 40, restore=True, sql=engine == 'mariadb')
            result = {key: result[key] for key in ('ok', 'error', 'backup', 'backup_at', 'tables') if key in result}
            result['engine'] = engine
            result['tested_at'] = int(time.time())
            if result.get('ok') is True:
                result['last_success_at'] = result['tested_at']
                result['last_success_engine'] = engine
            elif 'last_success_at' in previous:
                result['last_success_at'] = previous['last_success_at']
                result['last_success_engine'] = previous.get('last_success_engine', previous.get('engine', 'sqlite'))
            with closing(connect(db_path)) as db, db:
                db.execute('UPDATE laravel_site_profiles SET restore_json=? WHERE username=? AND domain=? AND config_json=?',
                           (json.dumps(result), username, domain, row['config_json']))
            return {'success': True, 'profile': panel_profile(profile_row(db_path, username, domain))}
        if action == 'baseline':
            baseline = fingerprint(db_path, username, domain, config)
            with LOCK, closing(connect(db_path)) as db, db:
                db.execute('UPDATE laravel_site_profiles SET baseline_json=?,sampled_at=0 WHERE username=? AND domain=? AND config_json=?',
                           (json.dumps(baseline), username, domain, row['config_json']))
            return {'success': True}
        if action in ('preview', 'apply'):
            with LOCK:
                row = profile_row(db_path, username, domain)
                service, plan, token = prepare_plan(collector, db_path, username, domain, row, params)
                if action == 'preview':
                    return {'success': True, 'plan': {k: v for k, v in plan.items() if k != 'unit_body'}, 'preview_token': token}
                supplied = params.get('preview_token')
                if not isinstance(supplied, str) or not re.fullmatch('[a-f0-9]{64}', supplied) or not secrets.compare_digest(token, supplied):
                    raise ValueError('Configuration changed. Preview again before applying')
                if service['enabled'] == '1':
                    check = php_probe(username, config, service['queue_connection'], service['queues'], 'check')
                    if not check.get('ok') or (service['service_type'] == 'queue' and not check.get('workable')):
                        raise ValueError('Laravel boot or the requested asynchronous queue connection failed preflight')
                    if COMMANDS[service['service_type']] not in check.get('commands', []):
                        raise ValueError('The requested Laravel service command is unavailable in this project')
                result = pm.save_and_install_laravel_service(collector, db_path, username, service, profile_apply=True)
                if result.get('success'):
                    with closing(connect(db_path)) as db, db:
                        db.execute('UPDATE laravel_site_profiles SET sampled_at=0 WHERE username=? AND domain=?', (username, domain))
                return result
        raise ValueError('Unknown profile operation')
    except (ValueError, OSError, sqlite3.Error) as error:
        return {'success': False, 'error': str(error)}


def tick(db_path):
    with closing(connect(db_path)) as db:
        row = db.execute("SELECT * FROM laravel_site_profiles WHERE json_extract(config_json,'$.monitor')=1 "
                         "AND sampled_at + COALESCE(json_extract(config_json,'$.check_interval'), ?) <= ? "
                         "ORDER BY sampled_at,username,domain LIMIT 1", (PROFILE_DEFAULTS['check_interval'], int(time.time()))).fetchone()
    if row:
        try:
            domain_for(row['username'], row['domain'])
            sample(db_path, row['username'], row['domain'], dict(row))
        except (OSError, ValueError, sqlite3.Error):
            with closing(connect(db_path)) as db, db:
                db.execute('UPDATE laravel_site_profiles SET sampled_at=? WHERE username=? AND domain=?',
                           (int(time.time()), row['username'], row['domain']))
