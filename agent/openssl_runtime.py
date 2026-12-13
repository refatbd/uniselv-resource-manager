"""Serve customer PHP pools (and optionally Apache TLS) with a newer OpenSSL.

Webuzo's PHP 8.x, libcurl and Apache mod_ssl are linked with DT_RPATH to
/usr/local/apps/openssl-30, so LD_LIBRARY_PATH cannot override them. OpenSSL
keeps one ABI (libssl.so.3 / libcrypto.so.3) across every 3.x release, so a
newer 3.x build can be loaded first with LD_PRELOAD; the dynamic linker then
satisfies every later libssl.so.3 dependency with the preloaded copy.

Everything here is reversible and fail-safe:
* Nothing in /usr/local/apps or the system OpenSSL is modified.
* A build is used only after a real PHP process proves it loads, reports the
  expected version and completes a TLS handshake.
* systemd prefix drop-ins (``wpiso-fpm-phpXX-.service.d``) apply to every site
  pool of a version; pools pick the change up on their next (socket-activated)
  start, so no running site is restarted.
* If the build disappears or stops verifying, the drop-ins are removed again
  (self repair). A missing preload file is also ignored by ld.so, never fatal.
* PHP versions linked to another OpenSSL ABI (php74 uses 1.1) are skipped.
"""
import glob
import json
import os
import pathlib
import re
import subprocess
import time

ROOT = pathlib.Path('/usr/local/uniselv-openssl')
CURL_ROOT = pathlib.Path('/usr/local/uniselv-curl')
APPS = pathlib.Path('/usr/local/apps')
SYSTEMD = pathlib.Path('/etc/systemd/system')
STATE = pathlib.Path('/var/lib/uniselv-resource-manager/openssl-runtime.json')
DROPIN_NAME = '50-uniselv-openssl.conf'
OVERRIDE_DROPIN = '60-uniselv-openssl-override.conf'
APACHE_UNIT = 'golden-apache.service'
MODES = ('off', 'php', 'php+apache')
VERIFY_TTL = 6 * 3600
TLS_PROBE = 'https://www.google.com/generate_204'


def _version_key(name):
    return tuple(int(x) for x in re.findall(r'\d+', name)[:3]) or (0,)


def _run(cmd, env=None, timeout=30):
    full = dict(os.environ)
    full.pop('LD_PRELOAD', None)
    if env:
        full.update(env)
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=full)


def candidate_builds():
    """Installed side-by-side builds, newest first, that expose the 3.x ABI."""
    builds = []
    for path in ROOT.glob('3.*'):
        lib = path / 'lib'
        if (lib / 'libssl.so.3').is_file() and (lib / 'libcrypto.so.3').is_file():
            builds.append(path)
    return sorted(builds, key=lambda p: _version_key(p.name), reverse=True)


def candidate_curl_builds():
    """Installed side-by-side modern libcurl builds, newest first, exposing libcurl.so.4."""
    builds = []
    for path in CURL_ROOT.glob('[0-9]*'):
        lib = path / 'lib'
        if (lib / 'libcurl.so.4').is_file():
            builds.append(path)
    return sorted(builds, key=lambda p: _version_key(p.name), reverse=True)


def preload_env(build, curl_build=None):
    lib = build / 'lib'
    preload = [f'{lib}/libcrypto.so.3', f'{lib}/libssl.so.3']
    if curl_build is not None:
        curl_lib = curl_build / 'lib' / 'libcurl.so.4'
        if curl_lib.is_file():
            preload.append(str(curl_lib))
    env = {'LD_PRELOAD': ':'.join(preload)}
    modules = lib / 'ossl-modules'
    if modules.is_dir():
        env['OPENSSL_MODULES'] = str(modules)
    return env


def php_versions():
    """Installed Webuzo PHP versions whose binaries need libssl.so.3."""
    out = []
    for fpm in sorted(glob.glob(str(APPS / 'php[0-9]*' / 'sbin' / 'php-fpm'))):
        version = pathlib.Path(fpm).parents[1].name
        try:
            dyn = _run(['readelf', '-d', fpm], timeout=10).stdout
        except Exception:
            continue
        if 'openssl-30' in dyn or 'libssl.so.3' in dyn:
            out.append(version)
    return out


def verify(build, version, curl_build=None):
    """Prove that PHP <version> runs with <build> (and optional <curl_build>): version + TLS handshake."""
    php = APPS / version / 'bin' / 'php'
    if not php.is_file():
        return {'ok': False, 'error': 'php binary missing'}
    expected = _run([str(build / 'bin' / 'openssl'), 'version'], timeout=10).stdout.split()
    expected = expected[1] if len(expected) > 1 else build.name
    # OPENSSL_VERSION_TEXT is the header version; the loaded library version
    # is what curl reports and what phpinfo() calls "OpenSSL Library Version".
    probe = ("ob_start();phpinfo(INFO_MODULES);$i=ob_get_clean();"
             "preg_match('/OpenSSL Library Version => (.*)/',$i,$m);"
             "$c=curl_version();"
             "$ok=@file_get_contents('" + TLS_PROBE + "',false,stream_context_create(['ssl'=>['verify_peer'=>true]]));"
             "echo json_encode(['library'=>trim($m[1]??''),'curl'=>$c['ssl_version']??'','curl_ver'=>$c['version']??'','tls'=>$ok!==false]);")
    try:
        res = _run([str(php), '-r', probe],
                   env=preload_env(build, curl_build), timeout=40)
        data = json.loads(res.stdout.strip().splitlines()[-1])
    except Exception as error:
        return {'ok': False, 'error': f'probe failed: {error}'}
    ok = expected in data.get('library', '') and expected in data.get('curl', '') and data.get('tls') is True
    if ok and curl_build is not None:
        ok = _version_key(data.get('curl_ver', '')) >= (8, 0, 0)
    data.update({'ok': ok, 'expected': expected, 'curl_build': str(curl_build) if curl_build else ''})
    if not ok:
        data['error'] = 'library/curl version or TLS handshake check failed'
    return data


# A passing `httpd -t` with the preload is reused for this long while httpd and
# the build are unchanged (the governance scan runs every minute). Failures are
# never reused, so a fixed configuration is picked up on the next scan.
APACHE_CHECK_TTL = 900
_apache_checks = {}


def verify_apache(build):
    httpd = APPS / 'apache2' / 'bin' / 'httpd'
    if not httpd.is_file():
        return {'ok': False, 'error': 'httpd missing'}
    try:
        info = httpd.stat()
        key = (str(build), info.st_size, info.st_mtime_ns)
    except OSError:
        key = None
    hit = _apache_checks.get(key) if key else None
    if hit and time.monotonic() - hit < APACHE_CHECK_TTL:
        return {'ok': True, 'error': ''}
    try:
        res = _run([str(httpd), '-t'], env=preload_env(build), timeout=30)
    except Exception as error:
        return {'ok': False, 'error': str(error)}
    if res.returncode == 0 and key:
        _apache_checks.clear()
        _apache_checks[key] = time.monotonic()
    return {'ok': res.returncode == 0, 'error': (res.stderr or res.stdout).strip()[-300:] if res.returncode else ''}


def _dropin_text(build, curl_build=None):
    env = preload_env(build, curl_build)
    lines = ['# Managed by UNISELV Resource Manager (openssl_runtime). Remove the', '# mode in Advanced Tuning instead of editing this file.', '[Service]']
    lines += [f'Environment="{k}={v}"' for k, v in env.items()]
    return '\n'.join(lines) + '\n'


def _write_dropin(unit_dir, text, filename=DROPIN_NAME):
    path = SYSTEMD / unit_dir / filename
    try:
        if path.is_file() and path.read_text() == text:
            return False
    except OSError:
        pass
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    temp.write_text(text)
    os.chmod(temp, 0o644)
    os.replace(temp, path)
    return True


def _remove_dropin(unit_dir, filename=DROPIN_NAME):
    path = SYSTEMD / unit_dir / filename
    if path.exists():
        path.unlink()
        try:
            path.parent.rmdir()
        except OSError:
            pass
        return True
    return False


def _load_state():
    try:
        return json.loads(STATE.read_text())
    except Exception:
        return {}


def _save_state(state):
    try:
        STATE.parent.mkdir(parents=True, exist_ok=True)
        temp = STATE.with_suffix('.tmp')
        temp.write_text(json.dumps(state, indent=2, sort_keys=True))
        os.replace(temp, STATE)
    except OSError:
        pass


def parse_php_versions_filter(spec):
    """Parse 'all', '*', or comma/space-separated PHP versions (e.g. 'php85', '8.5', '84')."""
    raw = str(spec or '').strip().lower()
    if not raw or raw in ('all', '*'):
        return None
    wanted = set()
    for tok in re.split(r'[,\s]+', raw):
        if not tok:
            continue
        digits = re.sub(r'[^0-9]', '', tok)
        if digits:
            wanted.add(f'php{digits}')
        else:
            wanted.add(tok)
    return wanted


def _unset_dropin_text():
    return '# Managed by UNISELV Resource Manager (openssl_runtime override).\n[Service]\nUnsetEnvironment=LD_PRELOAD OPENSSL_MODULES\n'


def load_unit_overrides(db_path):
    if not db_path:
        return {}
    try:
        import sqlite3
        with sqlite3.connect(db_path, timeout=5) as conn:
            row = conn.execute("SELECT value FROM settings WHERE key = 'openssl_unit_overrides'").fetchone()
        if row and row[0]:
            data = json.loads(row[0])
            return {str(k): str(v) for k, v in data.items()} if isinstance(data, dict) else {}
    except Exception:
        pass
    return {}


def apply_unit_override(username, php_version, target, restart=True):
    """Apply or clear a per-account/per-PHP-version OpenSSL override drop-in."""
    if not re.fullmatch(r'[a-z_][a-z0-9_-]*', str(username or '')):
        raise ValueError('Invalid username')
    if not re.fullmatch(r'php\d{2,3}', str(php_version or '')):
        raise ValueError('Invalid PHP version')
    unit_dir = f'wpiso-fpm-{php_version}-{username}.service.d'
    svc_name = f'wpiso-fpm-{php_version}-{username}.service'
    tgt = str(target or 'default').strip()
    changed = False
    if tgt == 'default':
        changed = _remove_dropin(unit_dir, OVERRIDE_DROPIN)
    elif tgt == 'system':
        changed = _write_dropin(unit_dir, _unset_dropin_text(), OVERRIDE_DROPIN)
    else:
        build = next((b for b in candidate_builds() if b.name == tgt), None)
        if build is None:
            raise ValueError(f'OpenSSL build {tgt} not found')
        cbuilds = candidate_curl_builds()
        changed = _write_dropin(unit_dir, _dropin_text(build, cbuilds[0] if cbuilds else None), OVERRIDE_DROPIN)
    if changed and os.name != 'nt':
        subprocess.run(['systemctl', 'daemon-reload'], capture_output=True, timeout=30)
        if restart:
            st = subprocess.run(['systemctl', 'is-active', '--quiet', svc_name], capture_output=True, timeout=10)
            if st.returncode == 0:
                subprocess.run(['systemctl', 'restart', svc_name], capture_output=True, timeout=30)
    return changed


def reconcile(mode='php', force=False, target_versions='php85', db_path=None):
    """Converge drop-ins to <mode> for <target_versions>. Safe to call every governance scan."""
    if mode not in MODES:
        mode = 'off'
    state = _load_state()
    report = {'mode': mode, 'changed': [], 'versions': {}, 'apache': None, 'build': None, 'at': int(time.time())}
    builds = candidate_builds() if mode != 'off' else []
    curl_builds = candidate_curl_builds() if mode != 'off' else []
    chosen = None
    chosen_curl = None
    all_versions = php_versions() if mode != 'off' else []
    allowed_set = parse_php_versions_filter(target_versions)
    versions = [v for v in all_versions if allowed_set is None or v in allowed_set]
    report['target_versions'] = versions
    cache = state.get('verified', {})
    for build in builds:
        curl_candidates = list(curl_builds) + [None]
        for cbuild in curl_candidates:
            results = {}
            for version in versions:
                key = f'{build}:{cbuild or "system-curl"}:{version}'
                hit = cache.get(key)
                if not force and hit and hit.get('ok') and time.time() - hit.get('at', 0) < VERIFY_TTL:
                    results[version] = hit
                    continue
                result = verify(build, version, cbuild)
                result['at'] = int(time.time())
                cache[key] = result
                results[version] = result
            if any(r.get('ok') for r in results.values()):
                chosen = build
                chosen_curl = cbuild
                report['versions'] = results
                break
        if chosen:
            break
    report['build'] = str(chosen) if chosen else None
    report['curl_build'] = str(chosen_curl) if chosen_curl else None
    text = _dropin_text(chosen, chosen_curl) if chosen else None

    # PHP pools: one prefix drop-in per version (wpiso-fpm-php84-*.service).
    managed = {p.parent.name for p in SYSTEMD.glob(f'wpiso-fpm-php*-.service.d/{DROPIN_NAME}')}
    wanted = set()
    for version in versions:
        if chosen and report['versions'].get(version, {}).get('ok'):
            unit_dir = f'wpiso-fpm-{version}-.service.d'
            wanted.add(unit_dir)
            if _write_dropin(unit_dir, text):
                report['changed'].append(unit_dir)
    for unit_dir in managed - wanted:
        if _remove_dropin(unit_dir):
            report['changed'].append('-' + unit_dir)

    # Apache TLS (optional; applied on the next Apache restart).
    apache_dir = APACHE_UNIT + '.d'
    if chosen and mode == 'php+apache':
        check = verify_apache(chosen)
        report['apache'] = check
        if check.get('ok'):
            if _write_dropin(apache_dir, text):
                report['changed'].append(apache_dir)
                report['apacheRestartNeeded'] = True
        elif _remove_dropin(apache_dir):
            report['changed'].append('-' + apache_dir)
            report['apacheRestartNeeded'] = True
    elif _remove_dropin(apache_dir):
        report['changed'].append('-' + apache_dir)
        report['apacheRestartNeeded'] = True

    if db_path and mode != 'off':
        overrides = load_unit_overrides(db_path)
        valid_builds = {b.name for b in builds}
        wanted_override_dirs = set()
        for key, tgt in overrides.items():
            if ':' not in key:
                continue
            pv, uname = key.split(':', 1)
            if not (re.fullmatch(r'php\d{2,3}', pv) and re.fullmatch(r'[a-z_][a-z0-9_-]*', uname)):
                continue
            if tgt not in ('system', 'default') and tgt not in valid_builds:
                continue
            if tgt == 'default':
                continue
            udir = f'wpiso-fpm-{pv}-{uname}.service.d'
            wanted_override_dirs.add(udir)
            try:
                if apply_unit_override(uname, pv, tgt, restart=False):
                    report['changed'].append(f'{udir}/{OVERRIDE_DROPIN}')
            except Exception:
                pass
        for p in SYSTEMD.glob(f'wpiso-fpm-php*-*.service.d/{OVERRIDE_DROPIN}'):
            if p.parent.name not in wanted_override_dirs:
                if _remove_dropin(p.parent.name, OVERRIDE_DROPIN):
                    report['changed'].append('-' + p.parent.name + '/' + OVERRIDE_DROPIN)

    if report['changed']:
        try:
            subprocess.run(['systemctl', 'daemon-reload'], capture_output=True, timeout=60)
        except Exception as error:
            report['error'] = f'daemon-reload failed: {error}'
    state.update({'verified': cache, 'last': report})
    _save_state(state)
    return report


def install_modern_curl(version='', mode='php', target_versions='php85'):
    """Build and activate side-by-side modern libcurl linked against uniselv-openssl."""
    ver = str(version or '').strip()
    if ver and not re.match(r'^\d+\.\d+\.\d+$', ver):
        return {'success': False, 'error': 'Invalid cURL version format (expected e.g. 8.12.1 or blank for latest).'}
    if os.name == 'nt':
        return {'success': True, 'message': f'Installed modern libcurl {ver or "latest"} [simulated on Windows].', 'curl_builds': [str(CURL_ROOT / (ver or '8.12.1'))]}
    if not candidate_builds():
        return {'success': False, 'error': 'No OpenSSL 3.5+ build found under /usr/local/uniselv-openssl. Build OpenSSL first.'}
    script = pathlib.Path('/usr/local/uniselv-resman/core/build-curl.sh')
    if not script.is_file():
        script = pathlib.Path(__file__).resolve().parent.parent / 'core' / 'build-curl.sh'
    if not script.is_file():
        return {'success': False, 'error': 'build-curl.sh helper script not found.'}
    cmd = ['bash', str(script)] + ([ver] if ver else [])
    try:
        r = _run(cmd, timeout=300)
    except Exception as error:
        return {'success': False, 'error': f'Modern cURL build failed: {error}'}
    if r.returncode != 0:
        return {'success': False, 'error': (r.stderr or r.stdout or f'exit {r.returncode}').strip()[-400:]}
    report = reconcile(mode=mode, force=True, target_versions=target_versions)
    return {'success': True, 'message': f'Modern libcurl installed and verified.', 'curl_builds': [str(b) for b in candidate_curl_builds()], 'report': report}


def uninstall_modern_curl(mode='php', target_versions='php85'):
    """Remove side-by-side modern libcurl builds and refresh runtime drop-ins."""
    import shutil
    if os.name != 'nt' and CURL_ROOT.exists():
        shutil.rmtree(CURL_ROOT, ignore_errors=True)
    report = reconcile(mode=mode, force=True, target_versions=target_versions)
    return {'success': True, 'message': 'Modern libcurl removed; reverted to Webuzo bundled curl.', 'curl_builds': [], 'report': report}


def status():
    state = _load_state()
    return {'builds': [str(b) for b in candidate_builds()], 'curl_builds': [str(b) for b in candidate_curl_builds()], 'last': state.get('last')}
