# Design Specification: Cloudflare WARP Proxy Governance & Per-Tenant Access Control

**Date:** 2026-12-06  
**Project:** UNISELV Resource Manager (`uniselv-resource-manager`)  
**Target Baseline:** `v1.6.2` -> `v1.6.3`  
**Target Host Verified:** Ubuntu 24.04.5 LTS (`noble`, x86_64), KVM, `/dev/net/tun` available, `nftables`/`iptables` present, `uniselv-resman-agent` active.

---

## 1. Intent & Why

Many hosting customers run applications (API integrations, headless browser automation, scraping, external webhooks, region/Cloudflare-protected origin fetches) that require outbound traffic routed through Cloudflare WARP. Previously, tenants had to purchase a separate VPS because enabling WARP globally in VPN tunnel mode on a shared Webuzo server risks breaking inbound SSH/panel/web routing and affects every tenant.

This feature adds **Admin-managed Cloudflare WARP Local Proxy Governance** so administrators can install, remove, enable/disable, configure, and grant/revoke WARP access per hosting account from the Webuzo panel—with **zero network interference** and **zero performance overhead** on other tenants or normal server traffic—alongside step-by-step Admin and Enduser Help documentation.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Admin Lifecycle Control:** One-click APT repository setup + install/purge of `cloudflare-warp`, global enable/disable toggle, proxy port configuration (default `40000`), optional consumer WARP+ license key application + explicit revert-to-Free action, manual permission/firewall sync, and live admin smoke test.
- **Per-Tenant Access Control:** Mirror the existing `platform_chrome` permission model with `platform_warp` (default `False`), bulk grant/revoke, per-account toggles, and immediate enforcement.
- **Kernel-Enforced Isolation:** Prevent unauthorized accounts from reaching the WARP proxy port (`127.0.0.1:<port>`) or invoking `warp-cli` / `warp-svc` control sockets.
- **Self-Healing:** Reconcile `nftables` firewall rules, `warp-cli` permissions, and `warp-svc` runtime state at agent startup and on the 5-minute drift loop.
- **Enduser Experience & Help:** Provide a Dashboard status card, App Services & Tools section with copyable `socks5h://127.0.0.1:<port>` configuration, live `Test WARP` verification (`cdn-cgi/trace`), copyable snippets (Laravel `Http`, PHP cURL, Node.js, Python, Headless Chrome/Puppeteer), and comprehensive Admin + Enduser Help guides.

- Non-Goals:
  - System-wide default-route VPN tunneling (`warp-cli mode warp`).
  - Transparent per-UID `fwmark` policy routing (`iptables mangle` + `ip rule`).
  - Per-tenant isolated `warp-svc` daemons or containers.
  - Cloudflare Zero Trust / Teams organization enrollment (`teams-enroll` / MDM token flows) — licensing in this release covers Consumer Free WARP and Consumer WARP+ license keys only.

### Anti-Goals
- Never modify `ens3` default routes, `/etc/resolv.conf`, SSH (`9154`), Webuzo (`2005`), or Apache/Nginx inbound/outbound traffic.
- Never allow unprivileged tenants to execute `warp-cli` or talk directly to the `warp-svc` control socket.
- Never leave `127.0.0.1:<port>` accessible to non-permitted local Linux UIDs.

---

## 3. Approaches Considered

| Approach | How It Works | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **1. Local SOCKS5 Proxy Mode + `nftables` UID Firewall** | `warp-svc` runs in `proxy` mode (`127.0.0.1:40000`). An isolated `nftables` table (`inet uniselv_warp`) permits only `root` and permitted tenant UIDs (`platform_warp = 1`) to connect to `127.0.0.1:<port>`, rejecting all other UIDs immediately. | Zero impact on server routing/latency; works with Laravel/cURL/Node/Python/Chrome via `socks5h://`; requires 1-line proxy config in tenant app. | **Selected** (by user) |
| **2. Transparent Per-UID Policy Routing (`fwmark` + TUN)** | `warp-svc` runs TUN interface + `iptables mangle` marks permitted UIDs into a separate routing table. | Zero app code changes, but high risk of asymmetric routing, DNS/IPv6 leaks, MTU issues, and latency overhead on every outbound PHP-FPM/Composer call. | **Rejected** |

---

## 4. Architecture & Component Design

### 4.1 Settings, Schema & Permissions (`agent/platform_manager.py`, `plugin/uniselv-resman.php`)
- **Permission Key:** Add `'platform_warp'` to `PLATFORM_PERMISSION_KEYS` with default `False` in `PLATFORM_PERMISSION_DEFAULTS`.
- **Settings Keys (`settings` SQLite table):**
  - `'platform_warp_enabled'`: `'1'` (global master toggle; `'0'` stops/disconnects WARP and blocks proxy access).
  - `'platform_warp_proxy_port'`: `'40000'` (validated integer `1024..65535`).
  - `'platform_warp_license_configured'`: `'0'` / `'1'` (tracks whether a consumer WARP+ license key was applied; license key itself is applied via `warp-cli --accept-tos registration license <key>` and never stored or returned in plain API responses).
- **License Semantics:** Leaving the license input blank when saving port/settings preserves the current WARP registration (`Free` or `WARP+`). An explicit **"Revert to Free WARP"** action (`clear_license=True` or `reset_warp_registration`) runs `registration delete` -> `registration new` -> `mode proxy` -> `proxy port <port>` -> `connect` and sets `platform_warp_license_configured='0'`.
- **Granular Override UI (`plugin/uniselv-resman.php`):** Add `<option value="platform_warp">platform_warp</option>` to `#perm-key-select`.
- **Permission Update Hook:** In `action_save_user_platform_permissions`, when `platform_warp` is updated, call `sync_warp_os_permissions(collector, db_path)` immediately.

### 4.2 OS Package & Service Lifecycle (`agent/platform_manager.py`)
Create Section `8. CLOUDFLARE WARP PROXY GOVERNANCE & ACCESS CONTROL` modeled cleanly on Section 7 (`Chrome`):
- **Constants:**
  - `WARP_GROUP_NAME = 'uniselv-warp'`
  - `WARP_CLI_CANDIDATES = ['/usr/bin/warp-cli', '/usr/local/bin/warp-cli']`
  - `WARP_SVC_UNIT = 'warp-svc.service'`
  - `WARP_NFT_TABLE = 'uniselv_warp'`
  - `WARP_APT_LIST = '/etc/apt/sources.list.d/cloudflare-client.list'`
  - `WARP_APT_KEYRING = '/usr/share/keyrings/cloudflare-warp-archive-keyring.gpg'`
- **Status (`get_warp_engine_status`):**
  - Checks binary presence (`_find_warp_cli()`), `warp-svc.service` systemd state (`_query_systemd_unit`), `warp-cli --accept-tos status` & `settings` (parses Connected/Disconnected, mode, proxy port, WARP+/Free account type; simulated cleanly when `os.name == 'nt'`).
  - Reads `uniselv-warp` group membership and checks whether `nft list table inet uniselv_warp` is active (`firewall_active`).
  - Builds `user_matrix` across Webuzo users (`username`, `plan_name`, `uid`, `granted`, `effective_allowed`, `in_os_group`).
- **Install (`install_warp_engine`):**
  - Detects Ubuntu/Debian codename from `/etc/os-release` (e.g., `noble`) using existing `_detect_distro()` / `VERSION_CODENAME` parsing.
  - Installs prerequisites (`curl`, `gnupg`, `lsb-release`, `ca-certificates`, `nftables`).
  - Fetches Cloudflare GPG key (`https://pkg.cloudflareclient.com/pubkey.gpg` -> `gpg --dearmor` to `WARP_APT_KEYRING`), writes `WARP_APT_LIST`, runs `apt-get update -y` and `apt-get install -y cloudflare-warp`.
  - Enables & starts `warp-svc.service`.
  - Configures WARP safely in **Proxy Mode BEFORE connecting**:
    1. `warp-cli --accept-tos registration new` (tolerant if already registered).
    2. `warp-cli --accept-tos mode proxy`
    3. `warp-cli --accept-tos proxy port <configured_port>`
    4. If `platform_warp_enabled == '1'`, runs `warp-cli --accept-tos connect`.
  - Immediately runs `sync_warp_os_permissions()` to lock `warp-cli` / sockets and apply `nftables` UID rules.
- **Uninstall (`uninstall_warp_engine`):**
  - Runs `warp-cli --accept-tos disconnect` (best-effort), stops/disables `warp-svc.service`, removes `nft` table `inet uniselv_warp`, purges `cloudflare-warp` via `apt-get purge -y cloudflare-warp` + `autoremove -y`, and removes `WARP_APT_LIST` & keyring.
- **Global Toggle (`set_warp_global_toggle`):**
  - Persists `platform_warp_enabled` (`'1'` or `'0'`).
  - If enabled: ensures `warp-svc.service` is started, enforces `mode proxy` + `proxy port <port>`, connects `warp-cli`, and syncs OS/firewall permissions.
  - If disabled: disconnects `warp-cli` and stops `warp-svc.service` (zero idle RAM/CPU overhead when disabled), and updates `nftables` to block tenant access to the proxy port.
- **Settings Update (`save_warp_settings`):**
  - Validates `proxy_port` (`1024..65535`); checks port is not conflicting with core services (`22, 80, 443, 2002-2005, 3306, 6379, 9154`) or allocated Octane/Reverb/Horizon ports in `port_allocations`.
  - Applies `warp-cli --accept-tos proxy port <port>` if installed.
  - License handling: if a non-empty `license_key` is provided, runs `warp-cli --accept-tos registration license <key>` (without storing plaintext key in SQLite) and sets `platform_warp_license_configured='1'`; if `reset_license=True` is passed, reverts registration to Free WARP; if `license_key` is blank and `reset_license` is false, preserves existing registration unchanged.
  - Re-syncs `nftables` rules to the updated port.

### 4.3 Security, Group & Kernel Firewall Isolation (`sync_warp_os_permissions` & `reconcile_warp_permissions`)
1. **Admin-Only CLI & Control Socket Lockdown:**
   - Lock `/usr/bin/warp-cli` to `0750 root:root` so unprivileged tenants cannot invoke `warp-cli disconnect`, `mode warp`, or `registration delete`.
   - Check `/run/cloudflare-warp` / `/run/cloudflare-warp/warp_service` (if present) and enforce `0750 root:root` / `0660 root:root` so tenants cannot issue raw IPC commands to `warp-svc`.
2. **Linux Group Synchronization (`uniselv-warp`):**
   - `groupadd -f uniselv-warp`; add/remove users via `usermod -a -G` / `gpasswd -d` and call `_refresh_user_process_groups(uname)` for consistency with Chrome governance.
3. **Kernel `nftables` Owner Firewall (`inet uniselv_warp`):**
   - Apply atomically via `nft -f -` (recreating only `table inet uniselv_warp`, leaving all other host `nftables`/`iptables` rules untouched!):
     - Hook `output` (`type filter hook output priority 0; policy accept;`).
     - Match `oifname "lo" tcp dport <proxy_port>` (covers both `127.0.0.1` and `::1`):
       - Always allow `meta skuid 0 accept` (`root` for `warp-svc` internal traffic & admin smoke tests).
       - If `globally_enabled` and permitted UIDs exist: `meta skuid { <uid1>, <uid2>, ... } accept`.
       - Default block rule for that port: `meta l4proto tcp tcp dport <proxy_port> oifname "lo" counter reject with tcp reset`.
   - Using `meta skuid` instead of only `skgid` ensures permission grants/revocations take effect **immediately** for already-running PHP-FPM/Node/Queue workers without waiting for process restarts.
   - Fallback check: if `nft` is missing on a host, return clear preflight/error message or fall back to an isolated `iptables` chain `UNISELV_WARP` (`-m owner --uid-owner`). (Verified: `nft` is installed at `/usr/sbin/nft` on the target server.)
4. **Self-Healing (`agent/agent_daemon.py`):**
   - Call `platform_manager.reconcile_warp_permissions(self.collector, self.db_path)` in `ensure_startup_enforcement_boundaries()` and in the 5-minute `last_drift_check` loop.
   - Detects: (a) `warp-cli` permissions reset by `apt upgrade` back to `0755`; (b) missing or drifted `inet uniselv_warp` `nftables` rules after reboot/firewall reload; (c) `warp-svc` stopped unexpectedly while `platform_warp_enabled == '1'` (respecting intentional admin disable via `platform_warp_enabled == '0'`); (d) `warp-cli` drifted out of `proxy` mode.

### 4.4 Smoke Tests & Enduser Payload
- **Health Test (`run_user_warp_test(username, db_path, proxy_port, is_admin)`):**
  - Checks permission (`is_admin or (globally_on and perms.get('platform_warp'))`) and installed/connected state.
  - Executes `curl -sS --max-time 12 --socks5-hostname 127.0.0.1:<port> https://www.cloudflare.com/cdn-cgi/trace` inside `systemd-run --quiet ... su - <username>` (mirroring `run_user_chrome_test`).
  - Parses `warp=on` (or `warp=plus`), `ip=...`, `loc=...`, `colo=...` and measures latency.
- **Stack Suite & `service_test` Integration (`run_enduser_service_test` & `get_enduser_implementation_data`):**
  - Expands the Enduser Modern Stack Suite from **8 Services to 9 Services**, adding `'warp'` to `tests_map`, `get_enduser_implementation_data`, `renderModernStackSuite` (`Modern Application & Runtime Stack (9 Services)` / `⚡ Test All 9 Services`), and `copyUnifiedEnv` (appending `WARP_PROXY_URL` when `effective_allowed` is true).
  - **Direct vs `all` Test Behavior:** When `service == 'warp'` (or `enduser_warp_test`), unpermitted or uninstalled WARP returns `success: False` with a clear error message. When `service == 'all'`, if WARP is not installed or `not effective_allowed` for that tenant, `_test_warp` returns `{'service': 'warp', 'title': 'Cloudflare WARP Proxy', 'success': True, 'skipped': True, ...}` with step detail `'Skipped (WARP not installed or not permitted for this account)'` so `Test All 9 Services` does not falsely fail for tenants without WARP access.
- **Enduser Info (`get_user_warp_info`) & Help Context (`get_enduser_help_context`):**
  - Included in `action_enduser_dashboard` (`'warp'`) and `action_enduser_services_overview` (`'warp'`).
  - Returns `installed`, `connected`, `globally_enabled`, `account_permitted`, `effective_allowed`, `proxy_host` (`127.0.0.1`), `proxy_port`, `proxy_url` (`socks5h://127.0.0.1:<port>`), `account_type` (Free / WARP+), and `exit_ip` / status summary.

### 4.5 IPC & PHP Action Wiring
- **`agent/ipc_server.py`:**
  - Admin actions: `get_warp_status`, `install_warp_engine`, `uninstall_warp_engine`, `set_warp_global_toggle`, `save_warp_settings`, `sync_warp_permissions`, `run_admin_warp_test`, `save_user_warp_permissions`.
  - Enduser action: `enduser_warp_test` (added to enduser allowed action list and `_long_ops`).
  - Include `'warp': platform_manager.get_warp_engine_status(...)` in `get_platform_overview_payload`.
- **`plugin/uniselv-resman.php`:**
  - Add all new admin and enduser action mappings and `$long_ops` entries (`install_warp_engine`, `uninstall_warp_engine`, `run_admin_warp_test`, `enduser_warp_test`).

### 4.6 Admin, Enduser & Help UI (`plugin/assets/app.js`, `plugin/uniselv-resman.php`, `plugin/views/*.php`)
- **Admin Platform Tab (`1C. Cloudflare WARP Proxy Governance & Access Control`):**
  - Follows the exact `1B. Chrome` card structure, `.uniselv-*` classes, and design tokens:
    - Header badges (`Connected / Proxy 127.0.0.1:40000` / `GLOBALLY DISABLED` / `NOT INSTALLED`, `Firewall: nftables inet uniselv_warp`).
    - Global enable/disable checkbox, Install / Uninstall buttons, Proxy Port input + optional Consumer WARP+ License Key input + Save Settings button + Revert to Free WARP button (shown when license configured), `Run Smoke Test`, and `Sync Firewall & Permissions`.
    - Tenant WARP Permission Matrix with search input, `All / Allowed / Excluded` filter buttons, `Grant WARP to All` / `Revoke WARP from All`, and per-user checkbox + status badge + Grant/Revoke quick action.
- **Enduser Dashboard & App Services & Tools:**
  - **Modern Application & Runtime Stack (9 Services):** Add `warp` as the 9th service card in `renderModernStackSuite` (`ACTIVE & PERMITTED` / `DISABLED BY ADMIN` / `NOT INSTALLED`), plus include `WARP_PROXY_URL` in `copyUnifiedEnv` when permitted.
  - **Dashboard Card & App Services Detail Card (`5B` / `6`):** Dedicated WARP Proxy card with 4-card telemetry grid (Daemon & Account Type, Proxy Endpoint `socks5h://127.0.0.1:<port>`, Isolation Status `UID Firewall Enforced`, Connection Latency/Status), copyable `WARP_PROXY_URL` box, `🧪 Run WARP Proxy Test` button, and collapsible **Integration Code Snippets**:
    1. `.env` (`WARP_PROXY_URL=socks5h://127.0.0.1:<port>`)
    2. Laravel `Http` Client (`Http::withOptions(['proxy' => env('WARP_PROXY_URL')])->get(...)`)
    3. Native PHP cURL (`CURLOPT_PROXY`, `CURLPROXY_SOCKS5_HOSTNAME`)
    4. Node.js / Axios (`socks-proxy-agent`) & Puppeteer / Headless Chrome (`--proxy-server=socks5://127.0.0.1:<port>`)
    5. Python `requests` (`proxies={'http': ..., 'https': ...}`)
- **Help Pages (Mandatory):**
  - **`plugin/views/enduser_help.php`:**
    - Update category pill from `🚀 8 Services Developer Guide` to `🚀 9 Services Developer Guide` (and update badge numbering to `Stack Guide X / 9` or add `Stack Guide 9 / 9`).
    - Add **9. Cloudflare WARP Proxy (Private Outbound IP & Routing) Guide** (`data-cat="stack-suite laravel features"`, `#help-topic-guide-warp`) clearly explaining: what WARP Proxy is, why `socks5h://` (remote DNS over WARP) matters, `.env` field table, copy-ready examples for Laravel `Http`, PHP cURL, Node.js/Puppeteer+Chrome, Python, how to verify with `Test WARP`, and common errors (`Connection refused` = permission not granted or WARP disabled by admin).
  - **`plugin/views/admin_help.php`:**
    - Add **Cloudflare WARP Proxy Governance, UID Firewall & Self-Heal** card (`data-cat="platform"`, `#help-topic-warp`) explaining: safe proxy-mode architecture (why it never touches `ens3`/SSH/Webuzo), APT installation, `warp-cli` & socket `0750 root:root` lockdown, `nftables inet uniselv_warp` UID allowlist enforcement, optional WARP+/Zero Trust licensing, 5-minute self-healing loop, and CLI verification commands (`warp-cli --accept-tos status`, `nft list table inet uniselv_warp`, `curl --socks5-hostname 127.0.0.1:40000 https://www.cloudflare.com/cdn-cgi/trace`).

---

## 5. Verification & Packaging Plan

- Add `test_warp_governance.py` covering:
  - Permission defaults & `save_user_warp_permissions` persistence + audit logs.
  - `install_warp_engine` / `uninstall_warp_engine` / `set_warp_global_toggle` / `save_warp_settings` validation (port range, port collision rejection, license key non-leakage).
  - `nftables` ruleset generation (verifies UID 0 allowed, permitted UIDs allowed, unauthorized UIDs rejected with TCP reset, port accuracy).
  - `warp-cli` mode/drift and permission self-healing (`reconcile_warp_permissions`).
  - `run_user_warp_test` allowed vs denied enforcement and `cdn-cgi/trace` parsing.
  - `ipc_server` admin and enduser action routing.
- Run existing full Python test suite (`python -m unittest discover ...`) + `test_warp_governance.py`.
- Verify PHP syntax (`php -l`) on `plugin/uniselv-resman.php`, `plugin/views/admin_help.php`, `plugin/views/enduser_help.php`.
- Verify JS syntax (`node --check plugin/assets/app.js`).
- Keep `agent/` and `plugin/agent/` identical and build release ZIP via `php package_plugin.php` with SHA-256 verification.
