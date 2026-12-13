"""Shared safety net for the resman test-suite.

* Refuses to run as root: several modules manage real system files (sudoers,
  systemd units, CSF, /usr/local/bin). Run the suite as an unprivileged user,
  or set RESMAN_TESTS_ALLOW_ROOT=1 only inside a disposable container.
* sandbox_system_paths() redirects every module-level system path constant of
  the given agent modules into a per-test temporary directory, so tests behave
  the same on Windows and Linux and never write outside their sandbox.
"""
import os
import pathlib
import tempfile
from unittest import mock

if os.name != 'nt' and hasattr(os, 'geteuid') and os.geteuid() == 0 and os.environ.get('RESMAN_TESTS_ALLOW_ROOT') != '1':
    raise SystemExit('Refusing to run the resman test-suite as root: some tests manage real /etc, /var/lib '
                     'and /usr/local/bin paths. Run it as an unprivileged user (or set '
                     'RESMAN_TESTS_ALLOW_ROOT=1 only inside a disposable container).')

SYSTEM_PREFIXES = ('/etc/', '/var/', '/run/', '/usr/local/', '/usr/bin/', '/opt/', '/home/', '/dev/shm/', '/root/')


def _redirect(value, root):
    if isinstance(value, pathlib.PurePath):
        text = value.as_posix()
        if text.startswith(SYSTEM_PREFIXES):
            return pathlib.Path(root) / text.lstrip('/')
        return None
    if isinstance(value, str) and value.startswith(SYSTEM_PREFIXES) and '\n' not in value and len(value) < 512:
        return os.path.join(root, value.lstrip('/'))
    if isinstance(value, (list, tuple)) and value and all(isinstance(v, (str, pathlib.PurePath)) for v in value):
        moved = [_redirect(v, root) for v in value]
        if any(m is not None for m in moved):
            items = [m if m is not None else v for m, v in zip(moved, value)]
            return type(value)(items)
    return None


def sandbox_system_paths(testcase, *modules, keep=()):
    """Patch module-level system paths of *modules* into a temporary root."""
    td = tempfile.TemporaryDirectory(prefix='resman-sandbox-')
    testcase.addCleanup(td.cleanup)
    root = td.name
    for module in modules:
        for name, value in list(vars(module).items()):
            if name.startswith('__') or name in keep or callable(value):
                continue
            moved = _redirect(value, root)
            if moved is None:
                continue
            patcher = mock.patch.object(module, name, moved)
            patcher.start()
            testcase.addCleanup(patcher.stop)
    return pathlib.Path(root)


_SESSION_ROOT = None


def sandbox_agent_modules():
    """Redirect system path constants of every loaded agent module, once per run.

    Call it after the test file's agent imports. Paths built inside functions are
    not covered; tests for those mock the function or pass explicit paths.
    """
    global _SESSION_ROOT
    import atexit
    import shutil
    import sys
    if _SESSION_ROOT is None:
        _SESSION_ROOT = tempfile.mkdtemp(prefix='resman-tests-')
        atexit.register(shutil.rmtree, _SESSION_ROOT, True)
    agent_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'agent')
    for module in list(sys.modules.values()):
        path = getattr(module, '__file__', None) or ''
        if not path or os.path.dirname(os.path.abspath(path)) != agent_dir or getattr(module, '_resman_sandboxed', False):
            continue
        for name, value in list(vars(module).items()):
            if name.startswith('__') or callable(value) or isinstance(value, type(sys)):
                continue
            moved = _redirect(value, _SESSION_ROOT)
            if moved is not None:
                setattr(module, name, moved)
        if getattr(module, '__name__', '') == 'golden_shield_manager':
            # Constructing the manager (e.g. via IpcRequestHandler) would run
            # `systemctl daemon-reload` for the golden.slice drop-in.
            module.GoldenShieldManager.ensure_systemd_slice_persistence = lambda self: None
        module._resman_sandboxed = True
    return pathlib.Path(_SESSION_ROOT)


def needs_privilege(reason):
    """Skip a test on Linux unless it runs as root (inside a disposable container).

    Some flows chown files to the hosting account or drop to its uid through the
    privileged worker; an unprivileged Linux user cannot exercise them. Windows
    runs the portable branch of the same code.
    """
    import unittest
    privileged = os.name == 'nt' or (hasattr(os, 'geteuid') and os.geteuid() == 0)
    return unittest.skipUnless(privileged, f'needs root on Linux: {reason}')
