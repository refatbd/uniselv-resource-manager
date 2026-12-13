"""
UNISELV extra platform features:

  * WebSocket Relay  - per-domain Apache proxy routes (path -> one of the account's own ports),
                       written as a block in the Webuzo per-domain custom include, checked with
                       `apachectl configtest`, reloaded gracefully and rolled back on failure.
  * TLS client tools - governance for static TLS client binaries that are already on the server
                       (curl-impersonate wrappers such as curl_chrome131, Go utls tools): group
                       ownership, 0750/0700 mode and per-account ACLs, the same model as Chrome.
  * PHP 8.5 readiness - php85 and the OpenSSL it really uses (web pool with the UNISELV preload,
                       and plain CLI).

All three follow the plugin model: the admin switches the feature on server-wide, allows it per
account, and the customer switches it on in Feature Switches (platform_manager resolves that).
Nothing here installs software or accepts free-form Apache directives from customers.
"""
from __future__ import annotations

import errno
import glob
import hashlib
import json
import os
import pathlib
import re
import shutil
import socket
import sqlite3
import ssl
import struct
import subprocess
import time
from contextlib import closing
from typing import Any, Dict, List, Optional, Tuple

import platform_manager as pm

# ---------------------------------------------------------------------------
# shared helpers
# ---------------------------------------------------------------------------

WSRELAY_KEY = 'platform_wsrelay'
TLSCLIENT_KEY = 'platform_tlsclient'
WS_BEGIN, WS_END = '# BEGIN UNISELV WS RELAY', '# END UNISELV WS RELAY'
WS_MAX_ROUTES_PER_ACCOUNT = 10
WS_MAX_CHANGES_PER_HOUR = 12
WS_PATH_RE = re.compile(r'^/[A-Za-z0-9._~-]+(?:/[A-Za-z0-9._~-]+){0,7}/?$')
DOMAIN_RE = re.compile(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}')
APACHE_MODULES_NEEDED = ('proxy_module', 'proxy_http_module', 'rewrite_module', 'headers_module', 'ssl_module')

TLS_GROUP = 'uniselv-tlsclient'
TLS_SEARCH_DIRS = ('/usr/local/bin', '/usr/bin', '/opt/curl-impersonate/bin', '/opt/curl-impersonate', '/opt/utls/bin', '/opt/utls')
TLS_NAME_RE = re.compile(r'^(?:curl_(?:chrome|edge|ff|firefox|safari|tor)[A-Za-z0-9_.-]*'
                         r'|curl-impersonate(?:-chrome|-ff|-firefox)?'
                         r'|utls[A-Za-z0-9_.-]*|uclient[A-Za-z0-9_.-]*)$')
TLS_ALLOWED_PREFIXES = ('/usr/local/bin/', '/usr/bin/', '/opt/')
TLS_TEST_URL = 'https://www.cloudflare.com/cdn-cgi/trace'


def _settings(db_path: str) -> Dict[str, str]:
    try:
        return pm.load_platform_settings(db_path)
    except Exception:
        return {}


def _save_setting(db_path: str, key: str, value: str) -> None:
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        conn.execute('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', (key, value))
        conn.commit()


def _users(collector: Any) -> Dict[str, Dict[str, Any]]:
    try:
        return collector.get_webuzo_users() or {}
    except Exception:
        return {}


def _deny_message(db_path: str, username: str, key: str, label: str, globally_on: bool) -> str:
    if not globally_on:
        return f'{label} is switched off on this server by the administrator.'
    if pm.get_user_platform_grants(db_path, username).get(key):
        return f'{label} is switched off in your Feature Switches.'
    return f'{label} is not allowed for this account by the administrator.'


def ensure_schema(db_path: str) -> None:
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS ws_relays (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                domain TEXT NOT NULL,
                path TEXT NOT NULL,
                port INTEGER NOT NULL,
                upstream_tls INTEGER NOT NULL DEFAULT 0,
                enabled INTEGER NOT NULL DEFAULT 1,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                UNIQUE(domain, path)
            )""")
        conn.commit()


# ---------------------------------------------------------------------------
# WebSocket Relay
# ---------------------------------------------------------------------------

def user_domains(username: str) -> List[str]:
    try:
        uri = pm.WEBUZO_DOMAINS_DB.absolute().as_uri() + '?mode=ro'
        with closing(sqlite3.connect(uri, uri=True, timeout=3)) as conn:
            rows = conn.execute('SELECT DISTINCT lower(domain) FROM domains WHERE user = ? ORDER BY 1', (username,)).fetchall()
        return [r[0] for r in rows if r[0] and DOMAIN_RE.fullmatch(r[0])]
    except sqlite3.Error:
        return []


def user_port_range(collector: Any, db_path: str, username: str) -> Tuple[int, int, Dict[str, int]]:
    """The account's own 10-port block and the named ports inside it."""
    try:
        alloc = pm.ensure_account_port_allocation(collector, db_path, username)
    except Exception:
        alloc = {}
    if not alloc or not alloc.get('base_port'):
        return 0, 0, {}
    base = int(alloc['base_port'])
    end = int(alloc.get('range_end') or base + 9)
    named = {k: int(v) for k, v in (alloc.get('ports') or {}).items() if str(v).isdigit() or isinstance(v, int)}
    return base, end, named


def apache_info() -> Dict[str, Any]:
    """Apache version and the proxy-related modules that are loaded."""
    info: Dict[str, Any] = {'available': False, 'version': '', 'modules': {}, 'wstunnel': False, 'upgrade_param': False}
    if os.name == 'nt':
        info.update(available=True, version='2.4.68', wstunnel=False, upgrade_param=True,
                    modules={m: True for m in APACHE_MODULES_NEEDED})
        return info
    if not pm.APACHECTL.is_file():
        return info
    info['available'] = True
    try:
        mods = subprocess.run([str(pm.APACHECTL), '-M'], capture_output=True, text=True, timeout=15).stdout
    except Exception:
        mods = ''
    loaded = set(re.findall(r'^\s*(\w+_module)\b', mods, re.M))
    info['modules'] = {m: m in loaded for m in APACHE_MODULES_NEEDED}
    info['wstunnel'] = 'proxy_wstunnel_module' in loaded
    httpd = pm.APACHECTL.parent / 'httpd'
    try:
        out = subprocess.run([str(httpd), '-v'], capture_output=True, text=True, timeout=10).stdout
        m = re.search(r'Apache/(\d+)\.(\d+)\.(\d+)', out)
        if m:
            info['version'] = '.'.join(m.groups())
            info['upgrade_param'] = tuple(int(x) for x in m.groups()) >= (2, 4, 47)
    except Exception:
        pass
    return info


def _apache_ready(info: Dict[str, Any]) -> Tuple[bool, str]:
    if not info.get('available'):
        return False, 'Webuzo Apache was not found on this server.'
    missing = [m for m in ('proxy_module', 'proxy_http_module', 'headers_module') if not info['modules'].get(m)]
    if missing:
        return False, 'Apache modules missing: ' + ', '.join(missing)
    if not (info.get('wstunnel') or info.get('upgrade_param')):
        return False, 'Apache needs mod_proxy_wstunnel or version 2.4.47+ for WebSockets.'
    return True, ''


def build_relay_block(routes: List[Dict[str, Any]], info: Dict[str, Any]) -> str:
    """Apache directives for one domain. Only validated paths and the account's own ports go in."""
    if not routes:
        return ''
    use_tunnel = bool(info.get('wstunnel')) and not info.get('upgrade_param')
    lines = [WS_BEGIN, '# Managed by UNISELV Resource Manager. Edit from the panel, not by hand.', '<IfModule mod_proxy.c>']
    if any(r.get('upstream_tls') for r in routes):
        lines += ['<IfModule mod_ssl.c>', 'SSLProxyEngine On', 'SSLProxyVerify none',
                  'SSLProxyCheckPeerName off', 'SSLProxyCheckPeerExpire off', '</IfModule>']
    for r in sorted(routes, key=lambda x: (-len(x['path']), x['path'])):
        path = r['path'].rstrip('/') or '/'
        port = int(r['port'])
        tls = bool(r.get('upstream_tls'))
        if use_tunnel:
            target = f"{'wss' if tls else 'ws'}://127.0.0.1:{port}{path}"
            proxy = f'ProxyPass "{target}"'
        else:
            target = f"{'https' if tls else 'http'}://127.0.0.1:{port}{path}"
            proxy = f'ProxyPass "{target}" upgrade=websocket timeout=3600 keepalive=On'
        lines += [f'<Location "{path}">', proxy, f'ProxyPassReverse "{target}"',
                  '<IfModule mod_headers.c>', 'RequestHeader set X-Forwarded-Proto "expr=%{REQUEST_SCHEME}"', '</IfModule>',
                  '</Location>']
    lines += ['</IfModule>', WS_END, '']
    return '\n'.join(lines)


def _split_block(text: str) -> Tuple[str, bool]:
    """Return the file without our block, and whether the block was well formed."""
    lines = (text or '').splitlines(keepends=True)
    begin = [i for i, ln in enumerate(lines) if ln.rstrip() == WS_BEGIN]
    end = [i for i, ln in enumerate(lines) if ln.rstrip() == WS_END]
    if not begin and not end:
        return text or '', True
    if len(begin) != 1 or len(end) != 1 or begin[0] > end[0]:
        return text or '', False
    return ''.join(lines[:begin[0]] + lines[end[0] + 1:]), True


def _domain_file(domain: str) -> pathlib.Path:
    return pm.APACHE_CONF_DIR / f'{domain}.conf'


def _apache_cmd(command: str) -> Tuple[bool, str]:
    if os.name == 'nt':
        return True, 'simulated'
    try:
        r = subprocess.run([str(pm.APACHECTL), command], capture_output=True, text=True, timeout=30)
    except Exception as exc:
        return False, str(exc)
    return r.returncode == 0, (r.stderr or r.stdout or '').strip()


def _desired_routes(collector: Any, db_path: str) -> Dict[str, List[Dict[str, Any]]]:
    """Routes that should be live, by domain: global on, account allowed and switched on, domain still owned."""
    settings = _settings(db_path)
    globally_on = settings.get('platform_wsrelay_enabled', '1') != '0'
    out: Dict[str, List[Dict[str, Any]]] = {}
    ensure_schema(db_path)
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        conn.row_factory = sqlite3.Row
        rows = [dict(r) for r in conn.execute('SELECT * FROM ws_relays ORDER BY domain, path')]
    owned_cache: Dict[str, List[str]] = {}
    perm_cache: Dict[str, bool] = {}
    for r in rows:
        out.setdefault(r['domain'], [])
        user = r['username']
        if user not in perm_cache:
            perm_cache[user] = globally_on and bool(pm.get_user_platform_permissions(db_path, user).get(WSRELAY_KEY))
        if user not in owned_cache:
            owned_cache[user] = user_domains(user)
        if r['enabled'] and perm_cache[user] and r['domain'] in owned_cache[user]:
            out[r['domain']].append(r)
    return out


def _managed_domains_on_disk() -> List[str]:
    found = []
    for f in glob.glob(str(pm.APACHE_CONF_DIR / '*.conf')):
        try:
            if WS_BEGIN in pathlib.Path(f).read_text(encoding='utf-8', errors='replace'):
                found.append(pathlib.Path(f).stem)
        except OSError:
            pass
    return found


def reconcile_ws_relays(collector: Any, db_path: str, actor: str = 'system', reload: bool = True) -> Dict[str, Any]:
    """
    Make every per-domain include match the database. All changed files are written first, then
    one configtest; on failure every file is restored. A graceful reload follows only when
    something changed. Serialized with the Reverb proxy writer (same files).
    """
    info = apache_info()
    desired = _desired_routes(collector, db_path)
    for d in _managed_domains_on_disk():
        desired.setdefault(d, [])
    changes: List[Tuple[pathlib.Path, Optional[str], str]] = []
    errors: List[str] = []
    ready, why = _apache_ready(info)
    with pm._REVERB_LOCK:
        for domain, routes in sorted(desired.items()):
            if not DOMAIN_RE.fullmatch(domain):
                continue
            f = _domain_file(domain)
            try:
                if f.is_symlink():
                    errors.append(f'{domain}: unexpected symlink, skipped')
                    continue
                previous = f.read_text(encoding='utf-8') if f.exists() else None
            except (OSError, UnicodeError) as exc:
                errors.append(f'{domain}: {exc}')
                continue
            rest, ok = _split_block(previous or '')
            if not ok:
                errors.append(f'{domain}: malformed UNISELV block, left untouched')
                continue
            block = build_relay_block(routes, info) if (routes and ready) else ''
            if routes and not ready:
                errors.append(f'{domain}: {why}')
            if rest and block and not rest.endswith('\n'):
                rest += '\n'
            new = rest + block
            if new == (previous or ''):
                continue
            changes.append((f, previous, new))
        if not changes:
            return {'success': not errors, 'changed': 0, 'errors': errors, 'apache': info}
        if os.name != 'nt':
            pm.APACHE_CONF_DIR.mkdir(parents=True, exist_ok=True)
        written = []
        try:
            for f, previous, new in changes:
                if new.strip():
                    pm._atomic_write_text(f, new, mode=0o644)
                else:
                    f.unlink(missing_ok=True)
                written.append((f, previous))
        except OSError as exc:
            _restore(written)
            return {'success': False, 'changed': 0, 'error': f'Could not write Apache include: {exc}', 'errors': errors}
        ok, out = _apache_cmd('configtest')
        if not ok:
            _restore(written)
            return {'success': False, 'changed': 0, 'rolled_back': True,
                    'error': f'Apache configtest failed, nothing was changed: {out[-400:]}', 'errors': errors}
        if reload:
            ok, out = _apache_cmd('graceful')
            if not ok:
                _restore(written)
                _apache_cmd('graceful')
                return {'success': False, 'changed': 0, 'rolled_back': True,
                        'error': f'Apache reload failed, previous config restored: {out[-400:]}', 'errors': errors}
    pm._record_audit(db_path, actor, 'ws_relay_apply', 'server',
                     {'domains': [c[0].stem for c in changes]})
    return {'success': not errors, 'changed': len(changes), 'domains': [c[0].stem for c in changes],
            'errors': errors, 'apache': info}


def _restore(written: List[Tuple[pathlib.Path, Optional[str]]]) -> None:
    for f, previous in reversed(written):
        try:
            if previous is None:
                f.unlink(missing_ok=True)
            else:
                pm._atomic_write_text(f, previous, mode=0o644)
        except OSError:
            pass


def _recent_changes(db_path: str, username: str) -> int:
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        return int(conn.execute(
            "SELECT COUNT(*) FROM audit_log WHERE actor = ? AND action IN ('ws_relay_save', 'ws_relay_delete') AND timestamp > ?",
            (username, int(time.time()) - 3600)).fetchone()[0])


def _relay_rows(db_path: str, username: Optional[str] = None) -> List[Dict[str, Any]]:
    ensure_schema(db_path)
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        conn.row_factory = sqlite3.Row
        if username:
            rows = conn.execute('SELECT * FROM ws_relays WHERE username = ? ORDER BY domain, path', (username,))
        else:
            rows = conn.execute('SELECT * FROM ws_relays ORDER BY username, domain, path')
        return [dict(r) for r in rows]


def _live_paths() -> Dict[str, List[str]]:
    live: Dict[str, List[str]] = {}
    for d in _managed_domains_on_disk():
        try:
            txt = _domain_file(d).read_text(encoding='utf-8', errors='replace')
        except OSError:
            continue
        live[d] = re.findall(r'<Location "([^"]+)">', txt.split(WS_BEGIN, 1)[-1].split(WS_END, 1)[0])
    return live


def get_user_wsrelay(collector: Any, db_path: str, username: str) -> Dict[str, Any]:
    settings = _settings(db_path)
    globally_on = settings.get('platform_wsrelay_enabled', '1') != '0'
    granted = bool(pm.get_user_platform_grants(db_path, username).get(WSRELAY_KEY))
    effective = globally_on and bool(pm.get_user_platform_permissions(db_path, username).get(WSRELAY_KEY))
    base, end, named = user_port_range(collector, db_path, username)
    live = _live_paths()
    rows = _relay_rows(db_path, username)
    for r in rows:
        r['live'] = (r['path'].rstrip('/') or '/') in live.get(r['domain'], [])
    port_labels = {v: k.replace('_port', '').replace('_', ' ') for k, v in named.items()}
    return {
        'success': True,
        'globally_enabled': globally_on,
        'account_permitted': granted,
        'effective_allowed': effective,
        'note': '' if effective else _deny_message(db_path, username, WSRELAY_KEY, 'WebSocket Relay', globally_on),
        'domains': user_domains(username),
        'ports': [{'port': p, 'label': port_labels.get(p, 'free')} for p in range(base, end + 1)] if base else [],
        'routes': rows,
        'max_routes': WS_MAX_ROUTES_PER_ACCOUNT,
    }


def save_user_wsrelay(collector: Any, db_path: str, actor: str, username: str, params: Dict[str, Any],
                      is_admin: bool = False) -> Dict[str, Any]:
    """Add/update (op=save) or remove (op=delete) one route, then apply it to Apache."""
    op = str(params.get('op') or 'save')
    settings = _settings(db_path)
    globally_on = settings.get('platform_wsrelay_enabled', '1') != '0'
    effective = globally_on and bool(pm.get_user_platform_permissions(db_path, username).get(WSRELAY_KEY))
    if op == 'save' and not effective:
        return {'error': _deny_message(db_path, username, WSRELAY_KEY, 'WebSocket Relay', globally_on), 'status_code': 403}
    if not is_admin and _recent_changes(db_path, username) >= WS_MAX_CHANGES_PER_HOUR:
        return {'error': f'Too many relay changes. Please wait; the limit is {WS_MAX_CHANGES_PER_HOUR} per hour.', 'status_code': 429}
    ensure_schema(db_path)
    now = int(time.time())
    if op == 'delete':
        rid = int(params.get('id') or 0)
        with closing(sqlite3.connect(db_path, timeout=5)) as conn:
            row = conn.execute('SELECT username, domain, path FROM ws_relays WHERE id = ?', (rid,)).fetchone()
            if not row or (row[0] != username and not is_admin):
                return {'error': 'Relay not found', 'status_code': 404}
            conn.execute('DELETE FROM ws_relays WHERE id = ?', (rid,))
            conn.commit()
        pm._record_audit(db_path, actor, 'ws_relay_delete', row[0], {'domain': row[1], 'path': row[2]})
        res = reconcile_ws_relays(collector, db_path, actor)
        res.update(get_user_wsrelay(collector, db_path, row[0]))
        res['message'] = f'Relay {row[1]}{row[2]} removed.' if res.get('changed') is not None and not res.get('error') else res.get('error')
        return res

    domain = str(params.get('domain') or '').strip().lower()
    path = str(params.get('path') or '').strip()
    try:
        port = int(params.get('port') or 0)
    except (TypeError, ValueError):
        port = 0
    upstream_tls = 1 if str(params.get('upstream_tls', '0')).lower() in ('1', 'true', 'on', 'yes') else 0
    enabled = 0 if str(params.get('enabled', '1')).lower() in ('0', 'false', 'off', 'no') else 1
    if not DOMAIN_RE.fullmatch(domain) or domain not in user_domains(username):
        return {'error': 'Choose one of your own domains.', 'status_code': 400}
    if not WS_PATH_RE.fullmatch(path) or '..' in path or path.rstrip('/') == '':
        return {'error': 'Path must look like /app or /socket.io (letters, numbers, . _ ~ -), not just /.', 'status_code': 400}
    base, end, _ = user_port_range(collector, db_path, username)
    if not base or not base <= port <= end:
        return {'error': f'Port must be one of your own ports ({base}-{end}).', 'status_code': 400}
    path = path.rstrip('/') or '/'
    with closing(sqlite3.connect(db_path, timeout=5)) as conn:
        other = conn.execute('SELECT username FROM ws_relays WHERE domain = ? AND path = ?', (domain, path)).fetchone()
        if other and other[0] != username:
            return {'error': 'That path is already used.', 'status_code': 409}
        count = conn.execute('SELECT COUNT(*) FROM ws_relays WHERE username = ?', (username,)).fetchone()[0]
        if not other and count >= WS_MAX_ROUTES_PER_ACCOUNT:
            return {'error': f'You can have at most {WS_MAX_ROUTES_PER_ACCOUNT} relays.', 'status_code': 409}
        conn.execute("""INSERT INTO ws_relays (username, domain, path, port, upstream_tls, enabled, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(domain, path) DO UPDATE SET port = excluded.port, upstream_tls = excluded.upstream_tls,
                        enabled = excluded.enabled, updated_at = excluded.updated_at""",
                     (username, domain, path, port, upstream_tls, enabled, now, now))
        conn.commit()
    # The older one-click Reverb proxy also serves /app; it must not fight a relay on the same path.
    if path == '/app':
        try:
            pm.manage_reverb_vhost_proxy(collector, db_path, actor, username, domain, operation='remove', is_admin=True)
        except Exception:
            pass
    pm._record_audit(db_path, actor, 'ws_relay_save', username,
                     {'domain': domain, 'path': path, 'port': port, 'upstream_tls': upstream_tls, 'enabled': enabled})
    res = reconcile_ws_relays(collector, db_path, actor)
    out = get_user_wsrelay(collector, db_path, username)
    out.update({k: res.get(k) for k in ('changed', 'rolled_back', 'errors')})
    if res.get('error'):
        out.update(success=False, error=res['error'])
    else:
        out['message'] = f"Relay https://{domain}{path} {'is live' if enabled else 'is saved but paused'}."
    return out


def _server_ip_for(domain: str) -> str:
    """The address Apache listens on for this domain (from the Webuzo vhost file), else the main IP."""
    vh = pathlib.Path('/usr/local/apps/apache2/etc/conf.d/webuzoVH.conf')
    try:
        current = ''
        for line in vh.read_text(encoding='utf-8', errors='replace').splitlines():
            m = re.match(r'\s*<VirtualHost\s+([0-9.]+):', line)
            if m:
                current = m.group(1)
            if re.match(rf'\s*Server(?:Name|Alias)\s+.*\b{re.escape(domain)}\b', line) and current:
                return current
    except OSError:
        pass
    try:
        with closing(socket.socket(socket.AF_INET, socket.SOCK_DGRAM)) as s:
            s.connect(('192.0.2.1', 80))  # no packet is sent for UDP connect
            return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'


def _handshake(ip: str, domain: str, path: str, use_tls: bool, timeout: float = 6.0) -> Tuple[int, str]:
    key = 'dW5pc2Vsdi1yZWxheS10ZXN0'  # base64 of a fixed 16+ byte nonce; fine for a probe
    req = (f'GET {path} HTTP/1.1\r\nHost: {domain}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
           f'Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\nUser-Agent: UNISELV-Relay-Test\r\n\r\n')
    raw = socket.create_connection((ip, 443 if use_tls else 80), timeout=timeout)
    try:
        if use_tls:
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            raw = ctx.wrap_socket(raw, server_hostname=domain)
        raw.sendall(req.encode())
        data = b''
        while b'\r\n' not in data and len(data) < 4096:
            chunk = raw.recv(1024)
            if not chunk:
                break
            data += chunk
    finally:
        raw.close()
    line = data.split(b'\r\n', 1)[0].decode('latin-1', 'replace')
    m = re.match(r'HTTP/\d\.\d\s+(\d{3})', line)
    return (int(m.group(1)) if m else 0), line


def test_user_wsrelay(collector: Any, db_path: str, username: str, relay_id: int, is_admin: bool = False) -> Dict[str, Any]:
    rows = [r for r in _relay_rows(db_path, None if is_admin else username) if int(r['id']) == int(relay_id)]
    if not rows:
        return {'success': False, 'error': 'Relay not found'}
    r = rows[0]
    steps = []
    port_open = pm._is_port_open(int(r['port'])) if hasattr(pm, '_is_port_open') else False
    steps.append({'step': f"Your app is listening on port {r['port']}", 'ok': bool(port_open),
                  'detail': '' if port_open else 'Nothing answers on this port. Start your WebSocket server first.'})
    live = (r['path'].rstrip('/') or '/') in _live_paths().get(r['domain'], [])
    steps.append({'step': 'Relay is active in Apache', 'ok': live,
                  'detail': '' if live else 'Not in the Apache config (paused, not allowed, or switched off).'})
    code, line = 0, ''
    if live and os.name != 'nt':
        ip = _server_ip_for(r['domain'])
        for use_tls in (True, False):
            try:
                code, line = _handshake(ip, r['domain'], r['path'], use_tls)
                break
            except (OSError, ssl.SSLError) as exc:
                line = str(exc)
    meaning = {101: 'WebSocket upgrade accepted - the relay works.',
               503: 'Apache reached the relay but your app did not answer (503).',
               502: 'Apache could not talk to your app (502).',
               404: 'Your app answered 404 for this path; check the path your app expects.',
               400: 'Your app answered 400; most WebSocket servers expect extra parameters, so the relay itself works.',
               426: 'Your app asked for an upgrade (426); the relay itself works.'}
    reached = code in (101, 400, 404, 426)
    steps.append({'step': 'WebSocket handshake through Apache', 'ok': code == 101 or reached,
                  'detail': meaning.get(code, line or 'No answer')})
    return {'success': all(s['ok'] for s in steps), 'relay': r, 'status_code': code, 'steps': steps}


def get_admin_wsrelay(collector: Any, db_path: str) -> Dict[str, Any]:
    settings = _settings(db_path)
    globally_on = settings.get('platform_wsrelay_enabled', '1') != '0'
    info = apache_info()
    ready, why = _apache_ready(info)
    live = _live_paths()
    rows = _relay_rows(db_path)
    for r in rows:
        r['live'] = (r['path'].rstrip('/') or '/') in live.get(r['domain'], [])
    users = _users(collector)
    matrix = []
    for uname in sorted(users):
        granted = bool(pm.get_user_platform_grants(db_path, uname).get(WSRELAY_KEY))
        user_on = bool(pm.get_user_platform_permissions(db_path, uname).get(WSRELAY_KEY))
        matrix.append({'username': uname, 'plan_name': (users[uname] or {}).get('plan_name') or '',
                       'granted': granted, 'user_enabled': user_on, 'effective_allowed': globally_on and user_on,
                       'routes': sum(1 for r in rows if r['username'] == uname)})
    return {'success': True, 'globally_enabled': globally_on, 'apache': info, 'apache_ready': ready,
            'apache_note': why, 'mode': ('proxy_wstunnel' if info.get('wstunnel') and not info.get('upgrade_param')
                                         else 'mod_proxy_http upgrade=websocket'),
            'relays': rows, 'user_matrix': matrix}


def set_wsrelay_global(collector: Any, db_path: str, actor: str, enabled: bool) -> Dict[str, Any]:
    _save_setting(db_path, 'platform_wsrelay_enabled', '1' if enabled else '0')
    pm._record_audit(db_path, actor, 'set_wsrelay_global_toggle', 'server', {'enabled': enabled})
    res = reconcile_ws_relays(collector, db_path, actor)
    out = get_admin_wsrelay(collector, db_path)
    out.update({'applied': res})
    return out


def admin_wsrelay_check(collector: Any, db_path: str) -> Dict[str, Any]:
    """Read-only server check: modules, version and `apachectl configtest`. Does not reload Apache."""
    info = apache_info()
    ready, why = _apache_ready(info)
    ok, out = _apache_cmd('configtest')
    return {'success': ready and ok, 'apache': info, 'apache_ready': ready, 'apache_note': why,
            'configtest_ok': ok, 'configtest_output': out[-600:],
            'preview': build_relay_block([{'path': '/app', 'port': 20001, 'upstream_tls': 0}], info)}


# ---------------------------------------------------------------------------
# TLS client tools (curl-impersonate, utls)
# ---------------------------------------------------------------------------

def _custom_tls_paths(db_path: str) -> List[str]:
    raw = _settings(db_path).get('platform_tlsclient_paths', '')
    return [p.strip() for p in re.split(r'[,\n]', raw or '') if p.strip()]


def _vet_binary(path: str) -> Tuple[bool, str]:
    if not path.startswith(TLS_ALLOWED_PREFIXES) or '..' in path:
        return False, 'must be under /usr/local/bin, /usr/bin or /opt'
    if os.name == 'nt':
        return True, ''
    try:
        st = os.lstat(path)
    except OSError:
        return False, 'not found'
    import stat as _stat
    if _stat.S_ISLNK(st.st_mode):
        real = os.path.realpath(path)
        if not real.startswith(TLS_ALLOWED_PREFIXES):
            return False, 'link points outside the allowed folders'
        st = os.stat(path)
    if not _stat.S_ISREG(st.st_mode):
        return False, 'not a regular file'
    if st.st_uid != 0:
        return False, 'must be owned by root'
    if st.st_mode & 0o022:
        return False, 'must not be writable by group or others'
    return True, ''


def discover_tls_binaries(db_path: str) -> List[Dict[str, Any]]:
    seen, found = set(), []
    cands = []
    for d in TLS_SEARCH_DIRS:
        try:
            for name in sorted(os.listdir(d)):
                if TLS_NAME_RE.match(name):
                    cands.append(os.path.join(d, name))
        except OSError:
            continue
    cands += _custom_tls_paths(db_path)
    for p in cands:
        if p in seen:
            continue
        seen.add(p)
        ok, why = _vet_binary(p)
        kind = 'utls' if 'utls' in os.path.basename(p) or 'uclient' in os.path.basename(p) else 'curl-impersonate'
        found.append({'path': p, 'name': os.path.basename(p), 'kind': kind, 'usable': ok, 'problem': why})
    return found


def _first_line(cmd: List[str], timeout: int = 8) -> Tuple[bool, str]:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        text = (r.stdout or r.stderr or '').strip().splitlines()
        return r.returncode == 0, (text[0] if text else f'exit {r.returncode}')[:200]
    except Exception as exc:
        return False, str(exc)[:200]


ACL_USER_TAG = 0x02
ACL_MASK_TAG = 0x10
ACL_RX = 0o5


def _acl_entries(path: str) -> Optional[Dict[str, Any]]:
    """Named-user entries ({uid: perms}) and the mask of a file's POSIX access ACL.

    Read straight from the system.posix_acl_access xattr, so checking 50 tool
    files costs no process at all. None when the ACL cannot be read (the caller
    then applies setfacl as before).
    """
    try:
        raw = os.getxattr(path, 'system.posix_acl_access')
    except AttributeError:
        return None
    except OSError as error:
        # ENODATA: no extended ACL on the file, so no named-user entries.
        return {'users': {}, 'mask': None} if error.errno == getattr(errno, 'ENODATA', 61) else None
    if len(raw) < 4 or (len(raw) - 4) % 8:
        return None
    users: Dict[int, int] = {}
    mask = None
    for offset in range(4, len(raw), 8):
        tag, perm, ident = struct.unpack_from('<HHI', raw, offset)
        if tag == ACL_USER_TAG:
            users[ident] = perm
        elif tag == ACL_MASK_TAG:
            mask = perm
    return {'users': users, 'mask': mask}


def _acl_needs_change(acl: Optional[Dict[str, Any]], uid: Optional[int], allowed: bool) -> bool:
    if acl is None or uid is None:
        return True
    current = acl['users'].get(uid)
    if allowed:
        return current != ACL_RX or acl['mask'] is None or (acl['mask'] & ACL_RX) != ACL_RX
    return current is not None


def _uid_of(username: str) -> Optional[int]:
    try:
        import pwd
        return pwd.getpwnam(username).pw_uid
    except (ImportError, KeyError):
        return None


def sync_tls_permissions(collector: Any, db_path: str) -> Dict[str, Any]:
    """Group + mode + per-account ACLs, like Chrome: only permitted accounts can run the tools."""
    settings = _settings(db_path)
    globally_on = settings.get('platform_tlsclient_enabled', '0') != '0'
    bins = [b['path'] for b in discover_tls_binaries(db_path) if b['usable']]
    targets = sorted({os.path.realpath(b) for b in bins} | set(b for b in bins if not os.path.islink(b)))
    users = _users(collector)
    synced = []
    if os.name != 'nt':
        try:
            import grp
            group_id: Optional[int] = grp.getgrnam(TLS_GROUP).gr_gid
        except (ImportError, KeyError):
            subprocess.run(['groupadd', '-f', TLS_GROUP], capture_output=True, timeout=10)
            group_id = None
        mode = 0o750 if globally_on else 0o700
        for b in targets:
            try:
                info = os.stat(b)
                if group_id is None or info.st_gid != group_id:
                    subprocess.run(['chgrp', TLS_GROUP, b], capture_output=True, timeout=10)
                if (info.st_mode & 0o7777) != mode:
                    os.chmod(b, mode)
            except OSError:
                pass
    # This runs every drift check (5 min). Only entries that differ are changed:
    # unconditionally it was one setfacl per account per tool file (~1,500
    # processes for 50 curl-impersonate files and 30 accounts).
    acls = {b: _acl_entries(b) for b in targets} if os.name != 'nt' else {}
    changed = 0
    for uname in sorted(users):
        allowed = globally_on and bool(pm.get_user_platform_permissions(db_path, uname).get(TLSCLIENT_KEY))
        if os.name != 'nt':
            uid = _uid_of(uname)
            for b in targets:
                if not _acl_needs_change(acls.get(b), uid, allowed):
                    continue
                subprocess.run(['setfacl', '-m' if allowed else '-x', f'u:{uname}:rx' if allowed else f'u:{uname}', b],
                               capture_output=True, timeout=10)
                changed += 1
        synced.append({'username': uname, 'allowed': allowed})
    return {'success': True, 'globally_enabled': globally_on, 'binaries': targets, 'users': synced, 'aclChanges': changed}


def tls_health(db_path: str) -> List[Dict[str, Any]]:
    out = []
    for b in discover_tls_binaries(db_path):
        row = dict(b)
        if b['usable'] and os.name != 'nt':
            st = os.stat(b['path'])
            row['mode'] = oct(st.st_mode & 0o777)
            ok, ver = _first_line([b['path'], '--version'])
            if not ok and b['kind'] == 'utls':
                ok, ver = _first_line([b['path'], '-version'])
            row.update(runs=ok, version=ver)
        elif os.name == 'nt':
            row.update(mode='0o750', runs=True, version='curl 8.x (simulated)')
        out.append(row)
    return out


def _detect_tls_arch() -> str:
    import platform
    m = (platform.machine() or '').lower()
    if m in ('x86_64', 'amd64'):
        return 'x86_64'
    if m in ('aarch64', 'arm64'):
        return 'aarch64'
    if m.startswith('armv7') or m == 'armhf':
        return 'armv7'
    return m or 'x86_64'


def _managed_tls_files(db_path: str) -> List[str]:
    raw = _settings(db_path).get('platform_tlsclient_managed_files', '')
    if not raw:
        return []
    try:
        data = json.loads(raw)
        return [str(x) for x in data if isinstance(x, str) and x] if isinstance(data, list) else []
    except Exception:
        return []


def _resolve_tlsclient_download(source_url: str = '') -> Tuple[str, str, str]:
    """Return (download_url, version_label, asset_name) dynamically from custom URL or GitHub latest release."""
    import urllib.request
    src = (source_url or '').strip()
    if src:
        if not re.match(r'^https://[^\s\'"<>]+$', src, re.IGNORECASE):
            raise ValueError('Source URL must be a valid https:// URL (plain http cannot be verified in transit).')
        name = src.rstrip('/').split('/')[-1].split('?')[0] or 'custom-tls-client'
        return src, 'custom', name

    arch = _detect_tls_arch()
    arch_tokens = {
        'x86_64': ('x86_64', 'amd64'),
        'aarch64': ('aarch64', 'arm64'),
        'armv7': ('armv7', 'armhf'),
    }.get(arch, (arch,))
    repos = (
        'lexiforest/curl-impersonate',
        'lwthiker/curl-impersonate',
    )
    last_err = 'No release found'
    for repo in repos:
        api_url = f'https://api.github.com/repos/{repo}/releases/latest'
        req = urllib.request.Request(api_url, headers={'User-Agent': 'UniSelv-Resource-Manager/1.0', 'Accept': 'application/vnd.github+json'})
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                rel = json.loads(resp.read().decode('utf-8', 'replace'))
        except Exception as e:
            last_err = str(e)
            continue
        tag = str(rel.get('tag_name') or 'latest')
        assets = rel.get('assets') or []
        candidates = []
        for a in assets:
            aname = str(a.get('name') or '')
            dl = str(a.get('browser_download_url') or '')
            low = aname.lower()
            if not dl or 'linux' not in low:
                continue
            if not (low.endswith('.tar.gz') or low.endswith('.tgz') or low.endswith('.tar.xz')):
                continue
            if any(skip in low for skip in ('.sha256', '.sig', '.asc', 'libcurl-impersonate')):
                continue
            if any(tok in low for tok in arch_tokens):
                score = (0 if 'gnu' in low else 1, 0 if 'chrome' in low else 1)
                candidates.append((score, dl, tag, aname))
        if candidates:
            candidates.sort(key=lambda x: x[0])
            _, dl, tag, aname = candidates[0]
            return dl, f'{repo}@{tag}', aname
    raise RuntimeError(f'Could not resolve a Linux {arch} curl-impersonate release automatically ({last_err}). Provide a custom release URL.')


def _ensure_tls_group() -> None:
    if os.name == 'nt':
        return
    subprocess.run(['groupadd', '-f', TLS_GROUP], capture_output=True, text=True, timeout=10)


def _safe_extract_tar(archive_path: str, dest_dir: str) -> None:
    import tarfile
    dest_abs = os.path.abspath(dest_dir)
    with tarfile.open(archive_path, 'r:*') as tf:
        for member in tf.getmembers():
            target = os.path.abspath(os.path.join(dest_abs, member.name))
            if not (target == dest_abs or target.startswith(dest_abs + os.sep)):
                raise ValueError(f'Unsafe archive member path: {member.name}')
            if member.issym() or member.islnk():
                link_target = os.path.abspath(os.path.join(os.path.dirname(target), member.linkname)) if not os.path.isabs(member.linkname) else os.path.abspath(member.linkname)
                if not (link_target == dest_abs or link_target.startswith(dest_abs + os.sep)):
                    raise ValueError(f'Unsafe archive symlink target: {member.linkname}')
        if hasattr(tarfile, 'data_filter'):
            tf.extractall(dest_abs, filter='data')  # No device nodes, setuid bits or absolute links.
        else:
            tf.extractall(dest_abs)


TLS_MAX_DOWNLOAD_BYTES = 300 * 1024 * 1024
TLS_CHECKSUM_FILES = ('{asset}.sha256', '{asset}.sha256sum', 'sha256sums.txt', 'SHA256SUMS', 'SHA256SUMS.txt', 'checksums.txt')
SHA256_RE = re.compile(r'^[0-9a-f]{64}$')


def _normalize_sha256(value: Any) -> str:
    text = str(value or '').strip().lower()
    if text.startswith('sha256:'):
        text = text[7:].strip()
    if text and not SHA256_RE.match(text):
        raise ValueError('SHA-256 must be 64 hexadecimal characters.')
    return text


def _parse_checksum_text(text: str, asset_name: str) -> str:
    """Find the SHA-256 for asset_name in a sha256sum-style or single-hash file."""
    single = []
    for line in text.splitlines():
        parts = line.strip().replace('*', ' ').split()
        hashes = [p.lower() for p in parts if SHA256_RE.match(p.lower())]
        if not hashes:
            continue
        names = [os.path.basename(p) for p in parts if not SHA256_RE.match(p.lower())]
        if asset_name in names:
            return hashes[0]
        if not names:
            single.append(hashes[0])
    return single[0] if len(single) == 1 else ''


def _published_tls_sha256(dl_url: str, asset_name: str) -> Tuple[str, str]:
    """Best effort: a checksum file published next to a GitHub release asset."""
    import urllib.request
    match = re.match(r'^(https://github\.com/[^/]+/[^/]+/releases/download/[^/]+/)[^/]+$', dl_url)
    if not match:
        return '', ''
    for pattern in TLS_CHECKSUM_FILES:
        name = pattern.format(asset=asset_name)
        req = urllib.request.Request(match.group(1) + name, headers={'User-Agent': 'UniSelv-Resource-Manager/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                text = resp.read(256 * 1024).decode('utf-8', 'replace')
        except Exception:
            continue
        found = _parse_checksum_text(text, asset_name)
        if found:
            return found, name
    return '', ''


def _download_limited(url: str, path: str, limit: int = TLS_MAX_DOWNLOAD_BYTES) -> str:
    """Download over HTTPS into path with a size cap; return the SHA-256 hex digest."""
    import hashlib
    import urllib.request
    digest = hashlib.sha256()
    total = 0
    req = urllib.request.Request(url, headers={'User-Agent': 'UniSelv-Resource-Manager/1.0'})
    with urllib.request.urlopen(req, timeout=90) as resp, open(path, 'wb') as fh:
        final = str(getattr(resp, 'geturl', lambda: url)() or url)
        if not final.lower().startswith('https://'):
            raise ValueError('Download was redirected away from HTTPS.')
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > limit:
                raise ValueError(f'Download is larger than {limit // (1024 * 1024)} MiB.')
            digest.update(chunk)
            fh.write(chunk)
    return digest.hexdigest()


def _tls_link_is_ours(link_path: str, install_root: str, managed: List[str]) -> bool:
    if link_path in managed:
        return True
    try:
        target = os.readlink(link_path)
    except OSError:
        return False
    target = os.path.abspath(os.path.join(os.path.dirname(link_path), target))
    root = os.path.abspath(install_root)
    return target == root or target.startswith(root + os.sep)


def install_tlsclient_tools(collector: Any, db_path: str, actor: str, source_url: Optional[str] = None,
                            install_root: str = '/opt/curl-impersonate',
                            bin_dir: str = '/usr/local/bin', sha256: Optional[str] = None) -> Dict[str, Any]:
    """Download, verify and atomically install TLS client tools.

    * HTTPS only, size-capped download, SHA-256 computed while downloading.
    * Verified against the admin's pinned SHA-256, else a checksum file published
      with the GitHub release; a mismatch aborts before anything changes.
    * The new tree is prepared in a staging directory next to install_root and
      swapped in with renames, so tools in use (e.g. curl_chrome154) never
      disappear mid-update; a failed swap restores the previous version.
    * Only links that already point into install_root (or that the plugin made)
      are replaced; links of other software in bin_dir are left alone.
    """
    import shutil
    import tempfile

    try:
        if sha256 is not None:
            pinned = _normalize_sha256(sha256)
            _save_setting(db_path, 'platform_tlsclient_sha256', pinned)
        else:
            pinned = _normalize_sha256(_settings(db_path).get('platform_tlsclient_sha256', ''))
    except ValueError as e:
        return {'success': False, 'error': str(e)}

    if source_url is not None:
        src = str(source_url).strip()
        _save_setting(db_path, 'platform_tlsclient_source_url', src)
    else:
        src = _settings(db_path).get('platform_tlsclient_source_url', '')

    try:
        dl_url, version_label, asset_name = _resolve_tlsclient_download(src)
    except Exception as e:
        return {'success': False, 'error': str(e)}

    if os.name == 'nt':
        _save_setting(db_path, 'platform_tlsclient_installed_version', version_label)
        _save_setting(db_path, 'platform_tlsclient_managed_files', json.dumps([f'{bin_dir}/curl_chrome131', install_root]))
        _save_setting(db_path, 'platform_tlsclient_enabled', '1')
        pm._record_audit(db_path, actor, 'install_tlsclient_tools', 'server', {'version': version_label, 'url': dl_url})
        out = get_admin_tlsclient(collector, db_path)
        out.update({'message': f'Installed {version_label} ({asset_name}) [simulated on Windows].', 'download_url': dl_url})
        return out

    install_root = os.path.abspath(install_root)
    parent = os.path.dirname(install_root)
    previous_managed = _managed_tls_files(db_path)
    tmp_dir = tempfile.mkdtemp(prefix='uniselv-tls-')
    stage = f'{install_root}.new-{os.getpid()}'
    backup = f'{install_root}.old-{os.getpid()}'
    swapped = False
    try:
        dl_path = os.path.join(tmp_dir, os.path.basename(asset_name) or 'download')
        actual = _download_limited(dl_url, dl_path)
        expected, source = (pinned, 'pinned') if pinned else _published_tls_sha256(dl_url, asset_name)
        if expected and actual != expected:
            raise ValueError(f'SHA-256 mismatch ({source}): expected {expected}, downloaded {actual}. Nothing was changed.')
        verification = 'pinned' if pinned else ('release:' + source if expected else 'unverified')

        low = asset_name.lower()
        extract_dir = os.path.join(tmp_dir, 'extracted')
        os.makedirs(extract_dir, exist_ok=True)
        if low.endswith(('.tar.gz', '.tgz', '.tar.xz', '.txz', '.tar.bz2')):
            _safe_extract_tar(dl_path, extract_dir)
        else:
            shutil.copy2(dl_path, os.path.join(extract_dir, os.path.basename(asset_name)))

        _ensure_tls_group()
        try:
            import grp as _grp
            gid = _grp.getgrnam(TLS_GROUP).gr_gid
        except Exception:
            gid = 0

        os.makedirs(parent, mode=0o755, exist_ok=True)
        for leftover in (stage, backup):
            if os.path.lexists(leftover):
                shutil.rmtree(leftover, ignore_errors=True)
        os.makedirs(stage, mode=0o755)
        as_root = os.geteuid() == 0
        if as_root:
            os.chown(stage, 0, gid)
        entries = os.listdir(extract_dir)
        src_tree = os.path.join(extract_dir, entries[0]) if len(entries) == 1 and os.path.isdir(os.path.join(extract_dir, entries[0])) else extract_dir
        tools = 0
        for root_p, dirs, files in os.walk(src_tree):
            rel = os.path.relpath(root_p, src_tree)
            dst_dir = stage if rel == '.' else os.path.join(stage, rel)
            os.makedirs(dst_dir, mode=0o755, exist_ok=True)
            if as_root:
                os.chown(dst_dir, 0, gid)
            for fname in files:
                sfile = os.path.join(root_p, fname)
                dfile = os.path.join(dst_dir, fname)
                if os.path.islink(sfile):
                    os.symlink(os.readlink(sfile), dfile)
                    continue
                shutil.copy2(sfile, dfile)
                is_exec = os.access(sfile, os.X_OK) or bool(TLS_NAME_RE.match(fname))
                if as_root:
                    os.chown(dfile, 0, gid)
                os.chmod(dfile, 0o750 if is_exec else 0o644)
                tools += int(bool(TLS_NAME_RE.match(fname)) and is_exec)
        if not tools:
            raise ValueError('The download contains no curl-impersonate style tools (curl_chrome*, curl_firefox*, ...).')

        # Swap: two renames on one filesystem. Paths of running tools stay valid.
        if os.path.lexists(install_root):
            os.rename(install_root, backup)
        os.rename(stage, install_root)
        swapped = True

        os.makedirs(bin_dir, exist_ok=True)
        managed: List[str] = []
        linked_count = 0
        for root_p, _, files in os.walk(install_root):
            for fname in sorted(files):
                if not TLS_NAME_RE.match(fname):
                    continue
                fpath = os.path.join(root_p, fname)
                if not os.path.isfile(fpath) or not os.access(fpath, os.X_OK):
                    continue
                link_path = os.path.join(bin_dir, fname)
                if os.path.islink(link_path):
                    if not _tls_link_is_ours(link_path, install_root, previous_managed):
                        continue  # Another package owns this name.
                    if os.path.realpath(link_path) == os.path.realpath(fpath):
                        managed.append(link_path)
                        continue
                    temp_link = f'{link_path}.uniselv-new'
                    if os.path.lexists(temp_link):
                        os.unlink(temp_link)
                    os.symlink(fpath, temp_link)
                    os.replace(temp_link, link_path)
                elif os.path.lexists(link_path):
                    continue  # A real file of another package: never overwritten.
                else:
                    os.symlink(fpath, link_path)
                managed.append(link_path)
                linked_count += 1
        # Links from the previous version whose tool no longer exists.
        for old in previous_managed:
            if old in managed or not old.startswith(bin_dir.rstrip('/') + '/'):
                continue
            if os.path.islink(old) and _tls_link_is_ours(old, install_root, []) and not os.path.exists(old):
                os.unlink(old)
        managed.append(install_root)
        if os.path.lexists(backup):
            shutil.rmtree(backup, ignore_errors=True)

        _save_setting(db_path, 'platform_tlsclient_managed_files', json.dumps(managed))
        _save_setting(db_path, 'platform_tlsclient_installed_version', version_label)
        _save_setting(db_path, 'platform_tlsclient_installed_sha256', actual)
        _save_setting(db_path, 'platform_tlsclient_checksum', verification)
        _save_setting(db_path, 'platform_tlsclient_enabled', '1')
        pm._record_audit(db_path, actor, 'install_tlsclient_tools', 'server',
                         {'version': version_label, 'url': dl_url, 'linked': linked_count,
                          'sha256': actual, 'checksum': verification})
        sync_tls_permissions(collector, db_path)
        out = get_admin_tlsclient(collector, db_path)
        note = '' if expected else ' No published checksum was found; pin a SHA-256 to verify future updates.'
        out.update({'message': f'Installed {version_label} ({len(managed) - 1} tool(s) linked, checksum: {verification}).{note}',
                    'download_url': dl_url})
        return out
    except Exception as e:
        if swapped and os.path.lexists(backup):
            try:
                failed = f'{install_root}.failed-{os.getpid()}'
                os.rename(install_root, failed)
                os.rename(backup, install_root)
                shutil.rmtree(failed, ignore_errors=True)
            except OSError:
                pass
        return {'success': False, 'error': f'TLS client install failed: {e}'}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        if os.path.lexists(stage):
            shutil.rmtree(stage, ignore_errors=True)


def uninstall_tlsclient_tools(collector: Any, db_path: str, actor: str) -> Dict[str, Any]:
    """Remove plugin-managed TLS client binaries and revoke permissions."""
    import shutil
    managed = _managed_tls_files(db_path)
    removed = 0
    if os.name != 'nt':
        for path in managed:
            if not (path.startswith('/usr/local/bin/') or path.startswith('/opt/curl-impersonate')):
                continue
            try:
                if os.path.islink(path) or os.path.isfile(path):
                    os.unlink(path)
                    removed += 1
                elif os.path.isdir(path):
                    shutil.rmtree(path, ignore_errors=True)
                    removed += 1
            except Exception:
                pass
        # Only a tree the plugin installed itself is removed (a manual install stays).
        if '/opt/curl-impersonate' in managed and os.path.isdir('/opt/curl-impersonate'):
            shutil.rmtree('/opt/curl-impersonate', ignore_errors=True)
    _save_setting(db_path, 'platform_tlsclient_managed_files', '[]')
    _save_setting(db_path, 'platform_tlsclient_installed_version', '')
    _save_setting(db_path, 'platform_tlsclient_enabled', '0')
    pm._record_audit(db_path, actor, 'uninstall_tlsclient_tools', 'server', {'removed': removed})
    sync_tls_permissions(collector, db_path)
    out = get_admin_tlsclient(collector, db_path)
    out['message'] = 'Plugin-managed TLS client tools removed.'
    return out


def get_admin_tlsclient(collector: Any, db_path: str) -> Dict[str, Any]:
    settings = _settings(db_path)
    globally_on = settings.get('platform_tlsclient_enabled', '0') != '0'
    users = _users(collector)
    matrix = []
    for uname in sorted(users):
        granted = bool(pm.get_user_platform_grants(db_path, uname).get(TLSCLIENT_KEY))
        user_on = bool(pm.get_user_platform_permissions(db_path, uname).get(TLSCLIENT_KEY))
        matrix.append({'username': uname, 'plan_name': (users[uname] or {}).get('plan_name') or '',
                       'granted': granted, 'user_enabled': user_on, 'effective_allowed': globally_on and user_on})
    managed = _managed_tls_files(db_path)
    return {'success': True, 'globally_enabled': globally_on, 'custom_paths': _custom_tls_paths(db_path),
            'managed_installed': bool(managed),
            'installed_version': settings.get('platform_tlsclient_installed_version', ''),
            'source_url': settings.get('platform_tlsclient_source_url', ''),
            'pinned_sha256': settings.get('platform_tlsclient_sha256', ''),
            'installed_sha256': settings.get('platform_tlsclient_installed_sha256', ''),
            'checksum': settings.get('platform_tlsclient_checksum', ''),
            'detected_arch': _detect_tls_arch(),
            'binaries': tls_health(db_path), 'user_matrix': matrix}


def set_tlsclient_global(collector: Any, db_path: str, actor: str, enabled: bool) -> Dict[str, Any]:
    _save_setting(db_path, 'platform_tlsclient_enabled', '1' if enabled else '0')
    pm._record_audit(db_path, actor, 'set_tlsclient_global_toggle', 'server', {'enabled': enabled})
    sync_tls_permissions(collector, db_path)
    return get_admin_tlsclient(collector, db_path)


def save_tlsclient_paths(collector: Any, db_path: str, actor: str, paths: Any) -> Dict[str, Any]:
    items = paths if isinstance(paths, list) else re.split(r'[,\n]', str(paths or ''))
    clean, rejected = [], []
    for p in (str(x).strip() for x in items):
        if not p:
            continue
        ok, why = _vet_binary(p)
        (clean if ok else rejected).append(p if ok else f'{p}: {why}')
    _save_setting(db_path, 'platform_tlsclient_paths', ','.join(clean[:20]))
    pm._record_audit(db_path, actor, 'save_tlsclient_paths', 'server', {'paths': clean, 'rejected': rejected})
    sync_tls_permissions(collector, db_path)
    out = get_admin_tlsclient(collector, db_path)
    out['rejected'] = rejected
    return out


def get_user_tlsclient(collector: Any, db_path: str, username: str) -> Dict[str, Any]:
    settings = _settings(db_path)
    globally_on = settings.get('platform_tlsclient_enabled', '0') != '0'
    granted = bool(pm.get_user_platform_grants(db_path, username).get(TLSCLIENT_KEY))
    effective = globally_on and bool(pm.get_user_platform_permissions(db_path, username).get(TLSCLIENT_KEY))
    bins = [b for b in discover_tls_binaries(db_path) if b['usable']] if effective else []
    default = next((b['path'] for b in bins if b['name'].startswith('curl_chrome')), bins[0]['path'] if bins else '')
    return {'success': True, 'globally_enabled': globally_on, 'account_permitted': granted,
            'effective_allowed': effective,
            'note': '' if effective else _deny_message(db_path, username, TLSCLIENT_KEY, 'TLS client tools', globally_on),
            'binaries': [{'path': b['path'], 'name': b['name'], 'kind': b['kind']} for b in bins],
            'default_path': default}


def test_tlsclient(collector: Any, db_path: str, username: str, path: str = '', is_admin: bool = False) -> Dict[str, Any]:
    """Run one binary as the account (or root for the admin check) against a public trace URL."""
    info = get_user_tlsclient(collector, db_path, username) if not is_admin else None
    if info is not None and not info['effective_allowed']:
        return {'success': False, 'error': info['note']}
    usable = [b['path'] for b in discover_tls_binaries(db_path) if b['usable']]
    path = path or (info['default_path'] if info else (usable[0] if usable else ''))
    if not path or path not in usable:
        return {'success': False, 'error': 'No usable TLS client tool found on this server.'}
    if os.name == 'nt':
        return {'success': True, 'path': path, 'output': 'tls=TLSv1.3\nhttp=http/2', 'duration_sec': 0.2}
    is_curl = os.path.basename(path).startswith('curl')
    args = [path, '-s', '--max-time', '12', TLS_TEST_URL] if is_curl else [path, TLS_TEST_URL]
    cmd = args if is_admin and username in ('', 'root') else pm.account_exec_argv(username, args)
    t0 = time.time()
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
    except subprocess.TimeoutExpired:
        return {'success': False, 'path': path, 'error': 'Timed out after 20 s'}
    out = (r.stdout or '').strip()
    fields = dict(ln.split('=', 1) for ln in out.splitlines() if '=' in ln)
    ok = r.returncode == 0 and 'tls' in fields
    return {'success': ok, 'path': path, 'duration_sec': round(time.time() - t0, 2),
            'tls': fields.get('tls', ''), 'http': fields.get('http', ''),
            'output': '\n'.join(f'{k}={fields[k]}' for k in ('tls', 'http', 'loc') if k in fields) or out[:300],
            'error': '' if ok else ((r.stderr or out or f'exit {r.returncode}').strip()[:300])}


# ---------------------------------------------------------------------------
# PHP 8.5 / OpenSSL readiness
# ---------------------------------------------------------------------------

def _ver_tuple(text: str) -> Tuple[int, ...]:
    m = re.search(r'(\d+)\.(\d+)(?:\.(\d+))?', text or '')
    return tuple(int(x or 0) for x in m.groups()) if m else ()


def php85_openssl_readiness() -> Dict[str, Any]:
    php = pathlib.Path('/usr/local/apps/php85/bin/php')
    entry: Dict[str, Any] = {'key': 'php85', 'label': 'PHP 8.5 + OpenSSL 3.5', 'install_target': '',
                             'php_path': str(php), 'installed': False, 'runtime_active': False,
                             'global_enabled': True, 'missing': []}
    if os.name == 'nt':
        entry.update(installed=True, runtime_active=True, php_version='8.5.0', web_openssl='OpenSSL 3.5.0',
                     cli_openssl='OpenSSL 3.0.13', modern_curl_installed=False, curl_version='7.87.0',
                     summary='PHP 8.5.0 · web: OpenSSL 3.5.0 · CLI: OpenSSL 3.0.13 · cURL: 7.87.0')
        return entry
    if not php.is_file():
        entry.update(missing=['php85'], summary='php85 is not installed (install it in Webuzo > Apps).')
        return entry
    probe = "echo PHP_VERSION,'|',OPENSSL_VERSION_TEXT,'|',(function_exists('curl_version')?curl_version()['ssl_version']:''),'|',(function_exists('curl_version')?curl_version()['version']:'');"

    def run(env=None):
        try:
            r = subprocess.run([str(php), '-r', probe], capture_output=True, text=True, timeout=20, env=env)
            parts = (r.stdout or '').strip().split('|')
            return parts if len(parts) == 4 else None
        except Exception:
            return None

    plain = run()
    web = None
    cbuilds = []
    try:
        import openssl_runtime as osr
        builds = osr.candidate_builds()
        cbuilds = osr.candidate_curl_builds()
        if builds:
            env = dict(os.environ)
            env.update(osr.preload_env(builds[0], cbuilds[0] if cbuilds else None))
            web = run(env)
            entry['openssl_build'] = str(builds[0])
            if cbuilds:
                entry['curl_build'] = str(cbuilds[0])
    except Exception:
        web = None
    if not plain:
        entry.update(installed=True, missing=['php85-cli'], summary='php85 is installed but did not run.')
        return entry
    entry['installed'] = True
    entry['php_version'] = plain[0]
    entry['cli_openssl'] = plain[2] or plain[1]
    web_ssl = (web[2] or web[1]) if web else ''
    entry['web_openssl'] = web_ssl or entry['cli_openssl']
    entry['modern_curl_installed'] = bool(cbuilds)
    entry['curl_version'] = (web[3] if web and web[3] else plain[3]) or ''
    best = max(_ver_tuple(entry['web_openssl']), _ver_tuple(entry['cli_openssl']))
    entry['runtime_active'] = best >= (3, 5)
    if not entry['runtime_active']:
        entry['missing'] = ['openssl-3.5']
    cli_ok = _ver_tuple(entry['cli_openssl']) >= (3, 5)
    curl_note = f" · cURL: {entry['curl_version']}" if entry['curl_version'] else ''
    entry['summary'] = (f"PHP {plain[0]} · web: {entry['web_openssl']} · CLI: {entry['cli_openssl']}{curl_note}"
                        + ('' if cli_ok or not entry['runtime_active'] else
                           ' (CLI jobs such as queue workers use the system OpenSSL)'))
    return entry


# ---------------------------------------------------------------------------
# Multi-OpenSSL Manager (per-account / per-PHP-version selection)
# ---------------------------------------------------------------------------

def _openssl_php_list() -> List[str]:
    if os.name == 'nt':
        return ['php81', 'php82', 'php84', 'php85']
    import openssl_runtime as osr
    return osr.php_versions()


def get_admin_openssl_manager(collector: Any, db_path: str) -> Dict[str, Any]:
    import openssl_runtime as osr
    import tuning
    builds = [b.name for b in osr.candidate_builds()]
    if os.name == 'nt' and not builds:
        builds = ['3.5.10']
    cbuilds = osr.candidate_curl_builds()
    mode = tuning.get('openssl_runtime_mode', db_path)
    default_vers = tuning.get('openssl_php_versions', db_path)
    php_vers = _openssl_php_list()
    overrides = osr.load_unit_overrides(db_path)
    users = _users(collector)
    accounts = []
    for uname in sorted(users):
        accounts.append({
            'username': uname,
            'domains': user_domains(uname),
            'overrides': {pv: overrides.get(f'{pv}:{uname}', 'default') for pv in php_vers},
        })
    return {
        'success': True,
        'mode': mode,
        'server_default_versions': default_vers,
        'available_builds': builds,
        'modern_curl_installed': bool(cbuilds),
        'php_versions': php_vers,
        'accounts': accounts,
    }


def get_user_openssl_manager(collector: Any, db_path: str, username: str) -> Dict[str, Any]:
    import openssl_runtime as osr
    import tuning
    builds = [b.name for b in osr.candidate_builds()]
    if os.name == 'nt' and not builds:
        builds = ['3.5.10']
    cbuilds = osr.candidate_curl_builds()
    mode = tuning.get('openssl_runtime_mode', db_path)
    default_vers = tuning.get('openssl_php_versions', db_path)
    php_vers = _openssl_php_list()
    overrides = osr.load_unit_overrides(db_path)
    return {
        'success': True,
        'username': username,
        'domains': user_domains(username),
        'mode': mode,
        'server_default_versions': default_vers,
        'available_builds': builds,
        'modern_curl_installed': bool(cbuilds),
        'php_versions': php_vers,
        'overrides': {pv: overrides.get(f'{pv}:{username}', 'default') for pv in php_vers},
    }


def set_openssl_unit_override(collector: Any, db_path: str, actor: str, username: str,
                              php_version: str, target: str, is_admin: bool = False) -> Dict[str, Any]:
    import openssl_runtime as osr
    if not is_admin and actor != username:
        return {'success': False, 'error': 'Permission denied', 'status_code': 403}
    tgt = str(target or 'default').strip()
    try:
        if os.name != 'nt':
            osr.apply_unit_override(username, php_version, tgt, restart=True)
        else:
            if not re.fullmatch(r'[a-z_][a-z0-9_-]*', str(username or '')):
                raise ValueError('Invalid username')
            if not re.fullmatch(r'php\d{2,3}', str(php_version or '')):
                raise ValueError('Invalid PHP version')
            if tgt not in ('default', 'system', '3.5.10') and tgt not in [b.name for b in osr.candidate_builds()]:
                raise ValueError(f'OpenSSL build {tgt} not found')
    except ValueError as e:
        return {'success': False, 'error': str(e), 'status_code': 400}

    overrides = osr.load_unit_overrides(db_path)
    key = f'{php_version}:{username}'
    if tgt == 'default':
        overrides.pop(key, None)
    else:
        overrides[key] = tgt
    _save_setting(db_path, 'openssl_unit_overrides', json.dumps(overrides))
    pm._record_audit(db_path, actor, 'set_openssl_unit_override', username, {'php_version': php_version, 'target': tgt})
    res = get_admin_openssl_manager(collector, db_path) if is_admin else get_user_openssl_manager(collector, db_path, username)
    res['message'] = f'OpenSSL for {username} ({php_version}) set to {tgt}.'
    return res
