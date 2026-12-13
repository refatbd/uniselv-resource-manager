"""Tests for customer Feature Switches: a feature works only when the admin allows it AND the customer switched it on."""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import pathlib
import sqlite3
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

import feature_prefs
import platform_manager
import ipc_server as ipc_mod


def make_db():
    tmp = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
    tmp.close()
    conn = sqlite3.connect(tmp.name)
    conn.executescript("""
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE account_permissions (username TEXT, permission TEXT, granted INTEGER, updated_at INTEGER,
            updated_by TEXT DEFAULT 'admin', PRIMARY KEY(username, permission));
        CREATE TABLE role_permissions (role TEXT, permission TEXT, granted INTEGER, updated_at INTEGER, PRIMARY KEY(role, permission));
        CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp INTEGER, actor TEXT, action TEXT,
            target_account TEXT, details_json TEXT);
    """)
    conn.commit()
    conn.close()
    return tmp.name


def grant(db, user, perm, value=1):
    conn = sqlite3.connect(db)
    conn.execute("INSERT OR REPLACE INTO account_permissions (username, permission, granted, updated_at) VALUES (?, ?, ?, 0)",
                 (user, perm, value))
    conn.commit()
    conn.close()


class FeaturePrefsTests(unittest.TestCase):
    def setUp(self):
        self.db = make_db()

    def test_before_initialize_everything_counts_as_on(self):
        grant(self.db, 'alice', 'platform_warp')
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_warp'])

    def test_initialize_keeps_existing_grants_switched_on(self):
        grant(self.db, 'alice', 'platform_warp')
        grants_for = lambda u: platform_manager.get_user_platform_grants(self.db, u)
        res = feature_prefs.initialize(self.db, ['alice', 'bob'], grants_for)
        self.assertTrue(res['initialized'])
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_warp'])
        # Laravel queue is granted by default, so it stays on for both existing accounts.
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'bob')['platform_laravel_queue'])
        self.assertFalse(platform_manager.get_user_platform_permissions(self.db, 'bob')['platform_warp'])

    def test_new_grant_after_initialize_starts_off(self):
        feature_prefs.initialize(self.db, ['alice'], lambda u: platform_manager.get_user_platform_grants(self.db, u))
        grant(self.db, 'alice', 'platform_chrome')
        self.assertTrue(platform_manager.get_user_platform_grants(self.db, 'alice')['platform_chrome'])
        self.assertFalse(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_chrome'])
        feature_prefs.set_choice(self.db, 'alice', 'platform_chrome', True)
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_chrome'])

    def test_customer_switch_cannot_beat_admin_revoke(self):
        feature_prefs.initialize(self.db, ['alice'], lambda u: {})
        feature_prefs.set_choice(self.db, 'alice', 'platform_warp', True)
        self.assertFalse(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_warp'])

    def test_initialize_skips_empty_account_list(self):
        res = feature_prefs.initialize(self.db, [], lambda u: {})
        self.assertFalse(res['initialized'])
        grant(self.db, 'alice', 'platform_warp')
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_warp'])

    def test_unknown_feature_rejected(self):
        with self.assertRaises(ValueError):
            feature_prefs.set_choice(self.db, 'alice', 'root_shell', True)


class GrantNoticeTests(unittest.TestCase):
    def setUp(self):
        self.db = make_db()
        conn = sqlite3.connect(self.db)
        conn.execute("""CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, uid INTEGER,
            timestamp INTEGER, event_type TEXT, severity TEXT, message TEXT, details_json TEXT)""")
        conn.commit()
        conn.close()
        self.grants = lambda u: platform_manager.get_user_platform_grants(self.db, u)
        feature_prefs.initialize(self.db, ['alice'], self.grants)

    def events(self):
        conn = sqlite3.connect(self.db)
        try:
            return conn.execute("SELECT username, event_type, message FROM events").fetchall()
        finally:
            conn.close()

    def test_no_notice_for_existing_grants(self):
        self.assertEqual(feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants), 0)
        self.assertEqual(self.events(), [])

    def test_new_grant_sends_one_notice(self):
        grant(self.db, 'alice', 'platform_warp')
        self.assertEqual(feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants), 1)
        self.assertEqual(feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants), 0)
        user, kind, msg = self.events()[0]
        self.assertEqual((user, kind), ('alice', 'feature_available'))
        self.assertIn('Cloudflare WARP', msg)

    def test_regrant_after_revoke_notifies_again(self):
        grant(self.db, 'alice', 'platform_warp')
        feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants)
        grant(self.db, 'alice', 'platform_warp', 0)
        feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants)
        grant(self.db, 'alice', 'platform_warp', 1)
        self.assertEqual(feature_prefs.sync_grant_notices(self.db, ['alice'], self.grants), 1)


class IpcFeatureTests(unittest.TestCase):
    def setUp(self):
        self.db = make_db()
        collector = mock.MagicMock()
        collector.settings = {'enduser_allow_kill': True, 'enduser_allow_export': True, 'enduser_allow_db_trace': True}
        collector.get_webuzo_users.return_value = {'alice': {'uid': 1001}}
        self.h = ipc_mod.IpcRequestHandler.__new__(ipc_mod.IpcRequestHandler)
        self.h.db_path = self.db
        self.h.collector = collector
        self.h.get_db = lambda: self._conn()
        self.h.initialize_feature_prefs()

    def _conn(self):
        c = sqlite3.connect(self.db)
        c.row_factory = sqlite3.Row
        return c

    def test_enabling_not_allowed_feature_is_refused(self):
        res = self.h.action_save_enduser_feature('alice', 'alice', {'feature': 'platform_warp', 'enabled': '1'})
        self.assertFalse(res['success'])

    def test_customer_can_switch_off_panel_tool(self):
        self.assertTrue(self.h.enduser_can('alice', 'can_stop_processes'))
        with mock.patch.object(platform_manager, 'load_platform_settings', return_value={}):
            res = self.h.action_save_enduser_feature('alice', 'alice', {'feature': 'can_stop_processes', 'enabled': '0'})
        self.assertTrue(res['success'])
        self.assertFalse(self.h.enduser_can('alice', 'can_stop_processes'))
        row = next(r for r in res['features'] if r['key'] == 'can_stop_processes')
        self.assertTrue(row['allowed'])
        self.assertFalse(row['enabled'])

    def test_switching_platform_feature_runs_enforcement(self):
        grant(self.db, 'alice', 'platform_warp')
        with mock.patch.object(platform_manager, 'sync_warp_os_permissions', return_value={}) as sync, \
                mock.patch.object(platform_manager, 'enforce_platform_permissions', return_value={}) as enforce, \
                mock.patch.object(platform_manager, 'load_platform_settings', return_value={}):
            res = self.h.action_save_enduser_feature('alice', 'alice', {'feature': 'platform_warp', 'enabled': '1'})
        self.assertTrue(res['success'])
        sync.assert_called_once()
        enforce.assert_called_once()
        self.assertTrue(platform_manager.get_user_platform_permissions(self.db, 'alice')['platform_warp'])


class WarpUsageTests(unittest.TestCase):
    def test_ruleset_keeps_allow_rule_and_adds_counters(self):
        rules = platform_manager.build_warp_nftables_ruleset(40000, True, [1004])
        self.assertIn('meta skuid { 1004 } accept', rules)
        self.assertIn('comment "uniselv-conn-1004"', rules)
        self.assertEqual(platform_manager._parse_nft_allowed_skuid_set(rules, 40000), [1004])

    def test_parse_counters(self):
        out = (
            '\t\toifname "lo" tcp dport 40000 meta skuid 1004 tcp flags & (syn | ack) == syn counter packets 7 bytes 420 comment "uniselv-conn-1004"\n'
            '\t\toifname "lo" tcp dport 40000 meta skuid 1004 counter packets 90 bytes 51234 comment "uniselv-bytes-1004"\n')
        self.assertEqual(platform_manager.parse_warp_usage_counters(out), {1004: {'connections': 7, 'bytes_sent': 51234}})


if __name__ == '__main__':
    unittest.main()
