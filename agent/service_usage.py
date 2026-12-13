"""Per-service resource breakdown of one hosting account.

Everything a customer runs (website PHP, queue workers, the scheduler,
Supervisor programs, Chrome, cron jobs, terminal sessions, ...) lives inside
the account's own cgroup slice, so it is charged to the account's plan. This
module only *explains* that charge: it walks the direct children of the slice,
names each one by service, and reports CPU, RAM and process counts against the
plan limits that the slice enforces.

Systemd units are named by their unit name; anonymous scopes (processes the
native guard adopted, terminal sessions, run-*.scope) are named by the process
that leads them, so a cron job's children are charged to "Cron jobs".
"""
import os
import re
import threading
import time
from typing import Any, Dict, List, Optional, Tuple

CGROUP_ROOT = '/sys/fs/cgroup'
PROC_ROOT = '/proc'

CATEGORIES = (
    ('website_php', 'Website PHP', 'PHP-FPM workers that answer your website visitors.'),
    ('php_gateway', 'PHP request gateway', 'Admission gateway that queues and shares PHP workers fairly.'),
    ('laravel_queue', 'Queue workers', 'Laravel queue / Horizon workers.'),
    ('laravel_scheduler', 'Scheduler', 'Laravel schedule:work.'),
    ('realtime', 'Realtime & relays', 'Reverb, WebSocket and voice relay servers.'),
    ('app_service', 'Other app services', 'Other managed services started from the panel.'),
    ('supervisor', 'Supervisor programs', 'Programs you run through Supervisor.'),
    ('chrome', 'Chrome (headless)', 'Headless Chrome / Chromium started by your code.'),
    ('browser_helpers', 'Browser helpers', 'D-Bus and accessibility helpers that Chrome starts.'),
    ('cron', 'Cron jobs', 'Scheduled cron commands and everything they start.'),
    ('terminal', 'Terminal & SSH', 'SSH, SFTP and terminal sessions.'),
    ('node', 'Node.js', 'Node.js processes.'),
    ('python', 'Python', 'Python processes.'),
    ('php_cli', 'PHP command line', 'PHP scripts run from the command line.'),
    ('mail', 'Mail filtering', 'Spam filtering of your mail.'),
    ('other', 'Other processes', 'Anything else running as your account.'),
)
LABELS = {key: (label, desc) for key, label, desc in CATEGORIES}

_samples: Dict[str, Tuple[float, int]] = {}
_samples_lock = threading.Lock()


def _read(path: str, limit: int = 65536) -> str:
    try:
        with open(path, 'r', encoding='utf-8', errors='replace') as fh:
            return fh.read(limit)
    except OSError:
        return ''


def _int(text: str) -> int:
    try:
        return int(text.strip().split()[0])
    except (ValueError, IndexError):
        return 0


def _kv(text: str) -> Dict[str, int]:
    out = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) == 2 and parts[1].lstrip('-').isdigit():
            out[parts[0]] = int(parts[1])
    return out


def _cpu_usec(path: str) -> int:
    return _kv(_read(os.path.join(path, 'cpu.stat'))).get('usage_usec', 0)


def _limit_bytes(text: str) -> int:
    text = text.strip()
    return 0 if not text or text == 'max' else _int(text)


def plan_limits(slice_path: str) -> Dict[str, Any]:
    """CPU cores, RAM and process limits the slice enforces (0 = unlimited)."""
    cpu_cores = 0.0
    raw = _read(os.path.join(slice_path, 'cpu.max')).split()
    if len(raw) == 2 and raw[0] != 'max':
        try:
            cpu_cores = round(int(raw[0]) / max(1, int(raw[1])), 2)
        except ValueError:
            cpu_cores = 0.0
    mem_max = _limit_bytes(_read(os.path.join(slice_path, 'memory.max')))
    mem_high = _limit_bytes(_read(os.path.join(slice_path, 'memory.high')))
    pids_max = _limit_bytes(_read(os.path.join(slice_path, 'pids.max')))
    return {'cpu_cores': cpu_cores, 'mem_max_bytes': mem_max, 'mem_high_bytes': mem_high, 'pids_max': pids_max}


def classify_unit(name: str) -> Optional[Tuple[str, str]]:
    """Category for a named systemd unit, or None for scopes named by their processes."""
    m = re.fullmatch(r'wpiso-fpm-(php)(\d)(\d+)-.+\.service', name)
    if m:
        return 'website_php', f'PHP {m.group(2)}.{m.group(3)}'
    if re.fullmatch(r'wpiso-proxy-php\d+-.+\.service', name):
        return 'php_gateway', ''
    m = re.fullmatch(r'uniselv-lrv-\d+-(.+)\.service', name)
    if m:
        slug = m.group(1).lower()
        if 'scheduler' in slug or 'schedule' in slug:
            return 'laravel_scheduler', slug
        if any(k in slug for k in ('queue', 'horizon', 'worker')):
            return 'laravel_queue', slug
        if any(k in slug for k in ('reverb', 'voice_relay', 'relay', 'websocket', 'socket')):
            return 'realtime', slug
        return 'app_service', slug
    if name.endswith('.scope'):
        return None
    if name.endswith('.service'):
        return 'app_service', name[:-8]
    return None


def _proc_info(pid: int) -> Dict[str, Any]:
    base = os.path.join(PROC_ROOT, str(pid))
    stat = _read(os.path.join(base, 'stat'), 4096)
    comm, ppid = '', 0
    if ')' in stat:
        comm = stat[stat.find('(') + 1:stat.rfind(')')]
        rest = stat[stat.rfind(')') + 2:].split()
        ppid = int(rest[1]) if len(rest) > 1 and rest[1].isdigit() else 0
    try:
        with open(os.path.join(base, 'cmdline'), 'rb') as fh:
            cmd = fh.read(4096).replace(b'\0', b' ').decode('utf-8', 'replace').strip()
    except OSError:
        cmd = ''
    return {'pid': pid, 'comm': comm, 'ppid': ppid, 'cmd': cmd or f'[{comm}]'}


def classify_process(comm: str, cmd: str, parent_comm: str = '', parent_cmd: str = '') -> str:
    low_comm, low_cmd = comm.lower(), cmd.lower()
    first = os.path.basename(low_cmd.split(' ', 1)[0]).lstrip('-') if low_cmd else low_comm  # '-bash' = login shell
    if 'supervisord' in parent_cmd.lower():
        return 'supervisor'
    if any(k in low_comm or k in first for k in ('chrome', 'chromium', 'headless_shell')):
        return 'chrome'
    if first in ('dbus-daemon', 'dbus-launch') or 'at-spi' in low_cmd:
        return 'browser_helpers'
    if parent_comm.lower() in ('cron', 'crond') or parent_cmd.lower().startswith(('/usr/sbin/cron', 'cron ')):
        return 'cron'
    if 'spamd' in low_cmd or first in ('spamd', 'spamc'):
        return 'mail'
    if first in ('sshd', 'sftp-server', 'bash', 'sh', 'zsh', 'dash', 'fish', 'screen', 'tmux') or low_comm in ('sshd', 'sftp-server'):
        return 'terminal'
    if first.startswith(('node', 'npm', 'npx', 'pm2', 'bun', 'deno')):
        return 'node'
    if first.startswith('python'):
        return 'python'
    if first.startswith('php') or low_comm.startswith('php'):
        if 'artisan' in low_cmd:
            if 'queue:work' in low_cmd or 'horizon' in low_cmd:
                return 'laravel_queue'
            if 'schedule:' in low_cmd:
                return 'laravel_scheduler'
            if any(k in low_cmd for k in ('reverb:', 'relay', 'websocket')):
                return 'realtime'
        return 'php_cli'
    return 'other'


def _scope_category(path: str) -> Tuple[str, str]:
    pids = sorted(_int(line) for line in _read(os.path.join(path, 'cgroup.procs')).splitlines() if line.strip())
    pids = [p for p in pids if p > 0]
    if not pids:
        return 'other', ''
    leader = _proc_info(pids[0])
    parent = _proc_info(leader['ppid']) if leader['ppid'] > 1 else {'comm': '', 'cmd': ''}
    category = classify_process(leader['comm'], leader['cmd'], parent['comm'], parent['cmd'])
    return category, leader['comm']


def _children(slice_path: str) -> List[Tuple[str, str]]:
    """(name, path) of the cgroups directly under the slice, descending into sub-slices."""
    out = []
    try:
        entries = sorted(os.scandir(slice_path), key=lambda e: e.name)
    except OSError:
        return out
    for entry in entries:
        if not entry.is_dir(follow_symlinks=False):
            continue
        if entry.name.endswith('.slice'):
            out.extend(_children(entry.path))
        else:
            out.append((entry.name, entry.path))
    return out


def _cpu_rates(paths: List[str], live_sample: float) -> Dict[str, float]:
    """CPU use in cores per cgroup: from the last call if recent, else a short live sample."""
    now = time.monotonic()
    first = {p: _cpu_usec(p) for p in paths}
    rates: Dict[str, float] = {}
    missing = []
    with _samples_lock:
        for p, usage in first.items():
            prev = _samples.get(p)
            if prev and 1.0 <= now - prev[0] <= 300 and usage >= prev[1]:
                rates[p] = (usage - prev[1]) / 1e6 / (now - prev[0])
            else:
                missing.append(p)
    if missing and live_sample > 0:
        time.sleep(live_sample)
        later = time.monotonic()
        for p in missing:
            usage = _cpu_usec(p)
            rates[p] = max(0, usage - first[p]) / 1e6 / max(1e-3, later - now)
            first[p] = usage
        now = later
    with _samples_lock:
        for p, usage in first.items():
            _samples[p] = (now, usage)
        if len(_samples) > 4096:
            for key in sorted(_samples, key=lambda k: _samples[k][0])[:1024]:
                _samples.pop(key, None)
    return rates


def account_breakdown(uid: int, slice_path: Optional[str] = None, live_sample: float = 0.4,
                      warp: Optional[Dict[str, int]] = None) -> Dict[str, Any]:
    """Usage of one account by service, against its plan limits."""
    slice_path = slice_path or os.path.join(CGROUP_ROOT, 'golden.slice', f'golden-{int(uid)}.slice')
    if not os.path.isdir(slice_path):
        return {'success': False, 'error': 'This account has no resource slice yet.'}
    limits = plan_limits(slice_path)
    children = _children(slice_path)
    rates = _cpu_rates([slice_path] + [p for _, p in children], live_sample)
    groups: Dict[str, Dict[str, Any]] = {}
    for name, path in children:
        known = classify_unit(name)
        category, detail = known if known else _scope_category(path)
        mem = _int(_read(os.path.join(path, 'memory.current')))
        procs = _int(_read(os.path.join(path, 'pids.current')))
        if not mem and not procs:
            continue
        row = groups.setdefault(category, {'key': category, 'label': LABELS[category][0], 'description': LABELS[category][1],
                                           'cpu_cores': 0.0, 'mem_bytes': 0, 'processes': 0, 'units': 0, 'details': []})
        row['cpu_cores'] += rates.get(path, 0.0)
        row['mem_bytes'] += mem
        row['processes'] += procs
        row['units'] += 1
        if detail and detail not in row['details'] and len(row['details']) < 6:
            row['details'].append(detail)
    total_mem = _int(_read(os.path.join(slice_path, 'memory.current')))
    total_cpu = rates.get(slice_path, 0.0)
    total_procs = _int(_read(os.path.join(slice_path, 'pids.current')))
    attributed_mem = sum(r['mem_bytes'] for r in groups.values())
    if total_mem - attributed_mem > 8 * 1048576:
        groups['shared_cache'] = {'key': 'shared_cache', 'label': 'Shared file cache', 'cpu_cores': 0.0,
                                  'description': 'Cached files still charged to your plan; the kernel frees it first when memory is needed.',
                                  'mem_bytes': total_mem - attributed_mem, 'processes': 0, 'units': 0, 'details': []}
    cpu_cap = limits['cpu_cores']
    mem_cap = limits['mem_max_bytes']
    order = {key: i for i, (key, _, _) in enumerate(CATEGORIES)}

    def weight(row):
        # Largest share of the plan first: CPU and RAM count equally.
        cpu = row['cpu_cores'] / cpu_cap if cpu_cap else row['cpu_cores'] / 4
        mem = row['mem_bytes'] / mem_cap if mem_cap else row['mem_bytes'] / 2**32
        return (-(cpu + mem), order.get(row['key'], 99))
    services = sorted(groups.values(), key=weight)
    for row in services:
        row['cpu_cores'] = round(row['cpu_cores'], 3)
        row['cpu_percent'] = round(row['cpu_cores'] * 100, 1)                  # like top: 100 % = one core
        row['cpu_plan_percent'] = round(row['cpu_cores'] / cpu_cap * 100, 1) if cpu_cap else None
        row['mem_mib'] = round(row['mem_bytes'] / 1048576, 1)
        row['mem_plan_percent'] = round(row['mem_bytes'] / mem_cap * 100, 1) if mem_cap else None
    result = {
        'success': True,
        'uid': int(uid),
        'sampled_at': int(time.time()),
        'limits': limits,
        'totals': {
            'cpu_cores': round(total_cpu, 3), 'cpu_percent': round(total_cpu * 100, 1),
            'cpu_plan_percent': round(total_cpu / cpu_cap * 100, 1) if cpu_cap else None,
            'mem_bytes': total_mem, 'mem_mib': round(total_mem / 1048576, 1),
            'mem_plan_percent': round(total_mem / mem_cap * 100, 1) if mem_cap else None,
            'processes': total_procs,
        },
        'services': services,
        'note': 'Every service below runs inside your plan: together they can never use more CPU, RAM or processes than your plan allows.',
    }
    if warp:
        result['shared'] = [{'key': 'warp', 'label': 'Cloudflare WARP proxy',
                             'description': 'Traffic you sent through the shared WARP proxy (since the counters were last reset).',
                             'bytes_sent': int(warp.get('bytes_sent', 0)), 'connections': int(warp.get('connections', 0))}]
    return result
