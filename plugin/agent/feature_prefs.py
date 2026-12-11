"""
Customer on/off switches for features the administrator allows.

A feature works for an account only when BOTH are true:
  1. the administrator allows it (account_permissions / role_permissions / global setting), and
  2. the customer has switched it on in their own panel.

Granting a feature never switches it on by itself. The one exception is the first run after
this module was installed: every feature an account could already use is switched on for it,
so nothing that was running stops (see initialize()).
"""
import sqlite3
import time
from typing import Any, Callable, Dict, Iterable, List, Optional

TABLE_SQL = """
CREATE TABLE IF NOT EXISTS account_feature_prefs (
    username TEXT NOT NULL,
    feature TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY(username, feature)
)
"""
INIT_USER = '*'
INIT_FEATURE = '__initialized__'

# Order is the order the customer sees. 'group' only sorts the list in the panel.
FEATURES: List[Dict[str, str]] = [
    {'key': 'platform_laravel_queue', 'group': 'apps', 'label': 'Laravel queue workers',
     'desc': 'Run Laravel queue:work background workers for your sites.'},
    {'key': 'platform_laravel_horizon', 'group': 'apps', 'label': 'Laravel Horizon',
     'desc': 'Run the Horizon dashboard and its Redis queue workers.'},
    {'key': 'platform_laravel_reverb', 'group': 'apps', 'label': 'Laravel Reverb (WebSockets)',
     'desc': 'Run a Reverb WebSocket server for live updates.'},
    {'key': 'platform_laravel_scheduler', 'group': 'apps', 'label': 'Laravel scheduler',
     'desc': 'Run schedule:run every minute for your Laravel apps.'},
    {'key': 'platform_supervisor', 'group': 'apps', 'label': 'Supervisor programs',
     'desc': 'Keep your own long-running programs alive with Supervisor.'},
    {'key': 'platform_chrome', 'group': 'apps', 'label': 'Headless Chrome',
     'desc': 'Use Google Chrome for PDFs, screenshots and Puppeteer. Turning it off stops running Chrome.'},
    {'key': 'platform_warp', 'group': 'apps', 'label': 'Cloudflare WARP proxy',
     'desc': 'Send outgoing requests through Cloudflare WARP at socks5h://127.0.0.1:40000.'},
    {'key': 'platform_wsrelay', 'group': 'apps', 'label': 'WebSocket Relay',
     'desc': 'Route a path on your domain (like /app) to your own app port, with WebSockets, through Apache.'},
    {'key': 'platform_tlsclient', 'group': 'apps', 'label': 'TLS client tools',
     'desc': 'Run the server\'s curl-impersonate / utls tools from your code.'},
    {'key': 'can_stop_processes', 'group': 'panel', 'label': 'Stop processes from this panel',
     'desc': 'Show the Stop button for your own running PHP and CLI processes.'},
    {'key': 'can_export_diagnostics', 'group': 'panel', 'label': 'Support report export',
     'desc': 'Allow downloading a diagnostics report to send to support.'},
    {'key': 'enduser_db_trace', 'group': 'panel', 'label': 'Database query details in snapshots',
     'desc': 'Record the running MySQL queries of your account when a snapshot is taken.'},
]
FEATURE_KEYS = tuple(f['key'] for f in FEATURES)


def _connect(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, timeout=10)
    conn.execute(TABLE_SQL)
    return conn


def is_initialized(db_path: str) -> bool:
    if not db_path:
        return False
    try:
        conn = _connect(db_path)
        try:
            row = conn.execute(
                'SELECT 1 FROM account_feature_prefs WHERE username = ? AND feature = ?',
                (INIT_USER, INIT_FEATURE)).fetchone()
            return row is not None
        finally:
            conn.close()
    except Exception:
        return False


def get_choices(db_path: str, username: str) -> Dict[str, bool]:
    """The customer's switches. Before initialize() has run every feature counts as on (old behaviour)."""
    out = {k: True for k in FEATURE_KEYS}
    if not db_path or not username:
        return out
    try:
        conn = _connect(db_path)
        try:
            initialized = conn.execute(
                'SELECT 1 FROM account_feature_prefs WHERE username = ? AND feature = ?',
                (INIT_USER, INIT_FEATURE)).fetchone() is not None
            if not initialized:
                return out
            out = {k: False for k in FEATURE_KEYS}
            for feature, enabled in conn.execute(
                    'SELECT feature, enabled FROM account_feature_prefs WHERE username = ?', (username,)):
                if feature in out:
                    out[feature] = bool(enabled)
        finally:
            conn.close()
    except Exception:
        return {k: True for k in FEATURE_KEYS}
    return out


def is_on(db_path: str, username: str, feature: str) -> bool:
    return get_choices(db_path, username).get(feature, True)


def set_choice(db_path: str, username: str, feature: str, enabled: bool) -> None:
    if feature not in FEATURE_KEYS:
        raise ValueError('Unknown feature')
    conn = _connect(db_path)
    try:
        conn.execute(
            """INSERT INTO account_feature_prefs (username, feature, enabled, updated_at) VALUES (?, ?, ?, ?)
               ON CONFLICT(username, feature) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at""",
            (username, feature, 1 if enabled else 0, int(time.time())))
        conn.commit()
    finally:
        conn.close()


def initialize(db_path: str, usernames: Iterable[str], grants_for: Callable[[str], Dict[str, bool]]) -> Dict[str, Any]:
    """
    One-time switch-over. Every feature an account can use today is switched on for it, so
    installing this changes nothing that already works. After this, a new grant starts off.
    Skipped (and retried next start) when the account list is empty, so a failed account scan
    can never switch everything off.
    """
    users = [u for u in usernames if u]
    if not db_path or not users or is_initialized(db_path):
        return {'initialized': is_initialized(db_path), 'switched_on': 0}
    now = int(time.time())
    rows = []
    for user in users:
        try:
            grants = grants_for(user)
        except Exception:
            grants = {}
        for key in FEATURE_KEYS:
            if grants.get(key):
                rows.append((user, key, 1, now))
                rows.append((user, SEEN_PREFIX + key, 1, now))
    conn = _connect(db_path)
    try:
        conn.executemany(
            """INSERT OR IGNORE INTO account_feature_prefs (username, feature, enabled, updated_at) VALUES (?, ?, ?, ?)""",
            rows)
        conn.execute(
            'INSERT OR IGNORE INTO account_feature_prefs (username, feature, enabled, updated_at) VALUES (?, ?, 1, ?)',
            (INIT_USER, INIT_FEATURE, now))
        conn.commit()
    finally:
        conn.close()
    return {'initialized': True, 'switched_on': len(rows) // 2, 'accounts': len(users)}


SEEN_PREFIX = 'seen:'


def sync_grant_notices(db_path: str, usernames: Iterable[str], grants_for: Callable[[str], Dict[str, bool]],
                       uid_for: Optional[Callable[[str], int]] = None) -> int:
    """
    Tell customers about newly granted features. A 'seen:<feature>' row remembers that the
    account was told; it is removed when the grant goes away, so a later re-grant is told again.
    A feature the customer already switched on needs no notice. Returns notices sent.
    """
    if not db_path or not is_initialized(db_path):
        return 0
    labels = {f['key']: f['label'] for f in FEATURES}
    sent = 0
    now = int(time.time())
    conn = _connect(db_path)
    try:
        for user in usernames:
            if not user:
                continue
            try:
                grants = grants_for(user)
            except Exception:
                continue
            rows = dict(conn.execute(
                'SELECT feature, enabled FROM account_feature_prefs WHERE username = ?', (user,)).fetchall())
            for key in FEATURE_KEYS:
                seen_key = SEEN_PREFIX + key
                if grants.get(key):
                    if seen_key in rows:
                        continue
                    conn.execute(
                        'INSERT OR IGNORE INTO account_feature_prefs (username, feature, enabled, updated_at) VALUES (?, ?, 1, ?)',
                        (user, seen_key, now))
                    if rows.get(key):
                        continue  # already switched on
                    try:
                        uid = int(uid_for(user)) if uid_for else 0
                    except Exception:
                        uid = 0
                    try:
                        conn.execute(
                            """INSERT INTO events (username, uid, timestamp, event_type, severity, message, details_json)
                               VALUES (?, ?, ?, 'feature_available', 'info', ?, ?)""",
                            (user, uid, now,
                             f'{labels[key]} is now available for your account. Turn it on in Feature Switches when you need it.',
                             '{"feature": "%s"}' % key))
                        sent += 1
                    except sqlite3.Error:
                        pass  # no events table (tests / fresh install): the seen row is still recorded
                elif seen_key in rows:
                    conn.execute('DELETE FROM account_feature_prefs WHERE username = ? AND feature = ?', (user, seen_key))
        conn.commit()
    finally:
        conn.close()
    return sent


def describe(grants: Dict[str, bool], choices: Dict[str, bool], blocked_reason: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
    """Rows for the customer panel."""
    blocked_reason = blocked_reason or {}
    rows = []
    for f in FEATURES:
        key = f['key']
        allowed = bool(grants.get(key))
        on = bool(choices.get(key))
        rows.append({
            **f,
            'allowed': allowed,
            'enabled': on,
            'active': allowed and on,
            'note': blocked_reason.get(key, '' if allowed else 'Not allowed by your hosting provider'),
        })
    return rows
