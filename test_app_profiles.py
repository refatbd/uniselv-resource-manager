"""Regression tests for Laravel site profiles and safe SQLite restores."""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import gzip
import json
import pathlib
import sqlite3
import tempfile
import unittest
from contextlib import closing
from unittest.mock import patch

import test_platform_manager  # Configure platform shims before loading the agent
import app_profiles as profiles
import profile_restore
import schema

class SiteProfileTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        self.db_path = str(self.root / 'agent.sqlite')
        schema.init_db(self.db_path)

    def test_schema_upgrade_is_repeatable(self):
        schema.init_db(self.db_path)
        with closing(sqlite3.connect(self.db_path)) as db:
            columns = {row[1] for row in db.execute('PRAGMA table_info(managed_app_services)')}
            self.assertTrue({'profile_managed', 'queue_connection'} <= columns)
            self.assertEqual(db.execute('SELECT count(*) FROM laravel_site_profiles').fetchone(), (0,))

    def test_domain_must_belong_to_the_session_account(self):
        with patch.object(profiles.pm, '_owns_webuzo_domain', side_effect=lambda user, domain: user == 'tenant' and domain == 'example.test'):
            self.assertEqual(profiles.domain_for('tenant', 'EXAMPLE.TEST'), 'example.test')
            with self.assertRaisesRegex(ValueError, 'does not belong'):
                profiles.domain_for('other', 'example.test')
            with self.assertRaisesRegex(ValueError, 'owned domain'):
                profiles.domain_for('tenant', 'example.test/other')

    def test_profile_settings_reject_injection_and_invalid_thresholds(self):
        with patch.object(profiles, 'project_for', return_value='/home/tenant/site'), \
             patch.object(profiles.pm, '_discover_available_php_branches', return_value=['php85']):
            params = {'app_path': '/home/tenant/site', 'php_branch': 'php85'}
            config = profiles.profile_config('tenant', params | {'alerts': '["queue"]', 'queue_connection': 'live-replies',
                                                                 'check_interval': '90', 'worker_cache_store': 'database',
                                                                 'worker_heartbeat_key': 'project.jobs:heartbeat'})
            self.assertEqual(config['alerts'], ['queue'])
            self.assertEqual(config['check_interval'], 90)
            self.assertEqual(config['worker_cache_store'], 'database')
            self.assertEqual(config['worker_heartbeat_key'], 'project.jobs:heartbeat')
            self.assertFalse(config['monitor'])
            for key, value in [('php_branch', 'php85;whoami'), ('queue_connection', 'database --verbose'),
                               ('queue_age', 0), ('backup_dir', '../../other'), ('alerts', '["unknown"]'),
                               ('check_interval', '29'), ('worker_heartbeat_key', 'bad key'), ('scheduler_cache_store', '../../cache')]:
                with self.subTest(key=key), self.assertRaises(ValueError):
                    profiles.profile_config('tenant', params | {key: value})

    def test_no_socket_connection_to_private_relay_addresses(self):
        with patch.object(profiles.socket, 'getaddrinfo', return_value=[(None, None, None, '', ('127.0.0.1', 443))]), \
             patch.object(profiles.socket, 'create_connection') as connect:
            self.assertEqual(profiles.public_upgrade('example.test', '/relay'), {'state': 'fail'})
            connect.assert_not_called()

    def test_websocket_retries_on_the_alternate_public_address_family(self):
        addresses = [(None, None, None, '', (ip, 443)) for ip in ('2606:4700::1', '127.0.0.1', '1.1.1.1')]
        with patch.object(profiles.socket, 'getaddrinfo', return_value=addresses), \
             patch.object(profiles, 'upgrade_at', side_effect=[TimeoutError(), {'state': 'pass', 'status': 101}]) as probe:
            self.assertEqual(profiles.public_upgrade('example.test', '/relay'), {'state': 'pass', 'status': 101})
            self.assertEqual([call.args[2] for call in probe.call_args_list], ['2606:4700::1', '1.1.1.1'])

    def test_background_check_respects_the_site_interval(self):
        with closing(profiles.connect(self.db_path)) as db, db:
            for domain, config in [('fast.test', {'monitor': True, 'check_interval': 30}),
                                   ('slow.test', {'monitor': True, 'check_interval': 120})]:
                db.execute('INSERT INTO laravel_site_profiles (username,domain,config_json,sampled_at,updated_at) VALUES(?,?,?,?,?)',
                           ('tenant', domain, json.dumps(config), 1000, 1000))
        with patch.object(profiles.time, 'time', return_value=1040), \
             patch.object(profiles, 'domain_for'), patch.object(profiles, 'sample') as sample:
            profiles.tick(self.db_path)
        self.assertEqual(sample.call_args.args[2], 'fast.test')

    def test_preview_token_detects_changed_configuration_and_unit(self):
        args = ('{}', {'workers': 1}, {'command': 'artisan queue:work', 'enabled': True})
        token = profiles.plan_token(*args, 'first')
        self.assertNotEqual(token, profiles.plan_token(*args, 'different'))
        self.assertNotEqual(token, profiles.plan_token('{}', {'workers': 2}, args[2], 'first'))

    def test_alerts_require_two_samples_follow_cooldown_and_recover(self):
        config = {'alerts': ['queue'], 'cooldown': 600}
        row = {'alert_json': '{}'}
        with closing(profiles.connect(self.db_path)) as db, db:
            for now in (1000, 1060, 1120, 1720):
                state = profiles.record_alerts(db, 'tenant', 'example.test', config, row, {'queue': 'Queue delay'}, now)
                row['alert_json'] = json.dumps(state)
            profiles.record_alerts(db, 'tenant', 'example.test', config, row, {}, 1780)
            self.assertEqual([r[0] for r in db.execute('SELECT event_type FROM events ORDER BY id')],
                             ['app_profile_alert', 'app_profile_alert', 'app_profile_recovery'])

    def test_sqlite_gzip_restore_checks_tables_and_preserves_the_backup(self):
        directory = self.root / 'backups'
        directory.mkdir()
        original = self.root / 'fixture.sqlite'
        with closing(sqlite3.connect(original)) as db, db:
            db.execute('CREATE TABLE migrations (version int)')
            db.execute('CREATE TABLE users (id int)')
        backup = directory / 'site.sqlite.gz'
        backup.write_bytes(gzip.compress(original.read_bytes()))
        digest = backup.read_bytes()
        report = profile_restore.drill(self.root, 'backups', ['users', 'migrations'])
        self.assertEqual(report['tables'], 2)
        with self.assertRaisesRegex(ValueError, 'Required tables missing'):
            profile_restore.drill(self.root, 'backups', ['orders'])
        self.assertEqual(backup.read_bytes(), digest)

    def test_database_backup_path_cannot_escape_the_application(self):
        outside = self.root.parent
        with self.assertRaisesRegex(ValueError, 'inside the application'):
            profile_restore.drill(self.root, str(outside), ['users'])

    def test_verified_start_failure_restores_previous_unit(self):
        unit = self.root / 'test-profile.service'
        unit.write_text('original', encoding='utf-8')
        with patch.object(profiles.pm, '_service_unit_path', return_value=unit), \
             patch.object(profiles.pm, '_query_systemd_unit', return_value={'active_state': 'active', 'enabled': True}), \
             patch.object(profiles.pm.subprocess, 'run') as systemctl:
            with self.assertRaisesRegex(OSError, 'not listening'):
                profiles.pm._apply_laravel_systemd_unit(unit.name, 'new', True, verify=lambda: self.raise_startup())
            self.assertEqual(unit.read_text(encoding='utf-8'), 'original')
            self.assertEqual(systemctl.call_args.args[0], ['systemctl', 'restart', unit.name])

    def raise_startup(self):
        raise OSError('not listening')

    def test_explicit_connection_is_separate_from_queue_selection(self):
        command = profiles.pm._build_laravel_exec_command('queue', '/php', 'jobs.qa', 1, 128, 0, 'live-replies')
        self.assertIn('queue:work live-replies --queue=jobs.qa', command)
        with self.assertRaises(ValueError):
            profiles.pm._build_laravel_exec_command('queue', '/php', 'jobs', 1, 128, 0, 'database --flag')

    def test_sql_restore_rejects_system_schema(self):
        with self.assertRaisesRegex(ValueError, 'non-system'):
            profile_restore.drill_sql(self.root, 'backups', ['users'], 'mysql')

    def test_sql_dump_is_selected_and_unpacked(self):
        directory = self.root / 'backups'
        directory.mkdir()
        backup = directory / 'site.sql.gz'
        statement = b'CREATE TABLE users (id INT PRIMARY KEY);'
        backup.write_bytes(gzip.compress(statement))
        (directory / 'wrong.sqlite').touch()
        source = profile_restore.backup_source(self.root, 'backups', ('.sql', '.sql.gz'), 'SQL')
        destination = self.root / 'restored.sql'
        self.assertGreater(profile_restore.unpack_backup(source, destination), 0)
        self.assertEqual(destination.read_bytes(), statement)
