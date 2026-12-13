"""PHP syntax of the plugin: `php -l` every PHP file with the PHP that really runs it.

* plugin pages run inside the Webuzo panel (emps PHP, 7.4 on current servers)
* agent/laravel_probe.php runs with the hosting account's PHP 8.x

Inline HTML inside PHP single-quoted strings is easy to break (e.g. an onclick
with 'quotes'); this catches it before a deploy takes the panel down. Skipped
where no matching PHP binary exists (set RESMAN_PANEL_PHP / RESMAN_APP_PHP).
"""
import _resman_test_support  # noqa: F401  (refuses to run as root)
import glob
import os
import pathlib
import shutil
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parent


def _first(*candidates):
    return next((p for p in candidates if p and os.path.isfile(p) and os.access(p, os.X_OK)), '')


PANEL_PHP = _first(os.environ.get('RESMAN_PANEL_PHP', ''), '/usr/local/emps/bin/php', shutil.which('php') or '')
APP_PHP = _first(os.environ.get('RESMAN_APP_PHP', ''), *sorted(glob.glob('/usr/local/apps/php8*/bin/php'), reverse=True))


class PhpSyntaxTests(unittest.TestCase):
    def lint(self, php, files):
        self.assertTrue(files)
        for path in files:
            result = subprocess.run([php, '-l', str(path)], capture_output=True, text=True, timeout=30)
            self.assertEqual(result.returncode, 0, f'{path.relative_to(ROOT)}: {result.stdout}{result.stderr}')

    @unittest.skipUnless(PANEL_PHP, 'no panel PHP binary found')
    def test_panel_pages_parse(self):
        self.lint(PANEL_PHP, sorted(list((ROOT / 'plugin').glob('*.php')) + list((ROOT / 'plugin' / 'views').glob('*.php'))))

    @unittest.skipUnless(APP_PHP, 'no PHP 8 binary found')
    def test_account_side_probes_parse(self):
        self.lint(APP_PHP, sorted((ROOT / 'agent').glob('*.php')))


if __name__ == '__main__':
    unittest.main()
