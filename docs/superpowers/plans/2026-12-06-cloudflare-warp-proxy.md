# Cloudflare WARP Proxy Governance & Per-Tenant Access Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add admin-managed Cloudflare WARP Local SOCKS5 Proxy governance (`platform_warp`), `nftables` per-UID kernel isolation, self-healing, Admin/Enduser UI (expanding Modern Stack Suite to 9 services), and Admin/Enduser Help guides to `uniselv-resource-manager`.

**Architecture:** `warp-svc` runs strictly in `proxy` mode on `127.0.0.1:<port>` (default `40000`) with `/usr/bin/warp-cli` locked to `0750 root:root`, while an isolated `nftables` table (`inet uniselv_warp`) enforces `meta skuid` allowlisting on loopback connections to that port. Python `platform_manager.py` and `agent_daemon.py` manage APT lifecycle, permissions, health tests, and 5-minute self-healing; `ipc_server.py`, `plugin/uniselv-resman.php`, `plugin/assets/app.js`, and `plugin/views/{admin_help,enduser_help}.php` expose the full control plane and documentation.

**Tech Stack:** Python 3 (`unittest`, `sqlite3`, `subprocess`), PHP 8 (`uniselv-resman.php`, `views/*.php`, `package_plugin.php`), Vanilla JS (`app.js`), Linux `nftables` (`nft`), `systemd-run`, Cloudflare `cloudflare-warp` APT package.

**Spec:** `docs/superpowers/specs/2026-12-06-cloudflare-warp-proxy-design.md`

## Global Constraints
- Never modify host default routes (`ens3`), `/etc/resolv.conf`, SSH (`9154`), Webuzo (`2005`), or Apache/Nginx traffic.
- Permission key: `'platform_warp'` (default `False`); settings keys: `'platform_warp_enabled'` (`'1'`), `'platform_warp_proxy_port'` (`'40000'`), `'platform_warp_license_configured'` (`'0'`).
- Valid proxy port range: `1024..65535`, rejecting reserved ports (`22, 80, 443, 2002, 2003, 2004, 2005, 3306, 6379, 9154`) and ports in `port_allocations`.
- Licensing scope: Consumer Free WARP and Consumer WARP+ license keys only (never store/return plaintext license key in SQLite or API responses).
- Keep `agent/` and `plugin/agent/` identical; keep `plugin/info.json` and `plugin/uniselv-resman.php` version aligned (`1.6.3`); maintain Windows (`os.name == 'nt'`) simulation support for unit tests.

## Review Focus
- Reject invalid, out-of-range, reserved, or port-registry-colliding `proxy_port` values in `save_warp_settings` without mutating SQLite or `nftables`.
- Preserve existing `platform_warp_license_configured='1'` when `save_warp_settings` is called with blank `license_key`, and revert to Free + clear flag when `reset_license=True`.
- Enforce `nftables` `inet uniselv_warp` rules (`meta skuid 0 accept`, permitted UIDs `accept`, default `reject with tcp reset`) and block `run_user_warp_test(..., is_admin=False)` when globally disabled or account-denied.
- Return `success=True, skipped=True` for `warp` inside `run_enduser_service_test(..., service='all')` when WARP is not installed or not permitted, while returning `success=False` when `service='warp'` is tested directly.
- Ensure `reconcile_warp_permissions` does NOT start `warp-svc` when `platform_warp_enabled='0'`, and heals `0750` mode, `proxy` mode, `nftables` table, and crashed `warp-svc` when `platform_warp_enabled='1'`.

---

### Task 1: Backend WARP Lifecycle, Settings, Firewall & Service Tests

**Files:**
- Modify: `agent/platform_manager.py` (`PLATFORM_PERMISSION_KEYS`, `PLATFORM_PERMISSION_DEFAULTS`, `DEFAULT_PLATFORM_SETTINGS`, `save_user_platform_permissions`, `get_platform_overview_payload`, `run_enduser_service_test`, `get_enduser_implementation_data`, plus new Section `8. CLOUDFLARE WARP PROXY GOVERNANCE & ACCESS CONTROL`)
- Create: `test_warp_governance.py`

**Interfaces:**
- Produces in `agent/platform_manager.py`:
  - `get_warp_engine_status(collector: Any, db_path: str) -> Dict[str, Any]`
  - `install_warp_engine(collector: Any, db_path: str, actor: str = 'admin') -> Dict[str, Any]`
  - `uninstall_warp_engine(collector: Any, db_path: str, actor: str = 'admin') -> Dict[str, Any]`
  - `set_warp_global_toggle(collector: Any, db_path: str, actor: str, enabled: bool) -> Dict[str, Any]`
  - `save_warp_settings(collector: Any, db_path: str, actor: str, proxy_port: Any, license_key: str = '', reset_license: bool = False) -> Dict[str, Any]`
  - `save_user_warp_permissions(collector: Any, db_path: str, admin_user: str, user_perms_map: Dict[str, Any]) -> Dict[str, Any]`
  - `sync_warp_os_permissions(collector: Any, db_path: str) -> Dict[str, Any]`
  - `reconcile_warp_permissions(collector: Any, db_path: str) -> Dict[str, Any]`
  - `get_user_warp_info(collector: Any, db_path: str, username: str) -> Dict[str, Any]`
  - `run_user_warp_test(username: str, db_path: str, is_admin: bool = False) -> Dict[str, Any]`
  - `build_warp_nftables_ruleset(proxy_port: int, globally_enabled: bool, allowed_uids: List[int]) -> str`

- [ ] **Step 1: Write failing unit tests in `test_warp_governance.py`**
  - Cover:
    1. `test_warp_permission_default_and_save`: `platform_warp` defaults to `False`, `save_user_warp_permissions` updates SQLite + audit log + triggers sync.
    2. `test_warp_settings_port_validation_and_license_semantics`: rejects `80`, `2005`, `6379`, `9154`, `70000`, `"abc"`, and colliding `port_allocations` port; accepts `40100`; blank `license_key` preserves `platform_warp_license_configured='1'`; `reset_license=True` clears it; license key never echoed in `get_warp_engine_status`.
    3. `test_build_warp_nftables_ruleset`: verifies `table inet uniselv_warp`, `meta skuid 0 accept`, permitted UIDs allowlist when enabled, absence of tenant UIDs when globally disabled, and `reject with tcp reset` on `lo` `tcp dport <port>`.
    4. `test_install_uninstall_and_global_toggle_commands`: mocked `subprocess.run` verifies `mode proxy` and `proxy port` are applied before `connect` on install, `uninstall` removes apt list + nft table, and `set_warp_global_toggle(False)` disconnects & stops `warp-svc`.
    5. `test_reconcile_warp_permissions_respects_disabled_and_heals_drift`: verifies `platform_warp_enabled='0'` never restarts `warp-svc`, while `'1'` restores drifted binary mode (`0755` -> `0750`), drifted `nftables`, and stopped `warp-svc`.
    6. `test_run_user_warp_test_and_stack_all_skip`: denied tenant returns `success=False` on `run_user_warp_test` and `service='warp'`, but `service='all'` marks `warp` as `skipped=True, success=True` so `all_passed` is unaffected; permitted tenant parses `warp=on`, `ip=...`, `loc=...`, `colo=...` from `cdn-cgi/trace`.
    7. `test_enduser_implementation_data_includes_warp`: verifies `get_enduser_implementation_data` returns `'warp'` block with `WARP_PROXY_URL` and snippets.

- [ ] **Step 2: Run tests to verify they fail**
  - Run: `python -m unittest test_warp_governance.py -v`
  - Expected: FAIL (`AttributeError` / missing functions).

- [ ] **Step 3: Implement WARP constants, helpers, lifecycle, firewall sync, self-heal, and service integration in `agent/platform_manager.py`**
  - Update `PLATFORM_PERMISSION_KEYS`, `PLATFORM_PERMISSION_DEFAULTS`, `DEFAULT_PLATFORM_SETTINGS`.
  - Update `save_user_platform_permissions` to call `sync_warp_os_permissions` when `'platform_warp'` changes.
  - Update `get_platform_overview_payload` to include `'warp': get_warp_engine_status(collector, db_path)`.
  - Implement Section 8 functions matching the signatures above, ensuring:
    - `os.name == 'nt'` simulation paths return realistic structured test data when binaries aren't mocked.
    - `_find_warp_cli()` checks `WARP_CLI_CANDIDATES` (`['/usr/bin/warp-cli', '/usr/local/bin/warp-cli']`) and `shutil.which('warp-cli')`.
    - `sync_warp_os_permissions` locks `warp-cli` (`0750 root:root`), locks `/run/cloudflare-warp` (`0750 root:root`) and `/run/cloudflare-warp/warp_service` (`0660 root:root`) if present, updates `uniselv-warp` group + `_refresh_user_process_groups`, and applies `build_warp_nftables_ruleset(...)` via `nft -f -` (deleting existing `inet uniselv_warp` table cleanly first if present).
    - `run_enduser_service_test` adds `'warp'` to `tests_map`; `_test_warp` skips cleanly when `is_all_mode` (`service not in tests_map`) and `(not installed or not effective_allowed)`.
    - `get_enduser_implementation_data` adds `'warp'` payload with `proxy_url`, `env`, `fields`, `env_snippet`, `laravel_snippet`, `curl_snippet`, `node_snippet`, `chrome_snippet`, `python_snippet`.

- [ ] **Step 4: Run tests to verify they pass**
  - Run: `python -m unittest test_warp_governance.py test_platform_manager.py -v`
  - Expected: PASS (all tests green).

---

### Task 2: Agent Daemon Self-Healing & IPC Server Routing

**Files:**
- Modify: `agent/agent_daemon.py` (`ensure_startup_enforcement_boundaries`, `collector_loop` 5-minute drift block)
- Modify: `agent/ipc_server.py` (admin & enduser action dispatch, reseller allowlist, `action_enduser_dashboard`, `action_get_enduser_platform_services`)
- Modify: `test_warp_governance.py` (add IPC routing & daemon self-heal call tests)

**Interfaces:**
- Consumes from Task 1: `get_warp_engine_status`, `install_warp_engine`, `uninstall_warp_engine`, `set_warp_global_toggle`, `save_warp_settings`, `sync_warp_os_permissions`, `run_user_warp_test`, `save_user_warp_permissions`, `get_user_warp_info`, `reconcile_warp_permissions`.
- Produces IPC actions in `agent/ipc_server.py`:
  - Admin: `get_warp_status`, `install_warp_engine`, `uninstall_warp_engine`, `set_warp_global_toggle`, `save_warp_settings`, `sync_warp_permissions`, `run_admin_warp_test`, `save_user_warp_permissions`.
  - Enduser: `enduser_warp_test`, plus `'warp'` key inside `action_enduser_dashboard` and `action_get_enduser_platform_services`.

- [ ] **Step 1: Write failing IPC & daemon integration tests in `test_warp_governance.py`**
  - Verify `IpcRequestHandler` routes all 8 admin actions (rejecting non-admin callers with Forbidden) and routes `enduser_warp_test` + returns `'warp'` in `get_enduser_dashboard` and `get_enduser_platform_services`.
  - Verify `AgentDaemon.ensure_startup_enforcement_boundaries` invokes `reconcile_warp_permissions`.

- [ ] **Step 2: Run new tests to verify they fail**
  - Run: `python -m unittest test_warp_governance.py -v`
  - Expected: FAIL (`Unknown action: get_warp_status`, missing `'warp'` key).

- [ ] **Step 3: Update `agent/agent_daemon.py` and `agent/ipc_server.py`**
  - In `agent_daemon.py`: call `platform_manager.reconcile_warp_permissions(self.collector, self.db_path)` in `ensure_startup_enforcement_boundaries()` and inside the `last_drift_check > 300` block.
  - In `ipc_server.py`:
    - Add `'enduser_warp_test'` to `reseller_common` and handle `elif action == 'enduser_warp_test':` calling `platform_manager.run_user_warp_test(target_user, self.db_path, is_admin=False)`.
    - Add `'warp': platform_manager.get_user_warp_info(self.collector, self.db_path, username)` in `action_enduser_dashboard` and check `action_get_enduser_platform_services` includes `'warp'` alongside `'chrome'`.
    - Add the 8 admin WARP actions in `handle_request` (mirroring the Chrome actions block around line 731).

- [ ] **Step 4: Run tests to verify they pass**
  - Run: `python -m unittest test_warp_governance.py -v`
  - Expected: PASS.

---

### Task 3: PHP Action Mapping, Admin `1C` Card, Enduser 9-Service Suite & Dashboard UI

**Files:**
- Modify: `plugin/uniselv-resman.php` (i18n/permissions dropdown, `$mutation_actions`, `$action_map`, `$long_ops`, Enduser Dashboard WARP Hub card)
- Modify: `plugin/assets/app.js` (Admin Platform `1C. Cloudflare WARP Proxy Governance`, WARP admin action methods, Enduser `renderModernStackSuite` `8 -> 9 Services`, `copyUnifiedEnv`, Enduser `5B` WARP card + `runEnduserWarpTest`)

**Interfaces:**
- Consumes IPC actions from Task 2 via `UniselvApiClient::call(...)` in `uniselv-resman.php` and `this.callApi(...)` in `app.js`.

- [ ] **Step 1: Update `plugin/uniselv-resman.php`**
  - Add `<option value="platform_warp">platform_warp</option>` in `#perm-key-select`.
  - Add admin & enduser WARP actions to `$mutation_actions`, `$action_map`, and `$long_ops` (using `180`s timeout for `install_warp_engine` / `uninstall_warp_engine` / `install_chrome_engine` / `uninstall_chrome_engine`, and `90`s for other `$long_ops`).
  - Add Enduser Dashboard WARP summary card (`#uniselv-card-warp-summary`) displaying `ACTIVE & PERMITTED` / `RESTRICTED`, proxy endpoint `127.0.0.1:<port>`, `🧪 Test WARP` button, and `#eu-warp-test-output-dash` container using existing `.uniselv-card` / `.uniselv-badge` / `.uniselv-btn` classes.

- [ ] **Step 2: Update `plugin/assets/app.js`**
  - In `loadPlatformAdmin`: render `1C. Cloudflare WARP Proxy Governance & Access Control` card directly below `1B. Chrome` with status badges, global toggle checkbox, Install/Uninstall buttons, Proxy Port input + optional Consumer WARP+ License Key input (password-type, blank preserves) + Save Settings + Revert to Free WARP button (when `license_configured`), Run Smoke Test, Sync Firewall & Permissions, and Tenant WARP Permission Matrix (search, All/Allowed/Excluded filters, bulk Grant/Revoke, per-row toggle).
  - Add admin helper methods: `installWarpEngine`, `uninstallWarpEngine`, `toggleWarpGlobal`, `saveWarpSettings`, `revertWarpToFree`, `syncWarpPermissions`, `testAdminWarp`, `toggleUserWarpPermission`, `bulkUserWarpPermissions`.
  - In `renderModernStackSuite`: update headings/buttons from `8 Services` to `9 Services` (`Modern Application & Runtime Stack (9 Services)`, `⚡ Test All 9 Services`, `⏳ Testing All 9 Services...`), add `warp` as the 9th service card (showing `ACTIVE & PERMITTED` / `DISABLED BY ADMIN` / `NOT INSTALLED`, proxy host:port & UID firewall metrics), update `copyUnifiedEnv` to append `WARP_PROXY_URL` when permitted, and render `SKIPPED` badge cleanly when `r.skipped` is true in `Test All` output.
  - In `loadEnduserServices`: add `5B. Cloudflare WARP Proxy (Private Outbound Routing)` detail card with 4-card telemetry grid, copyable `WARP_PROXY_URL=socks5h://127.0.0.1:<port>`, `🧪 Run WARP Proxy Test` button (`runEnduserWarpTest`), and collapsible integration snippets (`.env`, Laravel `Http`, PHP cURL, Node.js/Axios, Puppeteer/Headless Chrome, Python `requests`).

- [ ] **Step 3: Syntax check PHP and JS**
  - Run: `php -l plugin/uniselv-resman.php; node --check plugin/assets/app.js`
  - Expected: `No syntax errors detected` and exit code `0`.

---

### Task 4: Admin & Enduser Help Pages Update

**Files:**
- Modify: `plugin/views/enduser_help.php` (update category pill `9 Services Developer Guide`, update Stack Guide badge totals `/ 9`, add `9. Cloudflare WARP Proxy Guide` card `#help-topic-guide-warp`, update About feature list)
- Modify: `plugin/views/admin_help.php` (add `Cloudflare WARP Proxy Governance, UID Firewall & Self-Heal` card `#help-topic-warp`, update Self-Healing Subsystems summary row)

- [ ] **Step 1: Update `plugin/views/enduser_help.php`**
  - Update pill text to `🚀 9 Services Developer Guide` and existing Stack Guide badges `X / 8` -> `X / 9`.
  - Add `#help-topic-guide-warp` (`data-cat="stack-suite laravel features"`, `Stack Guide 9 / 9`) covering:
    - Why Proxy Mode (`socks5h://`) works without a VPS and without affecting other sites.
    - Required `.env` fields table (`WARP_PROXY_URL`, `HTTP_PROXY`/`HTTPS_PROXY` usage notes).
    - Copy-ready examples for Laravel `Http::withOptions`, PHP `curl_setopt` (`CURLPROXY_SOCKS5_HOSTNAME`), Node.js (`SocksProxyAgent`), Headless Chrome / Puppeteer (`--proxy-server=socks5://127.0.0.1:<port>`), and Python `requests`.
    - Dashboard/App Services `Test WARP` verification and troubleshooting (`Connection refused` -> check admin grant/global enable).

- [ ] **Step 2: Update `plugin/views/admin_help.php`**
  - Add `#help-topic-warp` (`data-cat="platform"`) covering:
    - Proxy Mode isolation (why `ens3`, SSH, Webuzo, and hosted sites stay untouched).
    - APT installation/removal, `warp-cli` + socket `0750 root:root` lockdown, `nftables inet uniselv_warp` UID owner firewall, Consumer WARP+ license & revert-to-Free workflow, and 5-minute self-healing.
    - Diagnostic CLI checks (`warp-cli --accept-tos status`, `nft list table inet uniselv_warp`, `curl --socks5-hostname 127.0.0.1:40000 https://www.cloudflare.com/cdn-cgi/trace`).
  - Update `Self-Healing Subsystems` row in the About table.

- [ ] **Step 3: Syntax check both Help PHP templates**
  - Run: `php -l plugin/views/enduser_help.php; php -l plugin/views/admin_help.php`
  - Expected: `No syntax errors detected` for both.

---

### Task 5: Agent/Plugin Sync, Version Metadata, Full Test Suite & Release ZIP Build

**Files:**
- Modify: `plugin/agent/platform_manager.py`, `plugin/agent/ipc_server.py`, `plugin/agent/agent_daemon.py` (exact mirror of `agent/`)
- Modify: `plugin/info.json` (`1.6.3`, date `2026-12-06`)
- Modify: `plugin/uniselv-resman.php` (`Version: 1.6.3`, asset cache-bust version if present)
- Modify: `CHANGELOG.md`, `plugin/CHANGELOG.md`

- [ ] **Step 1: Check version references in `plugin/uniselv-resman.php` and sync `agent/` -> `plugin/agent/`**
  - Copy updated `agent/{platform_manager.py,ipc_server.py,agent_daemon.py}` to `plugin/agent/`.
  - Update `plugin/info.json` (`"version": "1.6.3"`, `"last_updated": "2026-12-06"`), `plugin/uniselv-resman.php` header & version references, and `CHANGELOG.md` / `plugin/CHANGELOG.md`.

- [ ] **Step 2: Run full automated test suite and syntax checks**
  - Run: `python -m unittest discover -s . -p "test_*.py" -v`
  - Run: `php -l plugin/uniselv-resman.php; php -l plugin/views/admin_help.php; php -l plugin/views/enduser_help.php; node --check plugin/assets/app.js`
  - Expected: 100% pass, zero syntax errors.

- [ ] **Step 3: Build & verify release ZIP via `package_plugin.php`**
  - Run: `php package_plugin.php`
  - Expected: Exits `0`, emits JSON with SHA-256 and entry count for `uniselv-resman-1.6.3.zip` and `uniselv-resman.zip`.
