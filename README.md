Current runtime release: **1.9.2**. Plan-weighted live PHP worker sharing without restarts, correct request and queue time limits, clean endings for streaming responses, every customer service started inside its plan, a per-service usage breakdown for customers and admins, and a verified, atomic TLS client tools installer. See [changelog](CHANGELOG.md).

> Previous release **1.9.1**, 2026-12-13. Laravel Site Profiles, health checks, drift reporting, alerts and isolated database restore drills for Webuzo. See [changelog](CHANGELOG.md).

> Previous release **1.8.0**, 2026-12-12. Multi-OpenSSL Manager (per-account and per-PHP-version selection in Admin & Enduser panels), dynamic `openssl_php_versions` scoping (default `php85`), side-by-side Modern `libcurl 8.x` builder (`core/build-curl.sh`) linked against OpenSSL 3.5+, one-click dynamic TLS Client Tools (`curl-impersonate`) installer/uninstaller, and complete OpenSSL/FPM cleanup on plugin deactivation/uninstall. See [changelog](CHANGELOG.md).

> Previous release **1.7.0**, 2026-12-11. WebSocket Relay (customer self-service Apache proxy routes for Laravel Reverb, Socket.IO and other WebSocket apps on their own domain and ports, configtest-gated graceful reload with rollback), TLS client tools governance (curl-impersonate / Go utls, group + ACL, off by default), PHP 8.5 + OpenSSL 3.5 readiness check, and Customer Feature Switches (admin allows, customer switches on) with full Bangla customer UI. See [changelog](CHANGELOG.md).

> Previous release **1.6.3**, 2026-12-06. Cloudflare WARP Local SOCKS5 Proxy Governance (`127.0.0.1:40000`, `nftables` UID owner firewall, `warp-cli` lockdown, 5-minute drift self-healing, Consumer WARP+ licensing, CSF egress diagnostics + Webuzo CSF UI guidance & live tunnel check, and 9-Services Stack Suite), Dynamic Server & Plugin Port Inventory (`3B`, `ss -H -tulnp` live host + Webuzo socket conflict prevention), Dashboard Throttled Queue-Load Clarity (`Queue load from CPU-throttled accounts; cores not saturated` indicator & configurable thresholds), Elastic PHP-FPM Worker Lease & Fair-Demand Ceiling Alignment (`accountCeiling` scaling & graceful shrink), Accurate `golden.slice` Aggregate CPU & Per-Account Monotonic Telemetry Accounting, Autonomous Redis ACL Backup & Upgrade Recovery, Golden Shield Vendor-Upgrade Healing (`apachectl` & Shared Redis), Systemd Transient Scope Leak Elimination, Strict PHP-JS-IPC Contract Hardening, Autonomous Environment Healing, Strict INI Permission Defense, Duplicate Extension Sanitization, Launcher Drift & Symlink Self-Healing, Precision Operations Console, Universal Light & Dark Mode Governance, Zero-Terminal Laravel Platform Operations, and Automated Webuzo Admin Governance across Admin (`act=uniselv-resman`) and Enduser (`act=uniselv-resman`), featuring instant 1-click diagnostic testing for Redis 6+, Supervisor, Laravel Queue Workers, Laravel Horizon, Laravel Reverb (WebSockets), Laravel Task Scheduler, Chrome Headless Engine, OpenSwoole/RoadRunner, and Cloudflare WARP Proxy, OS build preflight toolchain installers, multi-tenant Redis ACL isolation, group-governed headless rendering, and 100% technical English developer documentation. See [changelog](CHANGELOG.md).

> Previous release **1.6.1**, 2026-12-03. Elastic PHP-FPM Worker Lease & Fair-Demand Ceiling Alignment (`accountCeiling` scaling & shrink), `golden.slice` Aggregate CPU Accounting & Loop-Skew Elimination.

> Previous release **1.6.0**, 2026-11-26. Autonomous Redis ACL Backup & Upgrade Recovery, Golden Shield Vendor-Upgrade Healing & Transient Scope Leak Elimination.

> Previous release **1.5.3**, 2026-11-22. Autonomous Webuzo Default PHP OS Symlink Governance & Zero-Drift CLI Alignment.
> Previous release **1.5.2**, 2026-11-20. Autonomous Environment Healing, Strict INI Permission Defense & Duplicate Extension Sanitization.

> Previous release **1.5.1**, 2026-11-20. Autonomous PHP Launcher Drift & Symlink Self-Healing System.
> Previous release **1.5.0**, 2026-11-17. Precision Operations Console, Universal Theme Parity & Linux Containerization Hardening Edition.
> Previous release **1.4.0**, 2026-11-16. Enterprise 8-Services Diagnostic Suite, Zero-Terminal Laravel Platform Operations, and Automated Webuzo Admin Governance.
> Previous release **1.3.2**, 2026-11-14. High-performance daemon & CPU overhead reduction (single-pass `/proc` scan, TTL caching, throttled policy cadences).
> Previous release **1.3.1**, 2026-11-14. Chrome & automation telemetry hub with visual telemetry grid and isolated smoke test profiling.
> Previous release **1.2.8**, 2026-11-13. Enterprise Chrome Browser Engine governance and headless PDF/rendering isolation suite.
> Previous release **1.2.0**, 2026-11-12. Full Platform Operations & Zero-Terminal App Services suite.

# UNISELV Resource Manager for Webuzo

A resource management and telemetry extension for Webuzo Hosting Panel on Ubuntu Linux (cgroups v2). Release validation and its boundaries are recorded in `plugin/docs/RELEASE-VALIDATION-1.1.10.md`.

UNISELV Resource Manager bridges native Webuzo Resource Limits (`/var/webuzo/cgroups/` and `/bin/webuzo --api act=resource_limits`) with kernel-level cgroups v2 telemetry, hardware-scaled aggregate safety headroom (Golden Shield integration), diagnostic snapshots, and administrative governance.

---

## Laravel Site Profiles

From **Enduser → App Services & Tools → Laravel Site Profiles**, select an owned domain, Laravel application and PHP CLI branch, then save the profile. In Admin, open **Full view → Apps & Tools → Laravel & Background Workers**, then select the hosting account in the fleet filter.

- **Services.** Choose Queue, Scheduler, Horizon, Reverb or Voice Relay. For queues, select a Laravel connection name and queue name separately, for example connection and queue both named **live-replies**. Leave the connection empty to use the application default. Preview the resolved command, assigned port and worker limits before applying. Existing enabled services that overlap with the selected project role, queue or account port must be addressed before a replacement can be started.
- **Health.** A check reads the configured queue depth and, for database queues, the age of the oldest ready job. Set a heartbeat threshold and opt in to background checks and the alert categories you need. The UI reports missing measurements separately from a zero. An existing public WebSocket relay can be checked. A 401 or 403 response shows that authentication is required. A passing upgrade requires validated TLS and a matching WebSocket accept header.
- **Heartbeats.** Profile settings allow separate Laravel cache stores and keys for scheduler and worker probes. Blank values use the Laravel default cache store and keys **resman.scheduler.heartbeat** and **resman.queue.{connection}.{queue}.heartbeat**. Publish Unix timestamps from a recurring scheduled task and Laravel's Queue looping event. For UniAI, select **uniai.live_replies_worker_heartbeat** in its default cache store and **uniai.scheduler.heartbeat** in the **database** store. Use a heartbeat interval shorter than the profile threshold.
- **Drift.** Accept the current baseline after verifying the site. The panel shows which PHP CLI, PHP-FPM, Apache or managed-unit fingerprint changed. To regenerate a managed unit, select its role and use Preview and Apply again. Use the Webuzo PHP or WebSocket tools to address external runtime or proxy changes, then accept the new baseline.
- **Restore.** Set a backup folder relative to the application, an engine, and the required tables. SQLite uses the newest standalone **.sqlite** or **.sqlite.gz** backup and runs `PRAGMA quick_check`. MySQL/MariaDB mode accepts **.sql** or **.sql.gz** dumps that MariaDB can import. It starts a private, temporary MariaDB instance with networking disabled and runs `CHECK TABLE` for required tables. A dump with a `USE` statement must match the configured temporary database name. SQL mode requires locally installed MariaDB server, client, and initialization tools. Upload a single-database logical backup compatible with the installed MariaDB version. Both modes accept up to 256 MiB of unpacked backup, clean up the temporary copy, and preserve the latest successful result.
- **Alerts.** Background checks are opt-in and rotate through monitored profiles at their configured cadence. A condition must appear in two observations before it creates a notification. Repeat alerts respect the profile cooldown. Recovery creates a separate notification. Maintenance mode pauses scheduled profile checks.
- **Isolation.** The agent validates the Webuzo account and domain. Application probes and restore drills run under the hosting account identity inside its cgroup with time, memory and output bounds. Site Profiles do not copy application credentials, queue payloads or database records into the panel.


## Architecture Overview

```
+-----------------------------------------------------------------------------------+
|                                Browser Clients                                    |
|         Admin Panel (`act=uniselv-resman`)     Enduser Panel (`act=uniselv-resman`)|
+-----------------------------------------------------------------------------------+
                                        | (HTTPS / EMPS FastCGI)
                                        v
+-----------------------------------------------------------------------------------+
|                        Webuzo Plugin Layer (PHP 8.1+)                             |
|  - `uniselv-resman.php`: Admin & Enduser Theme Controllers                       |
|  - `api_client.php`: Strictly Isolated UNIX Domain Socket IPC Client             |
|  - `assets/`: Native Responsive UI, SVG Line Charts, Tabbed Views                 |
+-----------------------------------------------------------------------------------+
                                        | UNIX Socket (`/run/uniselv-resman/agent.sock`)
                                        v
+-----------------------------------------------------------------------------------+
|                Privileged Background Daemon (`uniselv-resman-agent`)              |
|  - Systemd Service: MemoryMax=256M, TasksMax=64      |
|  - `collector.py`: High-resolution cgroups v2 delta accounting (10s interval)     |
|  - `ipc_server.py`: Request router with caller authorization & IDOR isolation     |
|  - `schema.py`: SQLite WAL bounded storage (`/var/lib/uniselv-resource-manager/`) |
+-----------------------------------------------------------------------------------+
           |                                                      |
           v                                                      v
+-----------------------+                            +------------------------------+
|   Kernel Cgroups v2   |                            | Native Webuzo & Systemd      |
| `/sys/fs/cgroup/`     |                            | `/var/webuzo/cgroups/<plan>` |
| `<uid>.slice`         |                            | `/bin/webuzo --api`          |
| `golden-<uid>.slice`  |                            | `/etc/systemd/system/*.slice`|
+-----------------------+                            +------------------------------+
```

---

## Key Features

### 1. Enduser Capabilities (`act=uniselv-resman`)
- **Dashboard & Gauge Widgets:** Real-time CPU, memory, read/write I/O throughput, IOPS, and task/thread counts.
- **Accurate CPU Semantics:**
  - 100% CPU strictly represents one full physical CPU core.
  - Dual metrics: Core-equivalent usage and Account Allowance Percentage (`used / quota * 100`).
- **Memory Transparency:**
  - True cgroup v2 kernel accounting (`memory.current`).
  - Clear separation between active anonymous RAM (`memory.stat` `anon`), pagecache (`file`), and swap memory (`memory.swap.current`).
  - Process RSS is never falsely equated to total cgroup memory.
- **Historical Analysis:**
  - 1 Hour, Today, 24 Hours, 7 Days, and 30 Days historical telemetry.
  - Native SVG line charts rendering averages, sampled peaks, and historical limit thresholds without external CDN dependencies.
- **Resource Events:** Plain-language alerts for CPU throttling events, memory pressure, OOM terminations, and task limit exhaustion with exact timestamps.
- **Live Process Inspection & Controlled Stop:**
  - Authenticated view of the customer's PHP workers, cron jobs, and CLI scripts.
  - Redaction of sensitive command-line parameters (passwords, tokens, database credentials).
  - Secure process termination guarded against PID reuse race conditions via `/proc/<pid>/stat` process start-time verification.
- **Diagnostic Snapshots:**
  - Automated event-triggered and periodic high-watermark snapshots.
  - Associated sanitized HTTP request logs and MariaDB query traces.
- **Privacy-Safe Support Export:** One-click export of resource history and diagnostic events with all credentials, session tokens, and passwords scrubbed.

### 2. Admin Governance Capabilities (`act=uniselv-resman`)
- **Server Overview & Golden Shield Headroom:**
  - Aggregated server CPU, RAM, swap, and I/O pressure.
  - Shared aggregate headroom policy: 4 vCPU scales to 340% managed hosting allocation + 60% dedicated system/admin reserve; 1280 MiB RAM physical safety reserve.
  - Throttled queue-load clarity: Server Overview displays `"Queue load from CPU-throttled accounts; cores not saturated"` whenever Load Average exceeds the configured threshold (`queue_load_min_load1`, default `4.0`) while host CPU stays below `queue_load_max_cpu_percent` (default `80%`), distinguishing cgroup-throttled run-queue waiting from true CPU core exhaustion.
  - Protection of system services without assigning a rigid dedicated single core.
- **All-Accounts Inventory:** Real-time table covering all hosting accounts (`ub1` through `ub7`), active plans, kernel CPU/RAM utilization, and synchronization health.
- **Native Plan Synchronization & Audit:**
  - Audits Webuzo plan definitions against live systemd slices and cgroup kernel limits.
  - Direct integration with `/bin/webuzo --api act=resource_limits` to eliminate policy drift.
- **Expiring Temporary Overrides:**
  - Grant temporary plan boosts (e.g. 60 minutes) to resolve urgent spikes.
  - Background daemon automatically reverts to the original native plan upon expiration.
- **External Billing Adapters (WHMCS / Blesta):**
  - Webhook ingestion for plan upgrades/downgrades.
  - Built-in idempotency key deduplication to prevent duplicate execution during billing system retries.
- **Telemetry Storage & Retention Policy UI:**
  - Configurable sliding-window thresholds: Telemetry Samples (default 30d), Diagnostic Snapshots (14d), Resource Throttling Events (30d), Audit Trail Logs (90d).
  - Storage quota monitor: Live progress bar showing exact SQLite database footprint against a 100 MiB safety threshold with table row counts.
  - On-Demand Optimization: One-click "Prune & Optimize Database Now" action triggering WAL checkpoint truncation and filesystem VACUUM.
  - Continuous tracking of daemon RSS memory (bounded by `MemoryMax=256M`).

### 3. Modern 9-Services Diagnostic Suite (`act=uniselv-resman`)
- **Real-Time Interactive Service Matrix:** Instant health status, port binding, and operational diagnostics for 9 modern services:
  - **Redis 6+ In-Memory Store:** Full Redis ACL authentication (`AUTH <username> <password>`) adhering to Webuzo prefix rules (`u_<user>`), eliminating passwordless exposures, hashing tenant secrets (`SHA-256 Hash Stored`), and automatically recovering `/usr/local/apps/redis/users.acl` from root-only durable backups after Webuzo package upgrades.
  - **Supervisor Process Manager:** Resilient process supervision with container-hardened `/var/run/supervisord.pid` inspection bypassing `/proc` `hidepid=invisible` tenant restrictions.
  - **Laravel Queue Workers:** Managed asynchronous worker pools isolated inside tenant cgroups (`golden-<uid>.slice`).
  - **Laravel Horizon:** Redis queue metrics dashboard and worker balance controller.
  - **Laravel Reverb:** Real-time WebSocket broadcasting server with dedicated port allocations.
  - **Laravel Task Scheduler:** Automated recurrence dispatcher eliminating manual crontab drift.
  - **Chrome Browser Engine (Headless):** Google Chrome rendering engine secured under Unix group `uniselv-chrome` (`0750`).
  - **OpenSwoole / RoadRunner:** High-concurrency coroutine HTTP execution runtime with multi-PHP branch discovery.
  - **Cloudflare WARP Local SOCKS5 Proxy:** Dedicated local SOCKS5 proxy (`127.0.0.1:40000` default) strictly isolated by `/usr/bin/warp-cli` lockdown (`0750 root:root`), `nftables` `table inet uniselv_warp` UID filtering, global/per-account/plan governance, CSF outbound UDP diagnostics + Webuzo CSF UI setup steps, and live `cdn-cgi/trace` health verification (`warp=on`) without altering host default routes (`ens3`).
- **1-Click "Test All 9 Services":** Parallel diagnostic suite delivering sub-second execution with visual status pill indicators (`VERIFIED ACTIVE ✓` / `SKIPPED (OPTIONAL)`), plus `WARP_PROXY_URL` generation in **Copy Complete .env** and copyable Laravel, cURL, Node.js, Puppeteer + Chrome, and Python snippets.
- **100% Technical English Help & About Documentation:** Dynamic versioned Admin & Enduser Help/About tabs (`admin_help.php`, `enduser_help.php`) covering Redis `SHA-256` single-display ACL workflow, Chrome Engine ACL governance, Cloudflare WARP Proxy & Webuzo CSF UI configuration (`UDP_OUT`/`UDP6_OUT`, `CSF + Tunnel Check`), dynamic `ss -tulnp` port scanning, live PHP branch discovery, diagnostic runbooks, and `docs/`-optional warning-safe rendering.

### 4. Enterprise Admin Automation & VPS Setup Tools
- **OS Build Preflight Toolchain:** One-click preflight verification and automated background installer for system build tools (`gcc`, `g++`, `make`, `autoconf`, `curl`, `tar`, `unzip`, `git`, `systemd-run`, `composer`, `supervisord`, `redis-cli`) ensuring effortless onboarding on new VPS servers.
- **CSF Egress Detection & Live WARP Tunnel Diagnostics (`1C`):** Inspects `/etc/csf/csf.conf` (`TESTING="0"` and active `csf`) for required outbound UDP ports (`443,2408,4443,8095,8443` in `UDP_OUT`/`UDP6_OUT`), displays step-by-step **Webuzo Admin → ConfigServer Security & Firewall (CSF) → Firewall Configuration** instructions when blocked, and provides a 1-click **CSF + Tunnel Check** (`Re-check CSF & Test WARP`) button verifying CSF egress, `warp-svc` proxy state, and live `cdn-cgi/trace`.
- **Multi-Tenant Redis ACL, Port Registry & Dynamic Host Port Inventory (`3B`):** Dedicated collision-free port blocks (`20000-59990`) and tenant ACL isolation backed by live kernel socket scanning (`ss -H -tulnp`) across Webuzo panel (`2003`, `2005`, `6606`, etc.), web servers, databases, mail, SSH, and plugin allocations—complete with live search, category filters, conflict alerts, **Rescan Server Ports**, and automatic avoidance of already-bound host ports.
- **Zero-Terminal Application Services Matrix:** Manage Supervisor daemons, worker budgets, and scheduled tasks directly from the administrative UI without requiring shell access.

### 5. WebSocket Relay, TLS Client Tools & Customer Feature Switches (v1.7.0)
- **Customer Feature Switches:** Every optional feature (Chrome, WARP, Redis, Reverb, Horizon, WebSocket Relay, TLS client tools and more) works only when the administrator allows it **and** the customer switches it on. Admins see a full per-account matrix; customers get an in-panel notice when something new becomes available.
- **WebSocket Relay (Apache):** Customers route a path on their own domain (e.g. `/app`, `/socket.io`) to one of their own ports, WebSockets included, without `.htaccess` or a terminal. Fixed `<Location>` + `ProxyPass ... upgrade=websocket` template (or `mod_proxy_wstunnel`), written to the Webuzo per-domain include, `apachectl configtest` before a graceful reload, full rollback on failure, 5-minute self-healing, rate limits, and a 3-step live test (port, Apache route, real handshake). No `RewriteMap` or free-form directives.
- **TLS Client Tools (curl-impersonate / Go utls):** Governs binaries already installed on the server with the Chrome model (`uniselv-tlsclient` group, `0750`/`0700`, per-account ACL), health checks, live tests and `TLS_CLIENT_BIN` in **Copy Complete .env**. Off by default; nothing is downloaded.
- **PHP 8.5 + OpenSSL 3.5 Readiness:** Server Capabilities shows the PHP 8.5 version and the OpenSSL versions used by the web pool (preload) and the CLI.
- **Bangla Customer UI:** Full Bangla translation layer and plainer wording on the customer **Resource Usage** page.

---

## Directory Structure

```
uniselv-resource-manager/
├── agent/
│   ├── agent_daemon.py             # Main background daemon entry point
│   ├── collector.py                # Cgroup v2 delta telemetry collector
│   ├── ipc_server.py               # UNIX socket server & authorization logic
│   ├── schema.py                   # SQLite database schema & retention engine
│   ├── platform_manager.py         # Managed Laravel, Redis ACL & Chrome lifecycle manager
│   ├── feature_prefs.py            # Customer Feature Switches (admin grant AND customer choice)
│   ├── extra_features.py           # WebSocket Relay, TLS client tools, PHP 8.5 readiness
│   └── uniselv-resman-agent.service# Systemd service definition (`MemoryHigh=192M`, `MemoryMax=256M`)
├── plugin/
│   ├── info.json                   # Webuzo plugin metadata (`1.9.2`)
│   ├── index.php                   # Plugin bootstrapper & location installer
│   ├── uniselv-resman.php          # Main hook registrations & view controllers
│   ├── api_client.php              # PHP UNIX domain socket client
│   ├── install.php                 # Lifecycle activation & pre-verify healing script
│   ├── deactivate.php              # Lifecycle deactivation script
│   ├── uninstall.php               # Complete purge & cleanup script
│   ├── admin_locations_uniselv-resman.conf # Nginx route for Webuzo Admin
│   ├── enduser_locations_uniselv-resman.conf # Nginx route for Webuzo Enduser
│   ├── views/
│   │   ├── admin_help.php          # Searchable Admin Help & About view
│   │   └── enduser_help.php        # Searchable Enduser 9-Services Guide & About view
│   ├── assets/
│   │   ├── style.css               # Accessible styling (contrast & explicit labels)
│   │   ├── app.js                  # Core frontend controller & SVG chart renderers
│   │   ├── app-*.js                # Feature modules (features, usage, admin, openswoole, platform, services, extras)
│   │   ├── ui.css / ux.js          # Premium UI layer, simple view, hints
│   │   └── i18n-bn.js              # Bangla translation layer
│   └── images/
│       └── logo.png                # Plugin brand asset
├── uniselv-resman-1.9.2.zip        # Release archive for v1.9.2
├── uniselv-resman.zip              # Packaged deployable archive
├── uniselv-resman.zip.sha256       # Cryptographic checksum
├── ARCHITECTURE.md                 # In-depth architectural design
├── USER-GUIDE.md                   # Enduser operational guide
├── ADMIN-GUIDE.md                  # Administrator governance guide
├── ANTIGRAVITY.md                  # Release engineering notes
└── PACK-README.md                  # Packaging overview
```

---

## Installation & Deployment

### Quick Install via Webuzo Admin Panel
1. Download `uniselv-resman.zip`.
2. Navigate to **Webuzo Admin Panel** -> **Plugins** -> **Add New Plugin**.
3. Upload `uniselv-resman.zip` and click **Install**.
4. Click **Activate** to register lifecycle hooks and start the background daemon.

### CLI Deployment (Automation / Root)
```bash
# 1. Extract package to Webuzo plugins directory
unzip -o uniselv-resman.zip -d /usr/local/webuzo/plugins/uniselv-resman

# 2. Run activation hook via Webuzo CLI
/usr/local/emps/bin/php /usr/local/webuzo/cli.php activate-plugin=uniselv-resman/uniselv-resman.php

# 3. Verify daemon health
systemctl status uniselv-resman-agent.service
```

---

## Verification & Testing

Execute the automated Python unit test suite, PHP/JS syntax checks, and ZIP build verification:
```bash
python3 -m unittest discover -p "test_*.py" -v
php -l plugin/uniselv-resman.php && php package_plugin.php
for f in plugin/assets/app*.js; do node --check "$f"; done
```

---

## Security & Isolation Principles

1. **Least Privilege IPC:** Webuzo frontend PHP code executes within the unprivileged `webuzo` user context. Commands and queries communicate exclusively over `/run/uniselv-resman/agent.sock` with strict identity verification.
2. **IDOR & Session Defense:** User identity is enforced at the PHP hook level using `$user['username']`. An unprivileged user cannot forge requests to inspect or stop processes belonging to other accounts.
3. **No Direct Root Shells:** The agent daemon exposes strictly parameter-validated action endpoints; arbitrary shell commands cannot be injected over IPC.
4. **Credential Redaction:** Process lists, command arguments, and export dumps scrub all database passwords, authentication tokens, and user credentials.

---

## Developer & Author

- **Name:** Refat Rahman
- **Website:** [refat.ovh](https://refat.ovh)
- **GitHub:** [@refatbd](https://github.com/refatbd)
- **Telegram:** [@refatbd](https://t.me/refatbd)
- **Facebook:** [rjrefat](https://www.facebook.com/rjrefat/)
- **Instagram:** [@refat_official](https://www.instagram.com/refat_official)

