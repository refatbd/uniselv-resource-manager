## 1.9.3 — 2026-12-14

- **Queue workers no longer set off csf process-time alerts.** csf/lfd emails root about any user process that runs longer than `PT_USERTIME` (1800 s by default). Managed `queue:work` workers used a fixed one-hour `--max-time`, so every worker cycle sent an "Excessive resource usage" email. The worker lifetime now follows `PT_USERTIME`: it is the limit minus a third, with at least 10 minutes left for a running job (Laravel only checks `--max-time` between jobs). That is 1200 s with the default limit, and never less than 300 s or more than 3600 s. Without csf, or with `PT_USERTIME = 0`, the one-hour cycle stays. On start and on every drift check the agent rewrites existing managed queue units to the new value and reloads systemd, without restarting them: each running worker finishes its cycle and exits on its own, and systemd starts the updated command. Horizon, Reverb and voice-relay services are unchanged.
- **The scheduler no longer keeps a process running for days.** A managed scheduler used `artisan schedule:work`, which csf/lfd reported every hour once it passed `PT_USERTIME`. It now starts `artisan schedule:run` at the top of every minute, like a crontab line, and each run ends when its due tasks are done. The unit keeps a small root loop as its clock. Each minute the loop starts the run as the account itself: `setpriv` drops to the account's uid, gid and groups with a clean environment, inside the account's plan slice. Runs may overlap, as under cron, so a slow task never delays the next minute. Laravel site profiles now check for `schedule:run` instead of `schedule:work`. On start and on every drift check the agent moves existing schedulers over, but only while no scheduled task is running, so nothing is cut off. A stopped scheduler gets the new unit and stays stopped, and a unit that was edited by hand is left alone.
- **resman's own unit rewrites are not reported as drift.** When resman rewrites one of its unit files (the queue `--max-time` and the scheduler change above), an accepted Laravel site profile baseline that recorded resman's earlier version of that unit is moved to the new version. A baseline that recorded anything else still reports drift.

## 1.9.2 — 2026-12-13

- **Plan-weighted PHP worker sharing.** When several sites are busy at once, shared PHP workers are now split in proportion to each account's plan instead of equally. Every busy site keeps at least one worker, and a site with open streaming responses keeps one extra (`iso_stream_reserve_workers`). Quiet sites still lend their share to busy ones. Set `iso_share_mode` to `equal` to restore the previous behaviour.
- **Live shrink with no restart.** When a site has to give workers back, the gateway now lowers its limit in place and releases the memory reservation as running requests finish. PHP-FPM is no longer drained and restarted, so OPcache stays warm. A site keeps workers it just grew into for `iso_regrant_hold_sec` (30 s) before a busy, already running neighbour can take them back. Cold, waiting sites are never kept waiting by this hold. Older sites without the live relay still restart, but the gateway now pauses dispatch for at most `iso_regrant_drain_sec` (5 s) instead of `timeout / 20`, which reached 163 s with a 3600 s PHP timeout.
- **Deploys reach busy sites without cutting requests.** A PHP gateway used to keep its old code until it was idle long enough to retire, which a busy site never is. It now notices when `webuzo-isolation.py` is replaced, checks that the new file compiles, and retires at the first moment with nothing in flight or queued. The kept listening socket holds new connections for the gateway systemd starts on the new code. A file that does not compile is reported once (`code_upgrade_blocked`) and the running gateway stays.
- **The agent uses about a third less CPU.** The minute-by-minute runtime check no longer starts the same processes every time: PHP setting values and the OpenSwoole matrix are probed again only when a PHP binary or one of its INI files changes, the gateway journal is read incrementally instead of re-reading the last hour, a passing `httpd -t` is reused while httpd is unchanged, and one `systemctl` call answers all three runtime units of a PHP version. The 5-minute TLS-tool permission sync reads each file's ACL directly and runs `setfacl`/`chgrp` only for entries that differ (it used to run one `setfacl` per account per tool file, about 1,500 processes each time).
- **Visitor disconnects are no longer reported as PHP failures.** When Apache drops a connection (the visitor left, or Apache's own timeout fired) the gateway now logs `client_closed`, which the capacity diagnostics do not count. Genuine relay errors keep `relay_io_error` and now say which side failed (`side: backend` or `client`). The capacity diagnostics also cover the whole last hour of gateway events; before, a 2,000-line sample of the shared journal often covered only part of it.
- **Weekly log rotation no longer fails.** logrotate runs its `postrotate` scripts with a read-only `/etc` (`ProtectSystem=full`), so `/etc/init.d/php-fpmXX reload` for an isolated PHP version stopped half-way and marked `logrotate.service` failed. The reload is now handed to the version's `php-fpmXX.service` unit, which runs the same graceful reload outside the sandbox.
- **Correct request time limits.** The relay budget passed in the unit arguments is no longer reduced a second time (a 120 s pool had become 108 s). Time spent waiting in the queue (`iso_queue_wait_sec`) no longer shortens a request's own run time.
- **Streaming responses.** Server-Sent Events, `application/connect+*`, gRPC, NDJSON and `X-Accel-Buffering: no` responses are recognised. At the time limit a stream is closed cleanly instead of being cut mid-record. A backend that never answered now gets a 504 page instead of an empty reply.
- **Every customer service counts against its plan, and the panel now shows where usage goes:**
  - Supervisor programs, self-tests (Chrome, WARP, TLS client) and panel helpers (artisan check, log trim) now start directly inside the account's plan slice. Privileges are dropped with `setpriv --init-groups`, so the account never inherits root's supplementary groups.
  - The native guard places stray account processes (for example cron jobs) within 2 s instead of 5 s.
  - The native guard now removes D-Bus / AT-SPI helpers that ended Chrome sessions left behind, once they are over an hour old and no browser or user manager of that account is running. Helpers whose binary was upgraded since they started are recognised too.
  - The shared Cloudflare WARP proxy gets a per-account simultaneous connection cap (`warp_max_conns_per_account`, default 64). A changed cap is detected as drift and re-applied.
  - New **Usage by service** card in Enduser → Usage and Admin → Account Usage. It shows current CPU, RAM and processes per service: website PHP, request gateway, queue workers, scheduler, realtime relays, Supervisor, Chrome, browser helpers, cron, terminal, Node.js, Python and PHP CLI. Each service is shown as a share of the plan's CPU and RAM limits, along with the account's WARP traffic.
- **TLS client tools installer.**
  - Downloads are HTTPS-only and size-capped.
  - A download is verified against a pinned SHA-256 (new field) or a checksum published with the GitHub release; a mismatch changes nothing.
  - The new version is staged and swapped in atomically, and the previous version is restored if the swap fails.
  - Links owned by other packages in `/usr/local/bin` are never replaced, and uninstall removes `/opt/curl-impersonate` only when the plugin installed it.
- **Tests and line endings.**
  - The test suite refuses to run as root.
  - System paths of the agent modules are redirected into a temporary sandbox, and tests that genuinely need root are skipped on Linux.
  - The suite passes on Linux as an unprivileged user and on Windows.
  - New `test_php_syntax.py` lints the panel pages with the panel's PHP and the Laravel probe with PHP 8, so a quoting mistake in inline HTML cannot take the panel down.
  - Added `.gitattributes` so deployed files keep LF line endings.

## 1.9.1 — 2026-12-13

- Added configurable restore drills for MariaDB-compatible SQL and compressed SQL backups. The restore runs under the hosting account in an isolated, network-disabled MariaDB instance and verifies the required tables.
- Preserved dots in Laravel queue names and prevented overlapping default-connection queue workers. New site profiles reserve their account port block before services are previewed.
- Updated managed service startup checks to require a stable process and verify that Reverb and voice relay listeners belong to the new unit.

## 1.9.0 — 2026-12-13

- Added Laravel Site Profiles in Webuzo Admin (select a hosting account in the Laravel service fleet) and Enduser (App Services & Tools). Profiles bind an owned domain to an installed Laravel application, a PHP CLI version, and project-specific service previews. Queue connection and queue name are separate. Apply revalidates the preview, respects the account worker budget, and rolls back the systemd change on startup failure.
- Added tenant-scoped Laravel health checks with queue depth, oldest ready database job, reported scheduler and worker heartbeats, managed unit status, and an optional TLS-validated public WebSocket upgrade check for an existing relay.
- Added accepted configuration baselines and drift reports for PHP CLI, account PHP-FPM config, Apache domain config and managed units. Preview and apply can regenerate a managed unit.
- Added opt-in automatic profile sampling with a per-site cadence, independent heartbeat cache stores and keys, queue and heartbeat thresholds, repeat intervals, per-check alerts, and recovery notifications.
- Added isolated SQLite and SQLite gzip restore drills with integrity and required-table checks, bounded temporary storage, and the last successful restore time.
- Corrected Queue and Voice Relay status reporting, separated runtime state from diagnostic readiness, and retained previous systemd failure handling and listener validation.


## 1.8.1 — 2026-12-12

- **Managed OpenSwoole Voice Relay Worker (No-Terminal 1-Click, `agent/platform_manager.py`, `plugin/agent/platform_manager.py`, `plugin/assets/app-extras.js`)**:
  - Added `'voice_relay'` to `SERVICE_TYPES`, `PLATFORM_PERMISSION_KEYS`, `DEFAULT_PLATFORM_SETTINGS['platform_laravel_allowed_types']`, and `ensure_account_port_allocation()` (`voice_relay_port` inside the account's reserved 10-port block).
  - Added `_build_laravel_exec_command()` support for `voice_relay` (`php artisan claude:voice-relay-serve --host=127.0.0.1 --port={port}`) and an inline **Managed OpenSwoole Voice Relay Worker (No Terminal)** 1-click starter in *Enduser Panel → App Services & Tools → WebSocket Relay*.
  - Added upgrade-safe `load_platform_settings()` migration so existing installations with the legacy `'queue,horizon,reverb,scheduler'` setting automatically allow `'voice_relay'` without manual SQLite updates (while preserving explicit custom admin restrictions).
- **WebSocket Relay `/api/ws` Preset & End-User Help Guide (`plugin/assets/app-extras.js`, `plugin/views/enduser_help.php`)**:
  - Added `/app`, `/ws`, `/socket.io`, and `/api/ws` one-click path preset chips in the customer WebSocket Relay form.
  - Updated `#help-topic-guide-wsrelay` with step-by-step OpenSwoole Voice Relay + Apache WebSocket Relay instructions and removed the duplicate help card ID.

## 1.8.0 — 2026-12-12

- **Multi-OpenSSL Manager (Per-Account / Per-PHP-Version Selection, `agent/openssl_runtime.py`, `agent/extra_features.py`, `plugin/assets/app-extras.js`)**:
  - Added per-account, per-PHP-version OpenSSL selection (`Follow Server Default`, `System OpenSSL (3.0.x)`, or installed `UniSelv OpenSSL 3.5+` build) in both the Admin Panel and Enduser Panel, backed by `wpiso-fpm-<php_ver>-<username>.service.d/60-uniselv-openssl-override.conf` and immediate FPM pool restart.
- **Dynamic OpenSSL PHP Version Scoping (`agent/tuning.py`, `agent/openssl_runtime.py`, `agent/agent_daemon.py`)**:
  - Added `openssl_php_versions` (default `php85`, configurable to comma-separated versions or `all`) so WordPress/legacy pools on `php84`/`php82`/`php81` stay on Webuzo's native OpenSSL 3.0.x by default, avoiding `cURL error 56` (`SSL_ERROR_SYSCALL`) with older `curl-7` + `Connection: close` APIs.
- **Side-by-Side Modern `libcurl 8.x` Builder (`core/build-curl.sh`, `agent/openssl_runtime.py`, `plugin/assets/app-platform.js`)**:
  - Added `core/build-curl.sh` to build the latest `curl` release side-by-side in `/usr/local/uniselv-curl/<ver>` against `/usr/local/uniselv-openssl/current` (never modifying Webuzo `curl-7`), with one-click **Install Modern cURL** / **Uninstall Modern cURL** in *Server Capabilities* and automatic `LD_PRELOAD` + `verify()` integration.
- **Dynamic TLS Client Tools Installer (`agent/extra_features.py`, `plugin/assets/app-extras.js`, `ADMIN-GUIDE.md`)**:
  - Added one-click **Install / Reinstall / Update** and **Uninstall** controls in *Apps & Tools → TLS client tools*, auto-detecting host CPU architecture (`x86_64`, `aarch64`, `armv7`) and resolving the latest Linux static `curl-impersonate` release (or custom URL override) into `/opt/curl-impersonate` and `/usr/local/bin`.
- **Clean Deactivate & Uninstall OpenSSL Reversion (`plugin/lifecycle_helpers.php`, `plugin/deactivate.php`, `plugin/uninstall.php`)**:
  - Added `uniselv_revert_openssl_runtime()` so deactivating or uninstalling the plugin immediately removes `50-uniselv-openssl.conf` and `60-uniselv-openssl-override.conf` drop-ins, reloads systemd, and restarts preloaded `wpiso-fpm-*` pools back to native OpenSSL.

## 1.7.0 — 2026-12-11

- **WebSocket Relay: Apache VirtualHost proxy routes without a terminal (`agent/extra_features.py`, `agent/ipc_server.py`, `agent/agent_daemon.py`, `plugin/assets/app-extras.js`)**:
  - **Customer self-service**: customers route a path on one of their own Webuzo domains (for example `/app` for Laravel Reverb or `/socket.io`) to one of their own allocated ports, WebSockets included. Domain ownership is checked against `/var/webuzo/db/domains.db`, ports must be inside the account's 10-port block, paths are strictly validated, and accounts are limited to 10 relays and 12 changes per hour.
  - **Fixed, safe template instead of RewriteMap**: each route is written as a `<Location>` block with `ProxyPass ... upgrade=websocket` (Apache 2.4.47+ through `mod_proxy_http`) or `ws://` through `mod_proxy_wstunnel` when only that is available, inside a marked `# BEGIN/END UNISELV WS RELAY` block in `/var/webuzo-data/apache2/custom/domains/<domain>.conf`. `SSLProxyEngine` is added only for TLS upstreams. Customer-supplied directives and `RewriteMap prg:` are never accepted.
  - **Configtest-gated graceful reload with rollback**: `reconcile_ws_relays()` writes every changed file, runs `apachectl configtest` (restoring all files on failure without touching Apache), then reloads gracefully (restoring and reloading again if that fails). It runs on startup, every 5 minutes and after every permission or switch change, so revoked or switched-off relays leave Apache automatically.
  - **Tests and diagnostics**: customer and admin **Test** checks the app port, the live Apache route and a real WebSocket handshake through the vhost, with a plain explanation for each status code. Admin **Check server** shows the Apache version, modules, configtest result and a preview without reloading.
- **TLS client tools governance: curl-impersonate and Go utls (`agent/extra_features.py`)**:
  - Discovers binaries already present in `/usr/local/bin`, `/usr/bin` and `/opt` (plus admin-added paths) and only uses root-owned files not writable by group or others. The plugin never downloads or installs these tools.
  - Chrome-style access control: `uniselv-tlsclient` group, `0750` when on and `0700` when off, per-account POSIX ACLs, 5-minute drift healing. Off for the server by default.
  - Services health table (`--version`), admin and customer live tests (`cdn-cgi/trace`), and `TLS_CLIENT_BIN` in the customer's **Copy Complete .env** (live relay URLs are added too).
- **PHP 8.5 + OpenSSL 3.5 readiness (`get_laravel_stack_readiness()`)**: new `php85` entry probes `/usr/local/apps/php85/bin/php` with the UNISELV OpenSSL preload (web pool) and as plain CLI, reporting **READY**, **OPENSSL < 3.5** or **NOT INSTALLED** with both versions in Server Capabilities.
- **Customer Feature Switches**: a feature now works only when the administrator allows it **and** the customer switches it on (`agent/feature_prefs.py`, 12 switches including WebSocket Relay and TLS client tools). Admin **Customer Feature Switches** matrix, in-panel notices when a feature becomes available, and server-side side effects (Chrome ACLs, WARP firewall, relays, TLS ACLs) applied on every change.
- **UI and UX**:
  - Styled confirmation dialogs replace all native `confirm()` prompts.
  - WARP per-account **Usage** column (connections and bytes from count-only `nftables` counters).
  - Customer page renamed to **Resource Usage** with plainer wording and a full Bangla translation layer (`i18n-bn.js`, `ux.js`).
  - `app.js` split into `app.js` plus `app-features.js`, `app-usage.js`, `app-admin.js`, `app-openswoole.js`, `app-platform.js`, `app-services.js` and `app-extras.js` (no behaviour change).
- **Help and tests**: new admin guides (`help-topic-wsrelay`, `help-topic-tlsclient`, `help-topic-php85`) and customer guides (`help-topic-guide-wsrelay`, `help-topic-guide-tlsclient`); new `test_extra_features.py` and `test_feature_prefs.py` (129 passing tests across the suite).

## 1.6.3 — 2026-12-06

- **Cloudflare WARP Local SOCKS5 Proxy Governance & UID Firewall (`agent/platform_manager.py`, `agent/ipc_server.py`, `agent/agent_daemon.py`, `plugin/uniselv-resman.php`, `plugin/assets/app.js`, `plugin/views/{admin_help,enduser_help}.php`)**:
  - **Zero-Impact Shared Hosting Isolation**: Provisions `cloudflare-warp` strictly in Local SOCKS5 Proxy mode (`127.0.0.1:40000` default, configurable `1024..65535`) so server default routes (`ens3`), Webuzo, SSH, and hosted websites remain untouched with zero non-WARP performance overhead.
  - **Kernel `nftables` Owner Firewall & CLI Lockdown**: Locks `/usr/bin/warp-cli` (`0750 root:root`) and `/run/cloudflare-warp` socket access, synchronizes `uniselv-warp` group membership, and enforces an isolated `table inet uniselv_warp` allowing only `root` and `platform_warp`-permitted tenant UIDs to reach the proxy port (rejecting unauthorized UIDs with TCP reset).
  - **Admin Lifecycle, Licensing & 5-Minute Self-Healing**: Adds `1C. Cloudflare WARP Proxy Governance & Access Control` with one-click APT install/purge, global enable/disable toggle (stopping `warp-svc` when disabled), proxy port & consumer WARP+ license key / Revert-to-Free controls, per-user permission matrix, admin/enduser `cdn-cgi/trace` health tests, and `reconcile_warp_permissions()` drift healing.
  - **CSF Egress Detection, Webuzo CSF UI Guidance & Persistent Tunnel Check (`get_warp_csf_egress_status`, `recheck_warp_csf_and_connect`)**: Audits `/etc/csf/csf.conf` (`TESTING="0"` and active `csf`) for required outbound WARP UDP ports (`443,2408,4443,8095,8443` in `UDP_OUT`/`UDP6_OUT`), surfaces a live alert banner with exact **Webuzo Admin → ConfigServer Security & Firewall (CSF) → Firewall Configuration** steps when blocked, and exposes **CSF + Tunnel Check** / **Re-check CSF & Test WARP** (`#plt-warp-csf-check-btn`) with a persistent 3-step live check result (`CSF Outbound UDP Ports`, `WARP Daemon & Proxy Tunnel`, `Live Cloudflare Trace warp=on`).
  - **Dynamic Server & Plugin Port Inventory (`3B`, `get_server_port_inventory`, `ss -H -tulnp`)**: Dynamically inspects all live listening sockets across Webuzo, web servers, databases, mail, SSH, and plugin-reserved tenant/service ports, provides real-time search, category filtering (`All`, `Plugin`, `Webuzo & VPS`, `Conflicts`), conflict alerts, and **Rescan Server Ports** (`#plt-rescan-ports-btn`), and prevents `ensure_account_port_allocation()` and `_validate_warp_proxy_port()` from allocating already-bound host ports.
  - **9-Service Modern Stack Suite, Docs & Regression Tests**: Expands the enduser stack suite to 9 services (`Test All 9 Services`, skipping unpermitted/uninstalled WARP cleanly, plus `WARP_PROXY_URL` in `Copy Complete .env`), adds Dashboard/Services WARP cards with Laravel/cURL/Node/Puppeteer+Chrome/Python snippets, updates `admin_help.php`, `enduser_help.php`, `README.md`, `ADMIN-GUIDE.md`, `USER-GUIDE.md`, and `ARCHITECTURE.md`, and adds comprehensive regression coverage in `test_warp_governance.py` (`95` passing tests across the suite).

## 1.6.2 — 2026-12-03

- **Throttled Queue-Load Clarity on Server Overview (`agent/collector.py`, `agent/ipc_server.py`, `plugin/uniselv-resman.php`, `plugin/assets/app.js`, `plugin/assets/style.css`)**:
  - **Queue-Load Classification & Live Dashboard Note**: Added `classify_throttled_queue_load()` (backed in the UI by `uniselv_queue_load_note_state()` in PHP and `getQueueLoadNoteState()` / `updateAdminLoadNotes()` in JS) so Server Overview displays `"Queue load from CPU-throttled accounts; cores not saturated"` right beside Load Averages in the hardware banner and in the `SYSTEM LOAD` card footer whenever 1-minute Load Average exceeds `queue_load_min_load1` (default `4.0`) while host CPU remains below `queue_load_max_cpu_percent` (default `80%`). This clarifies why kernel run-queue load alerts (such as CSF/lfd load emails) can trigger even when CPU cores still have idle capacity because cgroup-throttled PHP workers remain in runnable state (`R`).
  - **Configurable Alert Context Thresholds (`agent/schema.py`, `plugin/install.php`, Feature Settings UI)**: Added `queue_load_note_enabled` (default enabled), `queue_load_min_load1` (valid `1.0..128.0`, default `4.0`), and `queue_load_max_cpu_percent` (valid `10..99`, default `80`) controls under *System & Agent Health → Warning Alert Thresholds*.
  - **Verification & Release Hygiene**: Added `test_queue_load_note.py` covering backend `action_admin_overview` boundary conditions, `action_save_feature_settings` validation, PHP helper output, and Node-executed JS live DOM updates; updated `README.md`, `CHANGELOG.md`, `plugin/info.json`, `plugin/uniselv-resman.php`, and help metadata for `v1.6.2`.

## 1.6.1 — 2026-12-03

- **Elastic PHP-FPM Worker Lease & Fair-Demand Ceiling Alignment (`core/webuzo-isolation.py`, `plugin/core/webuzo-isolation.py`)**:
  - **Root Cause Fixed (`runtime_regrant_error: ValueError`)**: When `accountRuntimeCaps` enabled an `accountCeiling` above Webuzo's global `nativeMaxChildren` (e.g., `grameensh` with `nativeMaxChildren=8, accountCeiling=15` or `uniselvin` with `accountCeiling=21`), `elastic_regrant_plan()` rejected `runtimeMaxChildren > nativeMaxChildren` with `ValueError('Invalid elastic worker lease')`, freezing the proxy dispatch limit at the previous grant (e.g. `9`) and preventing both scaling up under load and shrinking cleanly on idle/RAM changes.
  - **Account-Aware Validation & Fair-Share Bounds**: Updated `elastic_regrant_plan()` to validate `runtimeMaxChildren` against `max(nativeMaxChildren, runtime_ceiling(...), stored_accountCeiling)` (within `1..128`), updated `fair_demand_ceiling()` to honor peer `demand` and `waiting` claims up to each lease's effective `accountCeiling`, and updated `admit()` so elastic regrant tickets and `proxy_limits()` honor `runtime_ceiling` rather than clamping at `nativeMaxChildren`.
- **Golden Slice Aggregate CPU & Per-Account Monotonic Telemetry Precision (`agent/collector.py`, `plugin/agent/collector.py`)**:
  - **Real `golden.slice` Aggregate CPU Tracking**: Replaced the hardcoded `0.0` placeholder in `system_metrics.golden_slice_cpu_percent` with live delta accounting from `/sys/fs/cgroup/golden.slice/cpu.stat` (`usage_usec`).
  - **Loop-Skew Jitter Elimination**: Captured per-account `sample_mono = time.monotonic()` inside `read_user_cgroup()` and computed each user's CPU% and I/O throughput over its exact `user_elapsed` window so diagnostic snapshots or process scans earlier in a collection cycle never artificially inflate subsequent users' CPU readings above their cgroup quota.
- **Documentation, Metadata & Regression Test Coverage**:
  - Added `test_elastic_lease_and_collector.py` covering elastic scale-up above `nativeMaxChildren`, account RAM-downgrade shrinking, peer `accountCeiling` fair-share accounting, elastic ticket `admit()` regranting, and `golden.slice` + per-user `sample_mono` telemetry precision (all 72 unit tests passing).
  - Updated `plugin/info.json`, `plugin/uniselv-resman.php`, `plugin/views/admin_help.php`, `plugin/views/enduser_help.php`, `README.md`, and `CHANGELOG.md` for `v1.6.1`.

## 1.6.0 — 2026-11-26

- **Autonomous Redis ACL Backup, Upgrade Recovery & Self-Healing (`platform_manager.py`, `agent_daemon.py`)**:
  - **Root Cause Fixed (Webuzo Redis Package Upgrades)**: Webuzo's daily upgrade cron (`/usr/local/apps/backup/redis_*`) replaces `/usr/local/apps/redis` and restores `redis.conf` (preserving `aclfile /usr/local/apps/redis/users.acl`), without restoring `users.acl`, causing `redis.service` to abort startup immediately.
  - **Durable Snapshot & Multi-Source Self-Healing**: Implemented `backup_redis_state()` and `reconcile_redis_health()` guarded by `_REDIS_LOCK`. Automatically mirrors validated `users.acl` and `redis.conf` into root-only `/var/lib/uniselv-resource-manager/backups/redis/`, and on startup + every 60s heals missing/empty `users.acl` from the newest valid backup (durable store or `/usr/local/apps/backup/redis_*/users.acl`) merged with SQLite tenant ACLs, or synthesizes ACLs from `/etc/uniselv-resman/redis-admin.json`, `platform_redis_lock_default`, and `redis_acl_accounts`.
  - **Safe Service Recovery**: Enforces `0640` `redis:redis` ownership on `users.acl` and restarts `redis.service` ONLY when enabled and crashed or recovered from broken ACL/conf (strictly respecting intentional administrator `systemctl stop`).
- **Golden Shield Vendor-Upgrade Resilience (`core/golden-shield.py`)**:
  - Added `reconcile_redis_conf_registry()` to allow safe coexistence of `aclfile` in `redis.conf` alongside Golden Shield `shared-files.json` integrity hashes.
  - Added `heal_managed_upgrades()` (integrated into `serve()` 60s cadence and exposed via CLI `heal-upgrades` / `reconcile-redis-conf`) to automatically detect Webuzo upgrades that overwrite `/usr/local/apps/apache2/bin/apachectl` or `redis.conf`, archive the upgraded vendor `apachectl.original`, restore Golden Shield's launcher/Shared Redis directives, and maintain `shared-files.json` hashes.
- **Systemd Transient Scope Leak Elimination (`core/webuzo-isolation.py`, `core/webuzo-session-guard.py`)**:
  - Added `'CollectMode=inactive-or-failed'` (property count `4`, ordered cleanly before the `a(sa(sv))` auxiliary array length `'0'`) to `StartTransientUnit` calls for both `resman-native-u*-p*.scope` and `webuzo-session-u*-p*.scope` so exited short-lived processes never accumulate as `loaded failed failed` units in systemd.
  - Added `cleanup_failed_transient_scopes()` inside `native_cgroup_pass()` and via CLI `cleanup-scopes`.
- **Google Chrome Engine `apt`-Upgrade Permission Self-Healing (`platform_manager.py`, `agent_daemon.py`)**:
  - Added `reconcile_chrome_permissions()` running on agent startup and every 5 minutes to detect unattended `apt` Chrome updates that overwrite `/opt/google/chrome/{chrome,google-chrome}` permissions back to `0755 root:root` and re-apply `0750 root:uniselv-chrome` group lock plus per-user POSIX ACLs (`setfacl`).
  - Added `--quiet` to `systemd-run` inside `run_user_chrome_test()` for cleaner diagnostic error reporting.
- **Platform Ops, API Contract, Database Handle & UI Fixes**:
  - Fixed `agent/platform_manager.py` SQL query referencing non-existent `password` column in `redis_acl_accounts` (`get_enduser_implementation_data`), replaced `Path` `NameError` and non-expanding systemd wildcard globs inside `_refresh_user_process_groups()`, rejected empty/invalid usernames in `ensure_account_port_allocation()`, removed unsafe `raw_dir` fallback in `_parse_user_supervisor_dropin()`, fixed `UnboundLocalError` when `collector=None` in `sync_user_supervisor_scope()`, added dynamic `_discover_available_php_branches()`, and tightened `run_enduser_service_test(..., service='redis')` against missing ACL users via `ACL GETUSER`.
  - Wrapped `sqlite3.connect(db_path)` context managers with `contextlib.closing(...)` across `platform_manager.py` to prevent file-descriptor retention.
  - Fixed `plugin/install.php` so `UNISELV_SKIP_FPM_RELOAD=1` is honored reliably even after INI mutations.
  - Added missing admin endpoint mappings (`cancel_temporary_override`, `install_build_dependencies`) in `plugin/uniselv-resman.php` matching `plugin/assets/app.js` with full CSRF protection, expanded `$long_ops` IPC timeout limits (`90s` admin / `60s` enduser with `set_time_limit` + explicit `timed_out` detection in `plugin/api_client.php`) so ~24s Webuzo override/plan mutations never fail with spurious `"Invalid JSON"` timeouts, filtered `get_active_resource_boosts()` by active statuses so cancelled boosts disappear immediately from the Overview banner, stabilized live-polling banner DOM updates (`_lastBoostsBannerSig`) + synced `#quick-overrides-count`, improved `openOverrideModal` target-account selection & delegated tab click + `scroll-margin` clearance under fixed panel headers, and surfaced `SHA-256 Hash Stored` and Redis offline state clearly in Admin & Enduser UI (`app.js`).
  - Increased `uniselv-resman-agent.service` cgroup headroom (`MemoryHigh=192M`, `MemoryMax=256M`) to accommodate SQLite WAL pagecache during compaction/maintenance.
  - Updated `plugin/views/admin_help.php`, `plugin/views/enduser_help.php`, and `README.md` for v1.6.0: added missing-`docs/` guard preventing PHP warnings on minimal release ZIP installs, documented Chrome Engine governance (`help-topic-chrome`), Redis ACL durable recovery & `SHA-256 Hash Stored` single-display secret policy, `REDIS SERVICE STOPPED` troubleshooting, Golden Shield `heal-upgrades`, `CollectMode=inactive-or-failed` scope hygiene, `Cancel Boost` UI flow, corrected `Current Usage` tab references, and dynamically detected host PHP branches in the OpenSwoole guide.
  - Added parity & contract tests across `test_platform_manager.py` and `test_native_reload.py` (all 67 tests verified passing).

## 1.5.3 — 2026-11-22

- **Autonomous Webuzo Default PHP OS Symlink Governance & Zero-Drift CLI Alignment**:
  - **Dynamic OS Symlink Synchronization**:
    - Webuzo MultiPHP and Service Manager configure the default web handler (`$globals['WU_DEFAULT_PHP']` in `/usr/local/webuzo/universal.php`), but native control panel updates leave operating system CLI paths (`/usr/local/bin/php`, `/usr/bin/php`, `php-cgi`, `phar`, `phar.phar`, `phpize`, `php-config`) pointing to older legacy default engines (e.g. PHP 8.2). This caused backend Composer checks, Artisan commands, and crons to crash with version mismatches (`Your Composer dependencies require a PHP version ">= 8.4.1". You are running 8.2.36.`).
    - Implemented autonomous OS symlink governance in `agent/runtime_governance.py` (`detect_webuzo_default_php` & `sync_default_php_symlinks`), `core/webuzo-isolation.py`, and `plugin/lifecycle_helpers.php` (`uniselv_sync_default_php_symlinks`).
    - Whenever the Webuzo Default PHP version is selected or modified (e.g., switched from 8.2 to 8.4 or 8.4 to 8.3), the agent autonomously detects the configuration change and harmonizes all OS CLI binaries in `/usr/local/bin` and `/usr/bin` to match.
  - **Atomic POSIX Symlink Replacement & Drift Healing**:
    - Employs atomic staging via process-isolated temporary symlinks (`<binary>.uniselv-tmp.<pid>`) and POSIX `os.replace`, entirely eliminating race conditions, broken symlinks, or service interruptions during active cron jobs or web updates.
    - Autonomously detects and heals dangling, circular, or missing symlinks, and safely resolves drift without unnecessary filesystem writes when symlinks already match the target binary.
  - **Multi-Layer Lifecycle & Daemon Integration**:
    - Integrated into `runtime_governance.py`'s 60-second periodic `reconcile()` loop, populating `report['defaultPhp']` in the governance snapshot.
    - Integrated into `agent_daemon.py`'s startup enforcement boundaries (`ensure_startup_enforcement_boundaries`) for immediate alignment on system boot.
    - Integrated into `core/webuzo-isolation.py` (`heal_environment` and CLI `sync-default-php`) and `plugin/install.php` for seamless deployment during plugin activation/upgrades.
  - **Automated Verification & Unit Test Suite**:
    - Added comprehensive automated test suite `test_default_php_symlink_governance.py` covering detection from `universal.php`, installed engine fallback, missing symlink creation, drifted symlink healing, dangling link recovery, idempotency, and dynamic version switching. All 58 tests in the repository pass with 100% success.

## 1.5.2 — 2026-11-20

- **Autonomous Environment Healing, Strict INI Permission Defense & Duplicate Extension Sanitization**:
  - **Zero-Manual-Intervention INI Permission Self-Healing**:
    - Webuzo panel and system scripts execute CLI checks (`php -r "echo phpversion();"`) under the unprivileged `webuzo` user (`uid=999`). When package updates or file edits set `/usr/local/apps/<version>/etc/php.ini` or `/usr/local/apps/<version>/etc/php.d/*.ini` to restrictive permissions (`0750 root:root`), the unprivileged user is blocked from reading the main `php.ini` or module prerequisites (such as `curl.so` and `sockets.so`), causing fatal startup warnings like `PHP Startup: Unable to load dynamic library 'openswoole.so' ... undefined symbol: curl_ce`.
    - Implemented continuous autonomous INI permission defense in `core/webuzo-isolation.py` (`heal_environment`), `agent/runtime_governance.py` (`heal_runtime_environment`), and `agent/openswoole_manager.py` (`discover_php_versions` & `sync_ini_for_active_versions`). Restrictive permissions are automatically healed to `0644` without requiring any manual terminal or root commands.
  - **Duplicate Extension Conflict Resolution in `extra.ini`**:
    - Webuzo's native extension manager appends `extension=openswoole.so` and other module directives directly into `/usr/local/apps/<version>/etc/php.d/extra.ini`. When `openswoole.ini` also exists or when Webuzo re-adds already loaded modules, PHP emits `Module already loaded` or ordering conflict warnings.
    - Added automated sanitization in `heal_environment`, `heal_runtime_environment`, and `sync_ini_for_active_versions`: cleanly strips duplicate `extension=openswoole.so` from `extra.ini` whenever `openswoole.ini` is present and deduplicates any repeated extension directives (e.g. `igbinary.so`).
  - **Compiled Extension Directory Symlink Resilience**:
    - Handled cases where Webuzo's compiled extension path (`lib/extensions/no-debug-non-zts-*`) becomes an empty folder instead of pointing to `ext/`, auto-creating the required directory symlink so modules load properly regardless of how Webuzo configures paths.
  - **Periodic Background Daemon Integration & Action Interception**:
    - Wired `heal_runtime_environment` and `heal_environment` into `agent/runtime_governance.py`'s periodic `reconcile()` loop, `agent_daemon.py`, and `core/webuzo-isolation.py`'s `action()` and `supervise()` handlers, ensuring the server environment self-heals continuously.
  - **Automated Test Suite Expansion**:
    - Added comprehensive unit test coverage in `test_autonomous_environment_healing.py`. All 54 tests pass cleanly.

## 1.5.1 — 2026-11-20

- **Autonomous Launcher Drift & Corrupted Symlink Self-Healing System**:
  - **Zero-Manual-Intervention PHP Launcher Resilience**:
    - Completely eliminated the need for manual administrator intervention (`webuzo-isolation.py repair-launchers`) when Webuzo updates, package managers, or operational scripts overwrite, delete, or create circular/broken symlinks on PHP launchers (`/usr/local/apps/<version>/bin/fpmctl`).
    - Added self-healing in `webuzo-isolation.py _onboard(version)`: detects circular or invalid symlinks (`ctl.is_symlink()`), safely unlinks them without failing or aborting, archives vendor scripts, and deploys the managed wrapper.
    - Integrated real-time launcher recovery into `webuzo-isolation.py action(version, command)`: automatically intercepts `assert_launcher` drift/corruption during `start`, `restart`, `reload`, and `status` lifecycles and self-heals in-flight via `onboard(version)`.
    - Integrated dynamic supervisor self-healing in `webuzo-isolation.py supervise(version)`: the 1-second supervisory loop automatically detects launcher overwrites while the service is running and restores the managed wrapper atomically without dropping active tenant worker pools.
  - **Pathlib & Governance Scanner Fault-Tolerance**:
    - Hardened `runtime_governance.py installed()`: removes hard dependency on `bin/fpmctl.is_file()`, correctly recognizing installed PHP engines whenever `bin/php`, `sbin/php-fpm`, and `etc/php-fpm.conf` exist.
    - Wrapped launcher status checks in defensive try/except blocks to eliminate unhandled `OSError` (Errno 40: Too many levels of symbolic links) and decode errors.
    - Prioritized launcher and service recovery before INI drift checks in `reconcile()`, ensuring customized `php.ini` directives never block autonomous launcher restoration.
  - **Telemetry & Process Scanner Performance Optimization**:
    - Throttled runaway watchdog, OpenSwoole policy enforcement, and platform containment scans to 15-second cadences in `agent_daemon.py`, substantially reducing CPU load.
    - Cached Webuzo user plan limits with a 30-second TTL and switched `/proc` user discovery in `collector.py` to single-pass `os.scandir` collection.
  - **Automated Verification & Test Suite Expansion**:
    - Added `test_launcher_drift_auto_repairs_during_action` in `test_native_reload.py` verifying that lifecycle actions seamlessly trigger autonomous recovery upon launcher drift.
    - 100% pass rate across all 51 automated unit tests (0 failures, 0 errors).

## 1.5.0 — 2026-11-17

- **Precision Operations Console, Universal Theme Parity & Linux Containerization Hardening Edition**:
  - **Universal Table Cell Text-Wrap & Layout Overflow Defense**:
    - Introduced `.uniselv-perm-code` with strict `white-space: nowrap !important; word-break: normal !important; overflow-wrap: normal !important;` across all table codes, eliminating mid-word hyphenation/breaking on identifier strings (e.g., `can_export_diagnostics`, `can_stop_processes`, `platform_laravel_horizon`, `platform_laravel_scheduler`, `platform_supervisor`).
    - Expanded responsive grid minimum width from `minmax(460px, 1fr)` to `minmax(580px, 1fr)` on Role & Account Permissions Governance (`#tab-integrations`), ensuring two-column grids stack gracefully on standard viewports without squeezing columns out of view.
    - Standardized vertical center alignment (`vertical-align: middle;`) and horizontal scrolling protection (`overflow-x: auto !important; -webkit-overflow-scrolling: touch;`) on all `.uniselv-table` and `.uniselv-field-table` containers.
  - **Total Eradication of Rogue Blue Colors & Focus Ring Hardening**:
    - Eliminated intrusive 3px solid royal blue outlines (`#2563eb`) on `:focus` and `:focus-visible` elements, replacing them with theme-compliant primary accents (`var(--uniselv-primary)`) and subtle brand glows (`box-shadow: 0 0 0 2px var(--uniselv-primary-soft)`).
    - Purged hardcoded `#2563eb`, `#3b82f6`, and `#1d4ed8` across all components: developer credits, OpenSwoole/Platform background job status indicators, CPU gauges, liquid circular progress waves, sparkline SVGs, toast info icons, modal icons, and quickstart badges.
    - Updated default brand primary color fallback in PHP and JavaScript from `#2563eb` to dark teal `#176B5B`.
  - **Systemic Margin & Responsive 24px Container Padding Alignment**:
    - Restored full 24px horizontal breathing room (`padding: 16px 24px 76px 24px`) on `.uniselv-container` (with 14px mobile fallback), permanently resolving 0px edge-bleeding on `#tab-processes`, `#tab-history`, `#tab-accounts`, and `#tab-analytics`.
    - Wrapped naked toolbar controls, range presets, and table sections in semantic `.uniselv-card` elements for unified elevation and spacing.
  - **High-Contrast Dark Mode Alert & Status Box Parity**:
    - Bound `.uniselv-alert-box.alert-success`, `.alert-warning`, `.alert-danger`, and `.alert-info` to deep dark slate surfaces (`#13271f`, `#2a2211`, `#2d1618`, `#102336`) with matching high-contrast borders and text in Dark Mode, eliminating washed-out mint/white backgrounds.
    - Updated documentation table borders in `admin_help.php` and `enduser_help.php` from `#f1f5f9` to `var(--uniselv-border)`.
  - **Linux `/proc` Containerization & Automated Test Safety Guards**:
    - Added defensive directory inspection guards (`os.path.isdir('/proc')`) in `openswoole_manager.py` (`scan_openswoole_processes`) and `ipc_server.py` (`action_admin_out_of_boundary`), ensuring graceful execution and preventing unhandled `FileNotFoundError` on non-Linux or mock test environments.
    - Verified all 50 automated tests across `test_platform_manager.py`, `test_openswoole_governance.py`, `test_telemetry_history.py`, and `test_native_reload.py` pass with 100% success rate (0 failures, 0 errors).
  - **Exhaustive 19-Tab Programmatic Live Audit**:
    - Audited 100% of all 12 Admin tabs and 7 Enduser tabs in both Light and Dark modes via Chrome DevTools MCP computed style assertions on live production server `51.79.144.93`. Verified zero rogue blues, zero wrapping codes, and zero unhandled overflows.

## 1.4.3 — 2026-11-16

- **Production Hardening & Universal Button / Grid / Table Alignment Parity**:
  - **Button Dimension & Alignment Parity**:
    - Standardized `.uniselv-cpanel-btn`, `.uniselv-cpanel-select`, and `.uniselv-btn` to strict 34px height and flexbox centering (`display: inline-flex; align-items: center; justify-content: center; padding: 6px 14px; font-size: 0.85rem; font-weight: 600; border-radius: 6px;`).
    - Resolves vertical misalignments between toolbar select boxes (34px) and buttons (previously 26px) across Admin Analytics, Enduser Usage, Snapshots, and Notifications.
  - **Universal Dark-Mode Button Theme Armor**:
    - Eliminated legacy hardcoded `#ffffff` backgrounds on `.uniselv-cpanel-btn`, binding all control buttons to theme-adaptive semantic variables (`var(--uniselv-bg-card)`, `var(--uniselv-text-main)`, `var(--uniselv-border)`).
    - Resolves white-box button glitches on `Refresh`, `Refresh Processes`, Snapshots `«` / `»` toolbar, `⚡ Kill Stuck CLI Tasks`, and `Refresh OpenSwoole`.
  - **Pagination Contrast & Legibility Hardening**:
    - Hardened `.uniselv-page-btn.active` in dark mode to pair bright seafoam green (`#72BDAA`) with deep slate text (`#101714`), elevating contrast ratio from 2.19:1 to >8.5:1 (WCAG AAA compliant).
  - **Dynamic Table Loading & Empty State Immunization**:
    - Protected loading states and empty messages (e.g. `Loading hourly usage records...`, `No active background processes...`) against dark Bootstrap text overrides, ensuring crystal-clear readability.
  - **Chart Grid Line Semantic Adaptation**:
    - Modernized SVG chart horizontal grid line generation in `app.js` to adaptively use `var(--uniselv-border, #e2e8f0)` via class `uniselv-chart-grid-line`.
  - **Exhaustive 20-Screen Full-Page Visual Verification**:
    - Audited 100% of all Admin tabs (`#overview`, `#accounts` + `uniselv-override-modal`, `#analytics` subtabs 1 & 2, `#audit`, `#goldenshield` + `uniselv-golden-modal` & `uniselv-restore-modal`, `#capacity`, `#reports`, `#integrations`, `#auditlog`, `#openswoole`, `#platform`, `#health`, `#help`) and Enduser tabs (`#dashboard` + `uniselv-service-config-modal`, `#processes`, `#history`, `#snapshots`, `#notifications`, `#services`, `#help`) in both Light and Dark modes via full-page screenshots on live host `51.79.144.93`.

## 1.4.2 — 2026-11-16

- **Exhaustive Universal Light & Dark Mode Coverage Across All Tabs, Subtabs & Modals**:
  - **Complete Source Code Sanitization**:
    - Replaced 461 hardcoded legacy inline CSS styles (`#ffffff`, `#f8fafc`, `#1e293b`, `#475569`, `#64748b`, `#e2e8f0`) with semantic CSS custom properties across `uniselv-resman.php`, `assets/app.js`, `views/admin_help.php`, and `views/enduser_help.php`.
    - Eliminates inline style specificity collisions (`1,0,0,0`) that previously overrode theme stylesheets on dynamically generated DOM nodes.
  - **Master Catch-All Universal Theme Immunization System**:
    - Appended 600+ lines of comprehensive theme armor in `assets/style.css` guaranteeing 100% coverage across all 13 Admin tabs, 7 Enduser tabs, nested diagnostic snapshot subtabs (`procs`, `db`, `http`), analytics subtabs, and documentation category filter pills.
    - Added high-specificity attribute overrides (`[style*="background:#fff"]`, `[style*="color:#1e293b"]`) ensuring any asynchronously injected third-party HTML strictly obeys the active theme.
  - **Standalone Dynamic Modal Theme Inheritance**:
    - Resolved modal detachment where dynamic elements (such as `uniselv-service-config-modal` and `UniselvModal.confirm`) appended to `document.body` were escaping `.uniselv-container[data-theme]`.
    - Integrated multi-level theme propagation: updated `applyTheme` to stamp `data-uniselv-theme` across `document.body` and modal overlays, and appended modals within `.uniselv-container` where available.
    - Verified all modals (`uniselv-override-modal`, `uniselv-golden-modal`, `uniselv-restore-modal`, `uniselv-service-config-modal`) render with full dark/light palette compliance.
  - **Unified Documentation Header & Typography Contrast**:
    - Migrated `.uniselv-help-header` from a static dark gradient to theme-adaptive semantic cards (`var(--uniselv-bg-card)` and `var(--uniselv-border)`), ensuring crystal-clear readability and contrast in both Light and Dark modes.

## 1.4.1 — 2026-11-16

- **Precision Operations Console & Modern Micro-Animations**:
  - **Full Light & Dark Theme Governance Engine**:
    - High-density semantic design tokens strictly scoped to `.uniselv-container[data-theme="light|dark"]`.
    - Zero style leakage into host Webuzo chrome, side navigation, or adjacent third-party plugins.
    - Zero Flash of Unstyled Content (FOUC) anti-flicker architecture with instant inline `data-theme` bootstrap and `localStorage` (`uniselv_theme`) persistence.
    - User-controlled Light (default for first-time visitors) and Dark switcher with sun/moon SVG icons and 360° hover micro-rotation.
  - **Modern Animated Telemetry & Hardware Headroom**:
    - High-precision gauge dial arcs with spring damping easing (`cubic-bezier(0.34, 1.56, 0.64, 1)`).
    - Dedicated **Host Hardware & Golden Shield Headroom Banner** on Admin Server Overview showing physical processor core count, total RAM, load averages, and reserve headroom.
    - Animated live telemetry radar pulse indicator (`uniselvPulse`) with sub-second heartbeat.
    - Micro-interaction card hover lifts (`translateY(-3px)`) and subtle elevation shadows with hardware acceleration (`will-change: transform, box-shadow`).
    - Full accessibility compliance with `prefers-reduced-motion` defense automatically disabling animations for sensitive users.
  - **Comprehensive Contrast Hardening Across All 20 Screens**:
    - Immunized typography against Webuzo host Bootstrap overrides (`color: var(--uniselv-text-main)`).
    - High-contrast SVG telemetry chart grid lines, ticks, and axis labels in dark mode.
    - Deep dark slate surfaces for 8-Services Modern Stack Suite, Laravel services, snapshot viewers, and command code snippets (`.uniselv-cmd-text`).
    - Verified responsive reflow across 1440px desktop, 1024px tablet, and 390px mobile viewports.

## 1.4.0 — 2026-11-16

- **Modern 8-Services Diagnostic Suite & Enduser Dashboard**:
  - **Comprehensive 8-Services Telemetry & Testing Grid**: Dedicated real-time diagnostic cards, status pills, and interactive test triggers for all 8 modern application services:
    - **Redis 6+**: High-performance multi-tenant in-memory cache and session store with Redis ACL isolation and custom port/password testing.
    - **Supervisor Process Manager**: Process supervision daemon detection, world-readable `/var/run/supervisord.pid` inspection bypassing `/proc` `hidepid=invisible` tenant boundaries, and daemon health tracking.
    - **Laravel Queue Workers**: Asynchronous jobs & high-throughput worker orchestration with cgroup isolation.
    - **Laravel Horizon**: Redis queue monitoring dashboard, metrics, and balancing daemon.
    - **Laravel Reverb / WebSockets**: Real-time bidirectional event broadcasting server.
    - **Laravel Task Scheduler**: Native recurring crontab and command dispatcher.
    - **Chrome Browser Engine (Headless)**: Google Chrome PDF/image rendering engine with dedicated `uniselv-chrome` (0750) group governance.
    - **OpenSwoole / RoadRunner**: Coroutine-based asynchronous PHP HTTP runtime engine.
  - **1-Click "Test All 8 Services" Execution**: Simultaneous diagnostic ping delivering sub-second feedback and clear visual state transitions (`VERIFIED ACTIVE ✓`).
  - **Container-Safe Multi-Tenant Isolation**: Hardened `/proc` scanner and PID file lookup guaranteeing non-root users (`uniselvin`) can verify daemon status without privilege escalation.
  - **Native Redis 6+ Multi-Tenant ACL Support**: Full support for `AUTH <username> <password>` commands adhering to Webuzo prefix enforcement (`u_<username>`) and preventing default passwordless access.
- **Enterprise Webuzo Admin Automation & Governance**:
  - **OS Build Preflight Toolchain & One-Click VPS Installer**: Full toolchain health checks (`gcc`, `g++`, `make`, `autoconf`, `curl`, `tar`, `unzip`, `git`, `systemd-run`, `composer`, `supervisord`, `redis-cli`) with automated background installation buttons (`One-Click Install OS Build Deps`, `Reinstall/Verify Composer`, `Install Full Toolchain + Composer`) ensuring zero-friction setup for new VPS owners.
  - **Chrome Browser Engine Governance**: Google Chrome `157.0.8103.78`, Group `uniselv-chrome` (0750 mode). Global master switch, multi-tenant permission matrix with 1-click Grant/Revoke access control.
  - **Laravel Stack & Supervisor Matrix**: Supervisor daemon, queue workers, Horizon, Reverb WebSocket, and Scheduler lifecycle management (Install, Activate/Deactivate, Restart, Test) with global policy checkboxes and per-user permission dropdowns.
  - **Redis ACL Tenant Isolation & Port Registry**: Multi-tenant ACL isolation with dedicated prefix enforcement (`u_<username>` with prefix `<username>:*`), passwordless protection, and automated port allocation registry across `20000-59990`.
- **100% Technical English Documentation & Zero-Terminal Help**:
  - Cleaned and expanded `#help` documentation tab to 23,850 characters of pristine technical English (zero Bengali, zero non-English strings).
  - Comprehensive, beginner-friendly yet technically deep developer guide covering copy-paste `.env` configurations, Supervisor daemon program blocks, and client-side setup instructions without requiring terminal or SSH access.

## 1.3.2 — 2026-11-14

- **High-Performance Daemon & CPU Overhead Reduction**:
  - **Single-Pass `/proc` Scan in Watchdog ($56\times$ Speedup)**: Replaced $O(U \times N)$ repeated `/proc` directory walks with a unified single-pass `os.scandir` with UID grouping, skipping idle accounts and reducing watchdog execution time from 131.36 ms down to 2.35 ms.
  - **In-Memory TTL Caching (30s)**: Added TTL caching to `get_webuzo_users()` and `get_user_limits()`, eliminating over 100 redundant filesystem disk reads and dozens of `pwd.getpwnam` syscalls every 5 seconds.
  - **Throttled Policy Enforcement Cadence**: Decoupled ultra-lightweight real-time metric sampling (`collect_step()`, 5s) from heavy `/proc` process scans, runaway watchdog, and policy enforcements (`enforce_runtime_policies()` and `enforce_platform_tick()`), throttling the latter to a 15-second cadence.
  - **Eliminated Redundant Atomic fsync Writes**: Introduced SHA-256 state hashing for `export_policy_manifest()`, skipping disk writes and filesystem barriers entirely when policy configurations remain unchanged.
  - **Early Process Pruning in OpenSwoole & Platform Scanners**: Filtered out standard `php-fpm`, `httpd`, and `nginx` workers by `comm` prior to executing expensive `os.readlink('/proc/[pid]/exe')` and `cmdline` reads.
  - **Golden Shield Subprocess Spawning Throttled**: Reduced `constrain_customers()` execution frequency in `golden-shield.py serve()` from every 2 seconds to every 60 seconds, drastically reducing `systemctl show` forks and systemd CPU load.

## 1.3.1 — 2026-11-14

- **Chrome & Automation Telemetry Hub (Enduser Dashboard)**: Added real-time Chrome engine telemetry directly to Tab 1 (Main Dashboard), featuring live active task counts, dedicated RAM (RSS) gauge, runtime lifecycle duration, and one-click health smoke test and memory recycle buttons.
- **Section 5 Visual Telemetry Grid**: Redesigned Enduser App Services Section 5 with a 4-card telemetry grid showing engine version, active lifecycle duration, dedicated RAM consumption, and cgroup concurrency budget.
- **Isolated Smoke Test Profile & Concurrency Limiter Exemption**: Disengaged `--user-data-dir` lock contention during live smoke tests by executing within temporary sandboxed profile paths (`--headless=new`). Exempted shell wrappers (`bash`, `sh`, `systemd-run`) and transient test runs from being miscounted as Chrome root browser instances.
- **Ghost Plugin Removal & Packaging Cleanliness**: Purged orphaned backup folders from Webuzo plugins directory, ensuring only legitimate registered plugins appear in the Webuzo admin catalog.
- **Omnibridge Real-Time Permission Re-Check**: Implemented live permission ping and binary re-verification in Omnibridge dashboard, eliminating stale in-memory cached error states upon permission re-grant.

## 1.2.8 — 2026-11-13

- Added Chrome Browser Engine (Google Chrome / Chromium) governance and isolation across Admin and Enduser panels.
- Automated one-click installation and safe uninstallation of Google Chrome and required headless rendering libraries.
- Linux group-level access control (`uniselv-chrome` with 0750 permissions) ensuring unauthorized tenants receive immediate kernel-level permission denial.
- Global master kill-switch toggle with immediate revocation and process termination across tenants.
- Per-account access control matrix in Admin panel with instant synchronization to OS groups and DB permissions.
- Interactive Enduser panel suite: live smoke test diagnostics, zombie process killer, running instance tracker, and copy-ready integration snippets for Spatie Browsershot, Puppeteer, and native PHP.
- Enforced background daemon watchdog terminating rogue/unauthorized chrome processes and containing authorized ones inside `golden-<uid>.slice`.

## 1.2.7 — 2026-11-13

- Add an authenticated HTTPS billing webhook endpoint with HTTP status codes.
- Keep credentials local during policy export and import, validate bundle structure and report service restore failures.
- Support the legacy OpenSwoole HTTP server class in self-tests and run managed Laravel CLI probes as the tenant.
- Allow more time for Bulk Sync and policy import requests.

## 1.2.6 — 2026-11-13

- Expose an ownership-scoped account list on the Webuzo Resource Usage page for directly authenticated resellers.

## 1.2.5 — 2026-11-13

- Group history reads into bounded SQLite batches and omit unused hourly details from the tenant chart view.

## 1.2.4 — 2026-11-13

- Use indexed latest-sample reads in the admin overview and accounts list.
- Reuse Golden Shield overview probes for up to three seconds during concurrent requests.
- Fetch live dashboard metrics without recalculating diagnostics on every browser poll.

## 1.2.3 — 2026-11-13

- Verify tenant ownership and registered upstreams for Reverb. Use Webuzo domain includes and roll back failed reloads.
- Protect platform mutations with POST and CSRF checks. Preserve unrelated cron entries and run log trimming with tenant permissions.
- Scope Redis ACL commands, persist Webuzo ACL changes, and replace destructive probes with ACL DRYRUN.
- Refresh telemetry on dashboard entry and support keyboard navigation between tabs.

## 1.2.0 — 2026-11-12

- Add full Platform Operations & Zero-Terminal Application Services suite across Admin (**Platform & Laravel** tab) and Enduser (**App Services & Tools** tab):
  1. **OS Build Preflight & One-Click Toolchain/Composer Installer**: checks `gcc`, `g++`, `make`, `autoconf`, `pkg-config`, `libssl-dev`/`libcurl4-openssl-dev`/`zlib1g-dev`, and SHA-384 verified `composer` binary with background apt/dnf installation.
  2. **One-Click Managed Laravel Services**: automatic Laravel project discovery, plan-proportional worker budgets, and one-click Install/Enable/Disable/Start/Stop/Restart/Remove/Logs/Test for **Laravel Queue Workers** (`queue:work`), **Laravel Horizon** (`horizon`), **Laravel Reverb WebSocket** (`reverb:start`), and **Laravel Scheduler** (`schedule:work`) running inside `User=<account>` + `Slice=golden-<uid>.slice`, plus Admin live ephemeral worker self-test.
  3. **Node.js / Python / Manual Laravel Daemon Cgroup Containment & Budget Guard**: `/proc` detection and automatic `systemd-run`/`golden-<uid>.slice` containment with concurrency caps.
  4. **Per-Account Port Registry & Socket Isolation**: collision-free 10-port blocks (`20000–59990`) + `/run/uniselv-apps/<user>` + reverse-proxy snippet.
  5. **Per-Account Isolated Redis ACL Governance**: prefix-locked `u_<user>` ACLs (`~<user>:*` with dangerous admin commands disabled), persisted via `aclfile` + `ACL SAVE`, live cross-tenant `NOPERM` verification test, `.env` snippet, and opt-in `default` user lockdown.
  6. **Heavy Background Binary Concurrency & Timeout Guard**: enforces slice containment, max concurrency, and max runtime for `chromium`/`headless_shell`/`wkhtmltopdf`/`ffmpeg`/`libreoffice`.
  7. **App Log Bloat & Inode Watchdog**: monitors `/home` inodes and oversized tenant logs with symlink-safe tail truncation.
  8. **Server-to-Server Policy Migration Export / Import**: secret-free JSON bundle export, dry-run preview, transactional apply, and managed service re-provisioning.
  9. **Per-Account /run/uniselv-apps/<user>/ports.json Auto-Export**: atomic metadata emission (`0640` permissions, non-secret port allocations, socket dir, and Redis prefixes) with boot-time self-healing for zero-configuration client app detection (REVERB_PORT, OCTANE_PORT, HORIZON_METRICS_PORT).

## 1.1.43 — 2026-11-12

- Promote OpenSwoole Governance to a dedicated top-level **OpenSwoole** Admin tab with quick-jump links from System Health, live PHP/INI/toolchain readiness diagnostics (`openswoole_diagnostics`), one-click ephemeral loopback & cgroups v2 end-to-end self-test (`openswoole_selftest`), plan/account task-worker override controls, account-scoped Octane/OpenSwoole launch snippet generator, and an audit & enforcement event log table.

## 1.1.42 — 2026-11-12

- Add OpenSwoole Governance & Multi-PHP Automation: automatically discover and compile compatible PECL OpenSwoole releases inside isolated transient systemd units, copy `.so` into each PHP version's true `extension_dir`, auto-enable OpenSwoole on newly installed Webuzo PHP branches, enforce `golden-<uid>.slice` cgroups v2 containment and plan-proportional worker budgets, and expose full Admin and Enduser UI controls.

## 1.1.41 — 2026-11-10

- Bound concurrent history scans, share identical in-flight results and briefly cache successful history responses. Accept up to 24 Agent IPC clients and return a retryable response when history capacity is busy.

## 1.1.40 — 2026-11-10

- Speed up concurrent history reads by aggregating bounded ranges through the existing SQLite index instead of sorting raw samples by computed bucket.

## 1.1.39 — 2026-11-10

- Fix in-place upgrades on servers with an existing PHP isolation runtime. Use the generator profile when provisioning a new runtime and verify the running isolation, PAM and Golden Shield configuration during upgrades.

## 1.1.38 — 2026-11-10

- Reconcile Golden Shield checksums for account slices changed by the proportional CPUWeight migration. Back up the registry and preserve the drift guard for unrelated changes.
- Verify that a process has exited before reporting success. Report signal failures instead of recording a successful stop.
- Roll up telemetry by account and minute after 48 hours while preserving weighted averages, peaks and event counts. Protect the newest hour under storage pressure and compact SQLite after measuring reusable pages.
- Aggregate history in SQLite and limit charts to 300 points. Ignore stale responses when switching accounts or time ranges and display retry controls on read failures.
- Show host CPU usage separately from hosting allocation and timestamp the Top Resource Consumers samples. Add keyboard-operated sample inspection and time labels to history charts.
- Improve mobile navigation, Bengali locale handling, notification timestamps and status colors. Show scheduled reports as Generated and distinguish live telemetry from the last sample.

## 1.1.37 — 2026-11-05

- **Storage-Bounded SQLite Telemetry Engine (`collector.py`):**
  - Implement active database storage quota enforcement honoring `retention_max_storage_mib` (default 100 MiB).
  - Automatically downsample historical telemetry older than 48 hours to 1-minute averages (deleting 11 out of 12 raw 5s samples), reclaiming 91.6% storage while preserving smooth long-term chart visibility.
  - Progressive batch pruning of oldest excess samples coupled with transactional WAL checkpoint truncation and filesystem VACUUM whenever disk footprint exceeds configured safety thresholds.
- **Daemon Memory Safety & OOM Defense (`ipc_server.py`):**
  - Completely re-architect `action_enduser_history` to use SQL-level streaming aggregation and time-bucket grouping (`bucket_ts = (timestamp / step) * step`).
  - Eliminates dangerous Python heap allocation of 500,000+ dict objects during 7d/30d queries, slashing daemon RSS memory consumption from 700+ MiB to <2 MiB and guaranteeing `uniselv-resman-agent` never exceeds systemd `MemoryMax=128M`.
- **Dynamic Cgroups v2 Kernel Quota Discovery & Fair CPUWeight (`golden-shield.py` & `collector.py`):**
  - Integrate live cgroup v2 controller probing (`cpu.max`, `memory.max`, `pids.max`) to ensure live telemetry, thresholds, and circuit breakers immediately adapt to Webuzo plan updates without hardcoding.
  - Dynamically inject proportional cgroups v2 `CPUWeight = max(10, min(10000, CPUQuota))` into account slices (`golden-<uid>.slice`) for fair-share CPU scheduling during multi-tenant CPU contention.
- **Coordinator Startup Reconciliation Timeout (`webuzo-isolation.py`):**
  - Extend isolation coordinator supervisor timeout (`TimeoutStartSec=180`) to eliminate serial systemd reload stalls across high-density tenant pools.

## 1.1.36 — 2026-11-04

- Implement plan-proportional upward and downward PHP-FPM worker ceiling calculation (`account_worker_ceiling`) derived from cgroup RAM allowance and task limits, lifting the legacy 8-worker native ceiling for higher-tier accounts (Enterprise up to 21 workers, Turbo up to 15, Pro at 9, Starter at 6, Go at 3).
- Integrate dynamic cgroups v2 `CPUWeight` generation in Golden Shield proportional to plan `CPUQuota` (Enterprise=280, Pro=150, Starter=100) ensuring fair dynamic CPU scheduling during peak multi-tenant contention while preserving single-tenant burstability.
- Enforce strict Golden Shield root reservation for host OS and Webuzo Admin Panel (`system.slice` with `CPUWeight=1000` and guaranteed 1.4+ GB reserved physical RAM).
- Extend coordinator startup reconciliation timeout (`TimeoutStartSec=180`) across all PHP runtime managers and implement atomic slice pre-caching to eliminate serial systemd reload stalls across 25+ tenant pools.
- Patch `place_native_process` to verify PID existence and reset failed transient units, preventing systemd scope tracking exhaustion.
- Update `policy.json` with `maxActivePools: 10`, `workerRssMiB: 140`, and `accountMaxWorkers: 32`.

## 1.1.35 — 2026-11-01

- Optimize PAM Session Guard (`webuzo-session-guard.py`) by adding immediate fast-path bypass for non-interactive `cron` and `crond` sessions (`PAM_SERVICE in ('cron', 'crond')`). Eliminates concurrent subprocess storms and 500–700% CPU spikes during minute-boundary cron dispatch.
- Fast-path existing slice verification: skip redundant `golden-shield.py prepare-account` execution when the account slice is already active and bounded.
- Preserve interactive SSH session placement, cgroup isolation boundaries, and fail-safe error logging.

## 1.1.34 — 2026-10-30

- Add self-healing staging cleanup and PID-isolated temporary files to atomic writer, preventing zero-byte lock deadlock when disk space is exhausted.
- Enforce try/finally unlinking across isolation, Golden Shield and session guard staging paths to guarantee incomplete writes never block future service admission.
- Add explicit fsync and flush barriers prior to atomic replacement.
- Preserve global native defaults, physical/account safety boundaries, and existing runtime policy.

## 1.1.33 — 2026-10-27

- Preserve routing and charged leases on unchanged native graceful reload; keep explicit restart as a maintenance operation.
- Derive managed master control grace from the inherited finite request timeout, preserve longer native values, and verify every managed pool.
- Retain balanced native global settings after repeated worker, queue, Apache and database comparisons; synchronize the canonical generator source and asset versions.
- Record 184 isolated Linux tests, 24,363 accepted recorded requests without failures, 331 matching configured values, and automatic reboot recovery. Preserve failed/rejected attempts and workload boundaries in the dated report.

## 1.1.30 — 2026-10-25

- Repair and activate the checked native PHP service bridge when an already-managed PHP version is onboarded or repaired. Refuse a changed/custom native unit instead of overwriting it.
- Include native bridge activity in runtime governance health, repair admission and post-operation verification. A healthy coordinator and health master alone no longer hide an inactive compatibility bridge.
- Add regressions for automatic bridge recovery and failed post-repair verification.
- Preserve shared physical budgets, native global PHP-FPM defaults, per-account limits and retained history.
- Add optional owner-selected Shared Redis integration sized from the matching physical Global Inputs: one cache service, no per-user allocation. Verify restart readiness, cache/client/process limits and Golden placement; retain and restore native ownership/configuration transactionally.
- Add cache-only consent, hardware-drift refusal, idempotence and rollback regression coverage.
- Add a dated current-host readiness follow-up. Historical Redis guard and backup rotation evidence is distinguished from the actual current installation.

- Verify native Webuzo 4.8.6 to 4.8.7 update, subsequent automatic bridge recovery/reboot, four PHP versions, account provisioning and 25 native HTTP routes. No additional runtime code change was needed for that update.

## 1.1.29 — 2026-10-24

- Fix queue stalls during fair-share rebalancing when long-running/background PHP prevents backend-idle proof. A drain attempt now uses five percent of the native-derived proxy request timeout, rounded up to a whole second (minimum one second), never more than the timeout.
- On drain-budget expiry, retain the full charged worker grant and backend, resume queued requests, and keep the existing rebalancing cooldown. Do not terminate background work, release unproven memory, reset client deadlines or replay submitted requests.
- Add a real-socket regression proving an unproven background job cannot hold the live queue for the whole request timeout.
- Preserve physical admission budgets, account CPU/RAM limits, native global FPM defaults and the existing private-backend protections.
- Record successful bounded tests and retained failures separately; native maintenance is not a zero-downtime guarantee.

## 1.1.28 — 2026-10-24

- Fix a sustained partial-grant bottleneck: queued demand now requests unused peer capacity and grows the protected relay concurrency without restarting PHP/OPcache.
- Keep the private FPM ceiling tied to native account limits, with a root-only backend socket and PID/start-token protocol handshake before enabling relay enforcement. Older proxies retain bounded legacy FPM caps.
- Drain forwarded work and verify idle FPM children before fair-share reductions or legacy transitions; preserve queue deadlines and never replay requests. Unverifiable backends defer regrant rather than force a stop.
- Honor waiting peers on a fresh cold grant and avoid yielding a cold proxy that has no lease to reclaim.
- Expose private FPM ceiling, concurrent grant and enforcement separately in the audit UI; refresh canonical installer source/hashes and dated performance evidence.
- Hardware budgets and global native PHP defaults are unchanged. Bounded GET results do not certify checkout or a universal visitor count.

## 1.1.27 — 2026-10-24

- Use verified native plan transactions for temporary boost application, cancellation and expiry; never record failed restoration as success.
- Persist application intent before mutation and retry interrupted/failed restoration.
- Refuse overlapping unresolved boosts, UID reuse, independent plan drift and internal billing-mapping redirection.
- Expose pending/failed boost recovery counts in administrator health.
- Expand native lifecycle, security and failure-path evidence; preserve full-certification exclusions.
- Fail closed on full runtime removal before any service stop if a recovery launcher, registry or native bridge is invalid; reject removal while Golden Shield depends on it.
- Recover existing native unit enablement without redundant SysV synchronization; preserve/recompute custom/automatic warm retention correctly when PHP version overhead changes.
- Resolve canonical combined-installer admission policy through the shared configuration normalizer, including warm retention.
- Scope reseller audit account aliases, PHP runtime rows and totals to owned accounts.
- Count descendant-local kernel task refusal events without hierarchical double counting.
- Track the Apache foreground master directly in systemd; preserve native environment/file limits and remove PID-file-based boot ownership failure.
- Show telemetry-storage threshold warnings instead of a green normal badge when the configured warning size is exceeded; preserve unknown readings and clamp only bar geometry.
- Keep governance snapshots current when journal reads time out; bound the shared journal tail and expose missing event coverage.
- Refresh canonical generator embedded hashes, cache revision, exact source-change guides and dated readiness evidence.


## 1.1.26 — 2026-10-24

- Replace the competing native UID process mover through an owned systemd drop-in; preserve vendor source, managed FPM descendants and shared Apache placement. Adopt escaped legacy account sessions into valid cgroup v2 child scopes and reload account assignments dynamically.
- Keep warm master/OPcache state using a physical-budget-derived idle deadline; yield quiescent leases to eligible waiting peers or low host memory headroom. Global ondemand worker defaults and account/host hard limits remain unchanged.
- Sum disjoint native and managed account telemetry, retain historical memory charges, enumerate actual UID processes and prevent matching kernel settings from hiding escaped workers.
- Add administrator cgroup integrity evidence and update Help, the canonical generator, embedded installer source/checksums and matched profile.
- Validate bounded worker placement, legacy session recovery, OPcache reuse after the old idle cutoff, CPU throttling and cross-account PHP requests. Broader workload/lifecycle certification remains separate.

## 1.1.25 — 2026-10-24

- Correct circular/liquid card percentages, actual RAM boundary measurement and CPU allocation normalization.
- Preserve zero/unknown values; remove fake hardware fill, minimum liquid levels, load floor, RAM fallback and admin chart prehistory.
- Normalize SVG paths, align server-rendered initial fills, and document each card denominator.
- Server tuning and resource limits are unchanged; focused visual/arithmetic verification is separate from lifecycle/capacity certification.

## 1.1.24 — 2026-10-24

- Refresh searchable Help/About runtime guidance, dynamic compatibility details, diagnostic command authentication and metric explanations.

- Add guarded background PHP installation/vendor/binary-change reconciliation using reviewed global settings, stable observations, syntax checks, transaction rollback and bounded retries.
- Preserve intentional runtime retirement; expose re-enable, root-only recovery and asynchronous serialized administrator operations.
- Add shared-profile PHP/all-section drift views, bounded no-follow account INI audit, capacity event reasons/timeline/minute buckets and private configuration comparisons.
- Accept native generator JSON exports, resolve version-specific session templates and keep missing/invalid evidence visible.
- Escape notification text and use durable unique atomic staging for governance metadata.
- Prevent partial agent deployment when an unreviewed adopted runtime blocks activation; update health/help UI and canonical installer assets.
- Preserve global native PHP defaults, dynamic runtime caps, physical safety budgets, neutral animated 503 design and evidence-based readiness limitations.

## 1.1.23 — 2026-10-24

- Fail closed before retirement when native configuration, manifests, launcher ownership or restoration backups cannot be validated.
- Serialize PHP lifecycle operations; retain a durable recovery journal and restore prior files, registration and service states after failed onboarding. Interrupted operations recover before the next lifecycle action.
- Rebase approved native launcher restoration on vendor regeneration while preserving the previous baseline; remove forced SIGKILL during repair.
- Account for added PHP-version overhead inside the reviewed physical budget; release the additional reserve after retirement without inflating the baseline.
- Reject corrupt managed registries and never substitute physical discovery for explicit registration. Surface runtime reload failures in bulk plan-sync results.
- Add read-only PHP runtime registration/status in System & Agent Health; identify virtual CPUs correctly.
- Fix Bulk Sync response rendering for account counts, legacy plan arrays, partial errors and runtime reload failures; verify six UI response cases.
- Package with PHP ZipArchive, forward-slash paths, directory 0755/file 0644 permissions and verified source/asset closure.
- Separate current regression evidence from historical incomplete lifecycle claims. No new all-platform, fresh-OS or WordPress-capacity certification.

## 1.1.22 — 2026-10-22

- Modernize Admin Overview and Enduser Dashboard UI with illuminated neumorphic/glassmorphic gauge cards, dynamic liquid SVG circular fills (0%–100%), 7-bar undulating equalizers, animated sparkline telemetry curves, glowing live telemetry neon capsule badges, and instant zero-latency tab switching.
- Resolve syntax anomaly in frontend bundle and verify zero console errors/warnings in Chrome DevTools across all resolution viewports.
- Fix unmanaged PHP physical discovery breaking native plan save transactions and billing adapter synchronizations; isolate isolation reload loops strictly to explicitly managed PHP versions (`/var/lib/webuzo-isolation/installed.json`).
- Implement dynamic PHP onboarding (`webuzo-isolation.py onboard <version>`) and retirement (`webuzo-isolation.py retire <version>`) with automated compensating rollback and fail-closed checks against active tenant pools.
- Expose PHP lifecycle inspection and management through background daemon IPC with CSRF enforcement.
- Update configuration generator PHP version validator to dynamic regex pattern `/^php\d{2,3}$/`, supporting newly introduced PHP versions without validation failures.
- Transition automated test suites to dynamically provisioned, isolated disposable test fixtures (`disptest`) with comprehensive post-test cleanup, eliminating hardcoded historical account dependencies.
