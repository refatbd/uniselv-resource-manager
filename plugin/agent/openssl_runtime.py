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
APPS = pathlib.Path('/usr/local/apps')
SYSTEMD = pathlib.Path('/etc/systemd/system')
STATE = pathlib.Path('/var/lib/uniselv-resource-manager/openssl-runtime.json')
DROPIN_NAME = '50-uniselv-openssl.conf'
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


def preload_env(build):
    lib = build / 'lib'
    env = {'LD_PRELOAD': f'{lib}/libcrypto.so.3:{lib}/libssl.so.3'}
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


def verify(build, version):
    """Prove that PHP <version> runs with <build>: version + TLS handshake."""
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
             "echo json_encode(['library'=>trim($m[1]??''),'curl'=>$c['ssl_version']??'','tls'=>$ok!==false]);")
    try:
        res = _run([str(php), '-r', probe],
                   env=preload_env(build), timeout=40)
        data = json.loads(res.stdout.strip().splitlines()[-1])
    except Exception as error:
        return {'ok': False, 'error': f'probe failed: {error}'}
    ok = expected in data.get('library', '') and expected in data.get('curl', '') and data.get('tls') is True
    data.update({'ok': ok, 'expected': expected})
    if not ok:
        data['error'] = 'library/curl version or TLS handshake check failed'
    return data


def verify_apache(build):
    httpd = APPS / 'apache2' / 'bin' / 'httpd'
    if not httpd.is_file():
        return {'ok': False, 'error': 'httpd missing'}
    try:
        res = _run([str(httpd), '-t'], env=preload_env(build), timeout=30)
    except Exception as error:
        return {'ok': False, 'error': str(error)}
    return {'ok': res.returncode == 0, 'error': (res.stderr or res.stdout).strip()[-300:] if res.returncode else ''}


def _dropin_text(build):
    env = preload_env(build)
    lines = ['# Managed by UNISELV Resource Manager (openssl_runtime). Remove the', '# mode in Advanced Tuning instead of editing this file.', '[Service]']
    lines += [f'Environment="{k}={v}"' for k, v in env.items()]
    return '\n'.join(lines) + '\n'


def _write_dropin(unit_dir, text):
    path = SYSTEMD / unit_dir / DROPIN_NAME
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


def _remove_dropin(unit_dir):
    path = SYSTEMD / unit_dir / DROPIN_NAME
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


def reconcile(mode='php', force=False):
    """Converge drop-ins to <mode>. Safe to call every governance scan."""
    if mode not in MODES:
        mode = 'off'
    state = _load_state()
    report = {'mode': mode, 'changed': [], 'versions': {}, 'apache': None, 'build': None, 'at': int(time.time())}
    builds = candidate_builds() if mode != 'off' else []
    chosen = None
    versions = php_versions() if mode != 'off' else []
    cache = state.get('verified', {})
    for build in builds:
        results = {}
        for version in versions:
            key = f'{build}:{version}'
            hit = cache.get(key)
            if not force and hit and hit.get('ok') and time.time() - hit.get('at', 0) < VERIFY_TTL:
                results[version] = hit
                continue
            result = verify(build, version)
            result['at'] = int(time.time())
            cache[key] = result
            results[version] = result
        if any(r.get('ok') for r in results.values()):
            chosen = build
            report['versions'] = results
            break
    report['build'] = str(chosen) if chosen else None
    text = _dropin_text(chosen) if chosen else None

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

    if report['changed']:
        try:
            subprocess.run(['systemctl', 'daemon-reload'], capture_output=True, timeout=60)
        except Exception as error:
            report['error'] = f'daemon-reload failed: {error}'
    state.update({'verified': cache, 'last': report})
    _save_state(state)
    return report


def status():
    state = _load_state()
    return {'builds': [str(b) for b in candidate_builds()], 'last': state.get('last')}
