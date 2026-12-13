/* UNISELV Resource Manager: Admin Apps & Tools: Laravel services, Chrome, WARP. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== PLATFORM OPS & MANAGED LARAVEL SERVICES (ADMIN) ====================

    _mkCodeCopyBox: function(codeText, copyLabel = 'Copy') {
        const wrap = this._mkEl('div', { style: 'position:relative;margin-bottom:10px;' });
        const pre = this._mkEl('pre', { style: 'background:#0f172a;color:#e2e8f0;padding:10px 84px 10px 12px;border-radius:8px;font-size:0.78rem;overflow-x:auto;margin:0;white-space:pre-wrap;word-break:break-word;' }, String(codeText || ''));
        const btn = this._mkEl('button', {
            class: 'uniselv-btn btn-outline btn-sm',
            type: 'button',
            style: 'position:absolute;top:8px;right:8px;background:#1e293b;color:#f8fafc;border-color:#475569;font-size:0.74rem;padding:4px 9px;'
        }, copyLabel);
        btn.onclick = () => this.copyToClipboard(String(codeText || ''), btn);
        wrap.append(pre, btn);
        return wrap;
    },

    _mkEl: function(tag, attrs = {}, ...children) {
        const el = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (k === 'class') el.className = v;
            else if (k === 'style') el.style.cssText = v;
            else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
        }
        children.forEach(c => {
            if (c === null || c === undefined) return;
            if (c instanceof Node) el.appendChild(c);
            else el.appendChild(document.createTextNode(String(c)));
        });
        return el;
    },

    loadPlatformAdmin: function() {
        const host = document.getElementById('uniselv-platform-admin-body');
        if (!this.isAdmin || !host) return;
        host.textContent = 'Loading platform preflight, Laravel services, Redis isolation, ports & logs...';
        const selectedUser = this._pltSelectedUser || '';
        this.callApi('platform_status', selectedUser ? { username: selectedUser } : {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                host.textContent = `Platform console unavailable: ${err || d?.error || 'Check agent status'}`;
                return;
            }
            const mk = this._mkEl.bind(this);
            const mkCheck = (id, label, checked) => {
                const w = mk('label', { style: 'display:flex;align-items:center;gap:7px;font-size:0.83rem;font-weight:600;cursor:pointer;' });
                const i = mk('input', { type: 'checkbox', id });
                i.checked = Boolean(checked);
                w.append(i, document.createTextNode(label));
                return w;
            };
            const mkInput = (id, label, type, val, opts = {}) => {
                const w = mk('div');
                w.append(mk('label', { for: id, style: 'display:block;font-size:0.76rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' }, label));
                if (type === 'select') {
                    const s = mk('select', { id, class: 'uniselv-form-input', style: 'width:100%;' });
                    (opts.options || []).forEach(([v, t]) => {
                        const o = mk('option', { value: v }, t);
                        if (String(v) === String(val)) o.selected = true;
                        s.append(o);
                    });
                    w.append(s);
                } else {
                    w.append(mk('input', { id, type, class: 'uniselv-form-input', style: 'width:100%;', value: String(val ?? ''), ...(opts.min ? { min: opts.min } : {}), ...(opts.max ? { max: opts.max } : {}) }));
                }
                return w;
            };
            const pre = d.preflight || {};
            const settings = d.settings || {};
            const lrv = d.laravel || {};
            const redis = d.redis || {};
            const ports = d.port_allocations || [];
            const portInv = d.port_inventory || {};
            const runtimes = d.runtimes || [];
            const logsData = d.logs || this._pltLogResult || {};
            const accounts = lrv.accounts || [];
            const curUser = this._pltSelectedUser || '';

            const jobEl = document.getElementById('uniselv-platform-job');
            if (jobEl && pre.job) {
                const j = pre.job;
                jobEl.textContent = `Last dependency job (${j.target || 'toolchain'}): ${j.state || ''}${j.error ? ' — ' + j.error : ''}`;
                if (j.state === 'running' && !this._pltPolling) {
                    this._startDepPolling();
                }
            }

            host.replaceChildren();

            // 1. OS Preflight & Build Toolchain
            const preBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const preHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;' });
            preHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '1. Build Tools & Composer'),
                mk('span', { class: `uniselv-badge ${pre.ready_for_openswoole_build ? 'badge-normal' : 'badge-warning'}` }, pre.ready_for_openswoole_build ? 'BUILD READY' : 'MISSING BUILD PACKAGES')
            );
            preBox.append(preHead);

            const chipWrap = mk('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;' });
            Object.entries(pre.binaries || {}).forEach(([name, ok]) => {
                chipWrap.append(mk('span', { class: `uniselv-badge ${ok ? 'badge-normal' : 'badge-outline'}`, style: 'font-size:0.75rem;' }, `${name}: ${ok ? 'OK' : 'Missing'}`));
            });
            Object.entries(pre.headers || {}).forEach(([name, ok]) => {
                chipWrap.append(mk('span', { class: `uniselv-badge ${ok ? 'badge-normal' : 'badge-critical'}`, style: 'font-size:0.75rem;' }, `${name}: ${ok ? 'OK' : 'Missing'}`));
            });
            preBox.append(chipWrap);

            const depActions = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' });
            const b1 = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'One-Click Install OS Build Deps');
            b1.onclick = () => this.installPlatformDeps('toolchain');
            const b2 = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, pre.binaries?.composer ? 'Reinstall/Verify Composer' : 'Install Verified Composer');
            b2.onclick = () => this.installPlatformDeps('composer');
            const b3 = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Install Full Toolchain + Composer');
            b3.onclick = () => this.installPlatformDeps('all');
            depActions.append(b1, b2, b3, mk('span', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);' }, pre.composer_path ? `Composer: ${pre.composer_path}` : 'Composer not installed globally'));
            preBox.append(depActions);
            host.append(preBox);

            // 2. Chrome (headless browser) Access
            const chrome = d.chrome || {};
            const chromeBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const chromeHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;' });
            const chromeInstalled = Boolean(chrome.installed);
            const chromeGlobalEn = Boolean(chrome.globally_enabled);
            const chromeAllowedCount = chrome.allowed_count || 0;
            const chromeTotalUsers = chrome.total_users || accounts.length || 0;

            const chromeStatusBadges = mk('div', { style: 'display:flex;gap:6px;align-items:center;' });
            chromeStatusBadges.append(
                mk('span', { class: `uniselv-badge ${chromeInstalled ? (chromeGlobalEn ? 'badge-normal' : 'badge-warning') : 'badge-critical'}` },
                    chromeInstalled ? (chromeGlobalEn ? (chrome.version || 'Google Chrome Active') : 'GLOBALLY DISABLED') : 'NOT INSTALLED'
                ),
                mk('span', { class: 'uniselv-badge badge-outline', style: 'font-size:0.75rem;' }, `Group: ${chrome.group_name || 'uniselv-chrome'} (${chrome.file_mode || '0750'})`)
            );
            chromeHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '2. Chrome (headless browser) Access'),
                chromeStatusBadges
            );
            chromeBox.append(chromeHead);
            chromeBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'Install Google Chrome for tools such as Puppeteer and choose which accounts may use it. Every account stays inside its own limits.'
            ));

            const chromeStats = mk('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;font-size:0.8rem;color: var(--uniselv-text-main);' });
            chromeStats.append(
                mk('span', { class: 'uniselv-badge badge-outline' }, `Executable: ${chrome.executable_path || '/usr/bin/google-chrome'}`),
                mk('span', { class: 'uniselv-badge badge-outline' }, `Permitted Accounts: ${chromeAllowedCount} / ${chromeTotalUsers}`),
                mk('span', { class: `uniselv-badge ${chrome.active_count ? 'badge-warning' : 'badge-outline'}` }, `Active Instances: ${chrome.active_count || 0}`)
            );
            chromeBox.append(chromeStats);

            const chromeToolbar = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:12px;' });
            const chromeToggleLabel = mkCheck('plt-chrome-global-toggle', 'Enable Chrome Engine Globally Across Server', chromeGlobalEn);
            const chromeToggleInput = chromeToggleLabel.querySelector('input');
            if (chromeToggleInput) {
                chromeToggleInput.onchange = () => this.toggleChromeGlobal(chromeToggleInput.checked);
            }
            chromeToolbar.append(chromeToggleLabel);

            const chromeActions = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-left:auto;' });
            if (!chromeInstalled) {
                const bInstChrome = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Install Chrome Engine');
                bInstChrome.onclick = () => this.installChromeEngine();
                chromeActions.append(bInstChrome);
            } else {
                const bTestChrome = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Run Smoke Test');
                bTestChrome.onclick = () => this.testAdminChrome(bTestChrome);
                const bSyncChrome = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Sync OS Permissions');
                bSyncChrome.onclick = () => this.syncChromePermissions();
                const bUninstChrome = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Uninstall Chrome');
                bUninstChrome.onclick = () => this.uninstallChromeEngine();
                chromeActions.append(bTestChrome, bSyncChrome, bUninstChrome);
            }
            chromeToolbar.append(chromeActions);
            chromeBox.append(chromeToolbar);

            const chromeTestOut = mk('div', { id: 'plt-chrome-test-output', style: 'margin-bottom:12px;' });
            chromeBox.append(chromeTestOut);

            const matrixDet = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;', open: true });
            const matrixSum = mk('summary', { style: 'cursor:pointer;font-size:0.83rem;font-weight:700;color: var(--uniselv-text-main);' }, `Chrome access per account (${chromeAllowedCount} of ${chromeTotalUsers} Allowed)`);
            const matrixBody = mk('div', { style: 'margin-top:10px;' });

            const matrixBulk = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;' });
            const bAllowAllChrome = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Grant Chrome to All Accounts');
            bAllowAllChrome.onclick = () => this.bulkUserChromePermissions(true);
            const bRevokeAllChrome = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Revoke Chrome from All Accounts');
            bRevokeAllChrome.onclick = () => this.bulkUserChromePermissions(false);
            matrixBulk.append(bAllowAllChrome, bRevokeAllChrome, mk('span', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);' }, 'Synchronizes immediately with Linux group "uniselv-chrome".'));
            matrixBody.append(matrixBulk);

            const matrixFilterRow = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;' });
            const searchInput = mk('input', {
                type: 'text',
                placeholder: '🔍 Quick search account or plan...',
                class: 'uniselv-form-input',
                style: 'max-width:240px;font-size:0.78rem;padding:4px 10px;height:28px;'
            });
            const filterAll = mk('button', { class: 'uniselv-btn btn-sm btn-primary', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `All (${chromeTotalUsers})`);
            const filterAllowed = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Allowed (${chromeAllowedCount})`);
            const filterExcluded = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Excluded (${chromeTotalUsers - chromeAllowedCount})`);
            matrixFilterRow.append(searchInput, filterAll, filterAllowed, filterExcluded);
            matrixBody.append(matrixFilterRow);

            const uMatrix = chrome.user_matrix || [];
            if (uMatrix.length) {
                const mWrap = mk('div', { class: 'uniselv-table-wrap', style: 'max-height:300px;overflow-y:auto;' });
                const mt = mk('table', { class: 'uniselv-table' });
                const mh = mt.createTHead().insertRow();
                ['Account', 'Plan', 'Chrome Access', 'OS Group Membership', 'Quick Action'].forEach(c => mh.append(mk('th', {}, c)));
                const mb = mt.createTBody();

                let currentFilter = 'all';
                const filterRows = () => {
                    const q = searchInput.value.toLowerCase().trim();
                    const trs = mb.querySelectorAll('tr');
                    trs.forEach(tr => {
                        const u = tr.dataset.username || '';
                        const p = tr.dataset.plan || '';
                        const granted = tr.dataset.granted === '1';
                        const matchesSearch = !q || u.includes(q) || p.includes(q);
                        let matchesFilter = true;
                        if (currentFilter === 'allowed') matchesFilter = granted;
                        if (currentFilter === 'excluded') matchesFilter = !granted;
                        tr.style.display = (matchesSearch && matchesFilter) ? '' : 'none';
                    });
                };
                searchInput.oninput = filterRows;
                filterAll.onclick = () => { currentFilter = 'all'; filterAll.className = 'uniselv-btn btn-sm btn-primary'; filterAllowed.className = 'uniselv-btn btn-sm btn-outline'; filterExcluded.className = 'uniselv-btn btn-sm btn-outline'; filterRows(); };
                filterAllowed.onclick = () => { currentFilter = 'allowed'; filterAllowed.className = 'uniselv-btn btn-sm btn-primary'; filterAll.className = 'uniselv-btn btn-sm btn-outline'; filterExcluded.className = 'uniselv-btn btn-sm btn-outline'; filterRows(); };
                filterExcluded.onclick = () => { currentFilter = 'excluded'; filterExcluded.className = 'uniselv-btn btn-sm btn-primary'; filterAll.className = 'uniselv-btn btn-sm btn-outline'; filterAllowed.className = 'uniselv-btn btn-sm btn-outline'; filterRows(); };

                uMatrix.forEach(row => {
                    const tr = mb.insertRow();
                    tr.dataset.username = (row.username || '').toLowerCase();
                    tr.dataset.plan = (row.plan_name || '').toLowerCase();
                    tr.dataset.granted = row.granted ? '1' : '0';

                    const chk = mk('input', { type: 'checkbox' });
                    chk.checked = Boolean(row.granted);
                    chk.onchange = () => this.toggleUserChromePermission(row.username, chk.checked);

                    const offByCustomer = row.granted && row.user_enabled === false;
                    const stBadge = mk('span', { class: `uniselv-badge ${row.in_os_group ? 'badge-normal' : (offByCustomer ? 'badge-warning' : 'badge-outline')}`, title: offByCustomer ? 'Allowed, but the customer switched it off in their Feature Switches' : '' }, row.in_os_group ? 'IN GROUP' : (offByCustomer ? 'OFF BY CUSTOMER' : 'EXCLUDED'));
                    const quickBtn = mk('button', { class: `uniselv-btn btn-sm ${row.granted ? 'btn-danger' : 'btn-outline'}`, type: 'button', style: 'padding:2px 8px;font-size:0.72rem;' }, row.granted ? 'Revoke' : 'Grant');
                    quickBtn.onclick = () => this.toggleUserChromePermission(row.username, !row.granted);

                    [row.username, row.plan_name, chk, stBadge, quickBtn].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                mWrap.append(mt);
                matrixBody.append(mWrap);
            }
            matrixDet.append(matrixSum, matrixBody);
            chromeBox.append(matrixDet);
            host.append(chromeBox);

            // 3. Cloudflare WARP Proxy Access
            const warp = d.warp || {};
            const warpBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const warpHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;' });
            const warpInstalled = Boolean(warp.installed);
            const warpGlobalEn = warp.globally_enabled !== false;
            const warpConnected = Boolean(warp.connected);
            const warpAllowedCount = warp.allowed_count || 0;
            const warpTotalUsers = warp.total_users || accounts.length || 0;
            const warpPort = warp.proxy_port || 40000;

            const warpStatusBadges = mk('div', { style: 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;' });
            warpStatusBadges.append(
                mk('span', { class: `uniselv-badge ${warpInstalled ? (warpGlobalEn ? (warpConnected ? 'badge-normal' : 'badge-warning') : 'badge-warning') : 'badge-critical'}` },
                    warpInstalled ? (warpGlobalEn ? (warpConnected ? `CONNECTED (${warp.account_type || 'Free WARP'})` : (warp.connection_state || 'DISCONNECTED')) : 'GLOBALLY DISABLED') : 'NOT INSTALLED'
                ),
                mk('span', { class: 'uniselv-badge badge-outline', style: 'font-size:0.75rem;' }, `Proxy: 127.0.0.1:${warpPort} (${warp.firewall_active ? 'nftables Active' : 'Firewall Pending'})`)
            );
            warpHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '3. Cloudflare WARP Proxy Access'),
                warpStatusBadges
            );
            warpBox.append(warpHead);
            warpBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'A local Cloudflare WARP proxy that chosen accounts can use for outgoing traffic. It never changes the normal network routes of the server or other sites.'
            ));

            const csfEgress = warp.csf_egress || {};
            const warpStats = mk('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;font-size:0.8rem;color: var(--uniselv-text-main);' });
            warpStats.append(
                mk('span', { class: 'uniselv-badge badge-outline' }, `CLI: ${warp.cli_path || '/usr/bin/warp-cli'} (${warp.cli_mode || '0750'})`),
                mk('span', { class: 'uniselv-badge badge-outline' }, `Mode: ${warp.warp_mode || 'proxy'}`),
                mk('span', { class: 'uniselv-badge badge-outline' }, `Permitted Accounts: ${warpAllowedCount} / ${warpTotalUsers}`),
                mk('span', { class: 'uniselv-badge badge-outline' }, `Firewall Table: ${warp.firewall_table || 'inet uniselv_warp'}`),
                mk('span', { class: `uniselv-badge ${csfEgress.egress_blocked ? 'badge-critical' : (csfEgress.csf_installed ? 'badge-normal' : 'badge-outline')}` },
                    csfEgress.egress_blocked ? 'CSF Egress: BLOCKED' : (csfEgress.csf_installed ? 'CSF Egress: OK' : 'CSF: Not Detected')
                )
            );
            warpBox.append(warpStats);

            if (csfEgress.egress_blocked) {
                const csfWarn = mk('div', { id: 'plt-warp-csf-warning', class: 'uniselv-alert-box alert-danger', style: 'margin-bottom:12px;' });
                csfWarn.append(
                    mk('div', { style: 'font-weight:700;margin-bottom:6px;' }, 'CSF Firewall Is Blocking Cloudflare WARP Outbound UDP Traffic'),
                    mk('div', { style: 'font-size:0.82rem;margin-bottom:6px;' },
                        `CSF OUTPUT policy is DROP. Missing UDP_OUT: ${(csfEgress.missing_udp_out || []).join(', ') || 'none'}`
                        + ((csfEgress.missing_udp6_out || []).length ? ` | Missing UDP6_OUT: ${csfEgress.missing_udp6_out.join(', ')}` : '')
                    ),
                    this._mkCodeCopyBox(csfEgress.required_ports || '443,2408,4443,8095,8443', 'Copy Required WARP Ports')
                );
                const stepOl = mk('ol', { style: 'margin:8px 0 10px 18px;padding:0;font-size:0.81rem;line-height:1.55;' });
                (csfEgress.webuzo_steps || []).forEach(st => stepOl.append(mk('li', {}, st)));
                csfWarn.append(stepOl);
                const bRecheckCsf = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button', id: 'plt-warp-csf-recheck-btn' }, '🔄 Re-check CSF & Test WARP');
                bRecheckCsf.onclick = () => this.testWarpCsfAndConnect(bRecheckCsf);
                csfWarn.append(bRecheckCsf);
                warpBox.append(csfWarn);
            }

            const warpToolbar = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:10px;' });
            const warpToggleLabel = mkCheck('plt-warp-global-toggle', 'Enable WARP Proxy Globally Across Server', warpGlobalEn);
            const warpToggleInput = warpToggleLabel.querySelector('input');
            if (warpToggleInput) {
                warpToggleInput.onchange = () => this.toggleWarpGlobal(warpToggleInput.checked);
            }
            warpToolbar.append(warpToggleLabel);

            const warpActions = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-left:auto;' });
            if (!warpInstalled) {
                const bInstWarp = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button', id: 'plt-warp-install-btn' }, 'Install Cloudflare WARP');
                bInstWarp.onclick = () => this.installWarpEngine();
                warpActions.append(bInstWarp);
            } else {
                const bTestWarp = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Run Smoke Test');
                bTestWarp.onclick = () => this.testAdminWarp(bTestWarp);
                const bCsfCheck = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: 'plt-warp-csf-check-btn' }, 'CSF + Tunnel Check');
                bCsfCheck.onclick = () => this.testWarpCsfAndConnect(bCsfCheck);
                const bSyncWarp = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Sync Firewall & Permissions');
                bSyncWarp.onclick = () => this.syncWarpPermissions();
                const bUninstWarp = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Uninstall WARP');
                bUninstWarp.onclick = () => this.uninstallWarpEngine();
                warpActions.append(bTestWarp, bCsfCheck, bSyncWarp, bUninstWarp);
            }
            warpToolbar.append(warpActions);
            warpBox.append(warpToolbar);

            // WARP Port & Consumer WARP+ License Controls
            const warpCfgRow = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:12px;' });
            const portGrp = mk('div', { style: 'min-width:140px;' });
            portGrp.append(
                mk('label', { for: 'plt-warp-proxy-port', style: 'display:block;font-size:0.75rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' }, 'Local SOCKS5 Port'),
                mk('input', { id: 'plt-warp-proxy-port', type: 'number', min: '1024', max: '65535', value: String(warpPort), class: 'uniselv-form-input', style: 'width:130px;font-size:0.82rem;padding:5px 8px;' })
            );
            const licGrp = mk('div', { style: 'flex:1;min-width:210px;' });
            licGrp.append(
                mk('label', { for: 'plt-warp-license-key', style: 'display:block;font-size:0.75rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' },
                    warp.license_configured ? 'WARP+ License Key (Configured — leave blank to keep)' : 'Optional Consumer WARP+ License Key'
                ),
                mk('input', { id: 'plt-warp-license-key', type: 'password', placeholder: warp.license_configured ? '•••••••• (saved)' : 'Enter WARP+ key (optional)', class: 'uniselv-form-input', style: 'width:100%;font-size:0.82rem;padding:5px 8px;' })
            );
            const bSaveWarpCfg = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Save WARP Settings');
            bSaveWarpCfg.onclick = () => this.saveWarpSettings();
            warpCfgRow.append(portGrp, licGrp, bSaveWarpCfg);
            if (warp.license_configured) {
                const bResetWarpLic = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Revert to Free WARP');
                bResetWarpLic.onclick = () => this.revertWarpToFree();
                warpCfgRow.append(bResetWarpLic);
            }
            warpBox.append(warpCfgRow);

            const warpTestOut = mk('div', { id: 'plt-warp-test-output', style: 'margin-bottom:12px;' });
            if (this._lastWarpCsfCheck) {
                this._renderWarpCsfCheckResult(warpTestOut, this._lastWarpCsfCheck);
            }
            warpBox.append(warpTestOut);

            const wMatrixDet = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;', open: true });
            const wMatrixSum = mk('summary', { style: 'cursor:pointer;font-size:0.83rem;font-weight:700;color: var(--uniselv-text-main);' }, `WARP access per account (${warpAllowedCount} of ${warpTotalUsers} Allowed)`);
            const wMatrixBody = mk('div', { style: 'margin-top:10px;' });

            const wMatrixBulk = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;' });
            const bAllowAllWarp = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Grant WARP to All Accounts');
            bAllowAllWarp.onclick = () => this.bulkUserWarpPermissions(true);
            const bRevokeAllWarp = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Revoke WARP from All Accounts');
            bRevokeAllWarp.onclick = () => this.bulkUserWarpPermissions(false);
            wMatrixBulk.append(bAllowAllWarp, bRevokeAllWarp, mk('span', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);' }, 'Updates nftables UID firewall & group "uniselv-warp" immediately.'));
            wMatrixBody.append(wMatrixBulk);

            const wFilterRow = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;' });
            const wSearchInput = mk('input', {
                type: 'text',
                placeholder: '🔍 Quick search account or plan...',
                class: 'uniselv-form-input',
                style: 'max-width:240px;font-size:0.78rem;padding:4px 10px;height:28px;'
            });
            const wFilterAll = mk('button', { class: 'uniselv-btn btn-sm btn-primary', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `All (${warpTotalUsers})`);
            const wFilterAllowed = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Allowed (${warpAllowedCount})`);
            const wFilterExcluded = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Excluded (${warpTotalUsers - warpAllowedCount})`);
            wFilterRow.append(wSearchInput, wFilterAll, wFilterAllowed, wFilterExcluded);
            wMatrixBody.append(wFilterRow);

            const wMatrix = warp.user_matrix || [];
            if (wMatrix.length) {
                const wmWrap = mk('div', { class: 'uniselv-table-wrap', style: 'max-height:300px;overflow-y:auto;' });
                const wmt = mk('table', { class: 'uniselv-table' });
                const wmh = wmt.createTHead().insertRow();
                ['Account', 'Plan', 'WARP Access', 'Firewall / Group', 'Usage', 'Quick Action'].forEach(c => wmh.append(mk('th', c === 'Usage' ? { title: 'New connections and data sent through WARP since the firewall was last refreshed' } : {}, c)));
                const wmb = wmt.createTBody();

                let wCurrentFilter = 'all';
                const wFilterRows = () => {
                    const q = wSearchInput.value.toLowerCase().trim();
                    wmb.querySelectorAll('tr').forEach(tr => {
                        const u = tr.dataset.username || '';
                        const p = tr.dataset.plan || '';
                        const granted = tr.dataset.granted === '1';
                        const matchesSearch = !q || u.includes(q) || p.includes(q);
                        let matchesFilter = true;
                        if (wCurrentFilter === 'allowed') matchesFilter = granted;
                        if (wCurrentFilter === 'excluded') matchesFilter = !granted;
                        tr.style.display = (matchesSearch && matchesFilter) ? '' : 'none';
                    });
                };
                wSearchInput.oninput = wFilterRows;
                wFilterAll.onclick = () => { wCurrentFilter = 'all'; wFilterAll.className = 'uniselv-btn btn-sm btn-primary'; wFilterAllowed.className = 'uniselv-btn btn-sm btn-outline'; wFilterExcluded.className = 'uniselv-btn btn-sm btn-outline'; wFilterRows(); };
                wFilterAllowed.onclick = () => { wCurrentFilter = 'allowed'; wFilterAllowed.className = 'uniselv-btn btn-sm btn-primary'; wFilterAll.className = 'uniselv-btn btn-sm btn-outline'; wFilterExcluded.className = 'uniselv-btn btn-sm btn-outline'; wFilterRows(); };
                wFilterExcluded.onclick = () => { wCurrentFilter = 'excluded'; wFilterExcluded.className = 'uniselv-btn btn-sm btn-primary'; wFilterAll.className = 'uniselv-btn btn-sm btn-outline'; wFilterAllowed.className = 'uniselv-btn btn-sm btn-outline'; wFilterRows(); };

                wMatrix.forEach(row => {
                    const tr = wmb.insertRow();
                    tr.dataset.username = (row.username || '').toLowerCase();
                    tr.dataset.plan = (row.plan_name || '').toLowerCase();
                    tr.dataset.granted = row.granted ? '1' : '0';

                    const chk = mk('input', { type: 'checkbox' });
                    chk.checked = Boolean(row.granted);
                    chk.onchange = () => this.toggleUserWarpPermission(row.username, chk.checked);

                    const offByCustomer = row.granted && row.user_enabled === false;
                    const stBadge = mk('span', { class: `uniselv-badge ${row.effective_allowed ? 'badge-normal' : (offByCustomer ? 'badge-warning' : 'badge-outline')}`, title: offByCustomer ? 'Allowed, but the customer switched it off in their Feature Switches' : '' }, row.effective_allowed ? 'UID PERMITTED' : (offByCustomer ? 'OFF BY CUSTOMER' : 'BLOCKED'));
                    const quickBtn = mk('button', { class: `uniselv-btn btn-sm ${row.granted ? 'btn-danger' : 'btn-outline'}`, type: 'button', style: 'padding:2px 8px;font-size:0.72rem;' }, row.granted ? 'Revoke' : 'Grant');
                    quickBtn.onclick = () => this.toggleUserWarpPermission(row.username, !row.granted);

                    const u = row.usage || {};
                    const fmtB = (b) => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MiB' : (b >= 1024 ? (b / 1024).toFixed(1) + ' KiB' : (b || 0) + ' B');
                    const usageCell = row.effective_allowed ? `${u.connections || 0} conn · ${fmtB(u.bytes_sent || 0)} sent` : '-';
                    [row.username, row.plan_name, chk, stBadge, usageCell, quickBtn].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                wmWrap.append(wmt);
                wMatrixBody.append(wmWrap);
            }
            wMatrixDet.append(wMatrixSum, wMatrixBody);
            warpBox.append(wMatrixDet);
            host.append(warpBox);

            // 4. Laravel & Background Workers
            const sup = d.supervisor || pre.supervisor || {};
            const stack = d.stack_readiness || {};
            const lrvBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const lrvHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;' });
            const lrvEnabled = settings.platform_laravel_services_enabled !== '0';
            const supGlobalEn = settings.platform_supervisor_enabled !== '0';
            const allowedList = String(settings.platform_laravel_allowed_types || 'queue,horizon,reverb,scheduler').split(',').map(x => x.trim()).filter(Boolean);
            lrvHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '4. Laravel & Background Workers'),
                mk('span', { class: `uniselv-badge ${lrvEnabled ? 'badge-normal' : 'badge-warning'}` }, lrvEnabled ? 'SERVER CAPABILITIES ACTIVE' : 'GLOBALLY PAUSED BY ADMIN')
            );
            lrvBox.append(lrvHead);
            lrvBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'Admin installs missing server packages, activates or deactivates capabilities globally, and grants per-user permissions. Users configure Queue, Horizon, Reverb, and Scheduler strictly from their own project settings — zero .env editing here.'
            ));

            // 2A. Server Capabilities Matrix (Supervisor, Queue, Horizon, Reverb, Scheduler)
            const capWrap = mk('div', { class: 'uniselv-table-wrap', style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;margin-bottom:10px;' });
            const capTbl = mk('table', { class: 'uniselv-table' });
            const capHr = capTbl.createTHead().insertRow();
            ['Server Capability', 'Server Installation & Prerequisites', 'Status', 'Admin Controls'].forEach(c => capHr.append(mk('th', {}, c)));
            const capTb = capTbl.createTBody();
            const capRows = [
                { key: 'supervisor', info: stack.supervisor || {}, installed: Boolean(sup.installed), active: Boolean(sup.runtime_active) && supGlobalEn, summary: (stack.supervisor?.summary) || (sup.installed ? `${sup.unit_name || 'supervisor.service'}` : 'Supervisor binaries not installed'), installTarget: sup.installed ? '' : 'supervisor' },
                { key: 'queue', info: stack.queue || {}, installed: stack.queue ? Boolean(stack.queue.installed) : true, active: lrvEnabled && allowedList.includes('queue'), summary: stack.queue?.summary || 'PHP CLI + Supervisor/systemd worker ready', installTarget: stack.queue?.install_target || '' },
                { key: 'horizon', info: stack.horizon || {}, installed: stack.horizon ? Boolean(stack.horizon.installed) : Boolean(pre.binaries?.['redis-cli']), active: lrvEnabled && allowedList.includes('horizon'), summary: stack.horizon?.summary || 'Redis + PHP pcntl/posix/redis', installTarget: stack.horizon?.install_target || '' },
                { key: 'reverb', info: stack.reverb || {}, installed: stack.reverb ? Boolean(stack.reverb.installed) : true, active: lrvEnabled && allowedList.includes('reverb'), summary: stack.reverb?.summary || 'Dedicated WS port pool (20000-59990) + PHP sockets/pcntl', installTarget: stack.reverb?.install_target || '' },
                { key: 'scheduler', info: stack.scheduler || {}, installed: stack.scheduler ? Boolean(stack.scheduler.installed) : true, active: lrvEnabled && allowedList.includes('scheduler'), summary: stack.scheduler?.summary || 'Cron daemon + PHP CLI', installTarget: stack.scheduler?.install_target || '' },
                ...(stack.php85 ? [{ key: 'php85', info: stack.php85, installed: Boolean(stack.php85.installed), active: Boolean(stack.php85.runtime_active), summary: stack.php85.summary || '', installTarget: '' }] : []),
            ];
            capRows.forEach(row => {
                const tr = capTb.insertRow();
                const labels = { php85: 'PHP 8.5 + OpenSSL 3.5', supervisor: 'Supervisor Daemon', queue: 'Laravel Queue Workers', horizon: 'Laravel Horizon', reverb: 'Laravel Reverb / WebSocket', scheduler: 'Laravel Scheduler' };
                const instBadge = mk('span', { class: `uniselv-badge ${row.installed ? 'badge-normal' : 'badge-warning'}`, style: 'margin-right:6px;' }, row.installed ? 'Installed / Ready' : 'Missing Package');
                const instCell = mk('div', { style: 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;' });
                instCell.append(instBadge, mk('span', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);' }, row.summary));
                const stBadge = mk('span', { class: `uniselv-badge ${row.active ? 'badge-normal' : 'badge-critical'}` }, row.key === 'php85' ? (row.active ? 'READY' : (row.installed ? 'OPENSSL < 3.5' : 'NOT INSTALLED')) : (row.active ? 'ACTIVE' : 'DEACTIVATED'));
                const actTd = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' });
                if (row.key === 'supervisor') {
                    if (!sup.installed) {
                        const sbInst = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button', id: 'plt-sup-install-btn' }, 'Install Supervisor');
                        sbInst.onclick = () => this.runSupervisorAction('install');
                        actTd.append(sbInst);
                    } else {
                        const sbToggle = mk('button', { class: `uniselv-btn btn-sm ${sup.runtime_active ? 'btn-danger' : 'btn-primary'}`, type: 'button', id: sup.runtime_active ? 'plt-sup-stop-btn' : 'plt-sup-start-btn' }, sup.runtime_active ? 'Deactivate' : 'Activate');
                        sbToggle.onclick = () => this.runSupervisorAction(sup.runtime_active ? 'disable' : 'enable');
                        const sbRest = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: 'plt-sup-start-btn-restart' }, 'Restart');
                        sbRest.onclick = () => this.runSupervisorAction('restart');
                        const sbTest = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: 'plt-sup-test-btn' }, 'Test');
                        sbTest.onclick = () => this.runSupervisorAction('test');
                        actTd.append(sbToggle, sbRest, sbTest);
                    }
                } else if (row.key === 'php85') {
                    const chk = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', title: 'Run the PHP 8.5 / OpenSSL check again' }, 'Check again');
                    chk.onclick = () => this.loadPlatformAdmin();
                    const mcInst = Boolean(row.info?.modern_curl_installed);
                    const mcBtn = mk('button', {
                        class: `uniselv-btn btn-sm ${mcInst ? 'btn-danger' : 'btn-primary'}`,
                        type: 'button',
                        title: 'Build or remove side-by-side modern libcurl 8.x linked against OpenSSL 3.5'
                    }, mcInst ? 'Uninstall Modern cURL' : 'Install Modern cURL');
                    mcBtn.onclick = async () => {
                        const ok = await UniselvModal.ask(
                            mcInst
                                ? 'Remove side-by-side modern libcurl (/usr/local/uniselv-curl) and revert PHP pools to Webuzo curl-7?'
                                : 'Build and activate the latest side-by-side modern libcurl 8.x linked against OpenSSL 3.5? This resolves cURL 56 EOF issues when using OpenSSL 3.5 on PHP pools.',
                            { title: mcInst ? 'Uninstall Modern cURL' : 'Install Modern cURL', confirmText: mcInst ? 'Uninstall' : 'Install', danger: mcInst }
                        );
                        if (!ok) return;
                        mcBtn.disabled = true;
                        mcBtn.textContent = mcInst ? 'Removing...' : 'Building...';
                        try {
                            const r = await this.apiCall(mcInst ? 'uninstall_modern_curl' : 'install_modern_curl', {});
                            if (r && r.success) {
                                UniselvNotify.success(r.message || 'Done');
                                this.loadPlatformAdmin();
                            } else {
                                UniselvNotify.error((r && r.error) || 'Operation failed');
                            }
                        } catch (e) {
                            UniselvNotify.error(e.message || 'Request failed');
                        } finally {
                            mcBtn.disabled = false;
                        }
                    };
                    actTd.append(chk, mcBtn);
                } else {
                    if (row.installTarget) {
                        const ib = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, `Install ${row.installTarget.toUpperCase()}`);
                        ib.onclick = () => this.installPlatformDeps(row.installTarget);
                        actTd.append(ib);
                    }
                    const tb = mk('button', { class: `uniselv-btn btn-sm ${row.active ? 'btn-danger' : 'btn-primary'}`, type: 'button', id: `plt-cap-toggle-${row.key}` }, row.active ? 'Deactivate' : 'Activate');
                    tb.onclick = () => this.toggleGlobalCapability(row.key, !row.active, allowedList, settings);
                    actTd.append(tb);
                }
                [mk('strong', {}, labels[row.key]), instCell, stBadge, actTd].forEach(v => {
                    const td = tr.insertCell();
                    if (v instanceof Node) td.append(v);
                    else td.textContent = String(v ?? '-');
                });
            });
            capWrap.append(capTbl);
            lrvBox.append(capWrap);
            const supOut = mk('div', { id: 'plt-sup-output', style: 'margin-bottom:10px;' });
            lrvBox.append(supOut);
            if (this._pltSupResult) this._renderPlatformStepBox(supOut, this._pltSupResult, 'Supervisor Verification');

            const lrvPolicyRow = mk('div', { style: 'display:flex;gap:14px;flex-wrap:wrap;align-items:center;padding:10px 12px;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;margin-bottom:10px;' });
            lrvPolicyRow.append(
                mkCheck('plt-lrv-global-en', 'Enable User Laravel Access', lrvEnabled),
                mkCheck('plt-lrv-allow-queue', 'Queue', allowedList.includes('queue')),
                mkCheck('plt-lrv-allow-horizon', 'Horizon (>=512 MiB)', allowedList.includes('horizon')),
                mkCheck('plt-lrv-allow-reverb', 'Reverb WS (>=512 MiB)', allowedList.includes('reverb')),
                mkCheck('plt-lrv-allow-scheduler', 'Scheduler', allowedList.includes('scheduler')),
                mkCheck('plt-sup-global-en', 'Allow Scoped Supervisor Mode', supGlobalEn)
            );
            const saveLrvPolicyBtn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button', style: 'margin-left:auto;' }, 'Save Global Policy');
            saveLrvPolicyBtn.onclick = () => this.savePlatformSettings();
            lrvPolicyRow.append(saveLrvPolicyBtn);
            lrvBox.append(lrvPolicyRow);

            // Per-User Permission Matrix (Admin decides which users get Queue / Horizon / Reverb / Scheduler / Supervisor)
            const allUserPerms = d.user_permissions || {};
            const permAcct = curUser || accounts[0] || '';
            if (accounts.length) {
                const pCard = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:10px;' });
                const pTop = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px;' });
                pTop.append(mk('span', { style: 'font-size:0.82rem;font-weight:700;color: var(--uniselv-text-main);' }, 'Per-User Feature Permissions:'));
                const pAcctSel = mk('select', { id: 'plt-perm-acct', class: 'uniselv-form-input', style: 'min-width:170px;' });
                accounts.forEach(u => {
                    const o = mk('option', { value: u }, u);
                    if (u === permAcct) o.selected = true;
                    pAcctSel.append(o);
                });
                const pChecks = mk('div', { style: 'display:flex;gap:14px;flex-wrap:wrap;align-items:center;' });
                const renderUserPermChecks = (uname) => {
                    pChecks.replaceChildren();
                    const up = allUserPerms[uname] || {};
                    pChecks.append(
                        mkCheck('plt-up-queue', 'Queue Workers', up.platform_laravel_queue !== false),
                        mkCheck('plt-up-horizon', 'Horizon', up.platform_laravel_horizon !== false),
                        mkCheck('plt-up-reverb', 'Reverb WS', up.platform_laravel_reverb !== false),
                        mkCheck('plt-up-scheduler', 'Scheduler', up.platform_laravel_scheduler !== false),
                        mkCheck('plt-up-supervisor', 'Supervisor Access (No Terminal Needed)', Boolean(up.platform_supervisor)),
                        mkCheck('plt-up-chrome', 'Chrome Engine (Headless/Puppeteer)', Boolean(up.platform_chrome))
                    );
                };
                renderUserPermChecks(permAcct);
                pAcctSel.onchange = () => renderUserPermChecks(pAcctSel.value);

                const pSave = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button', id: 'plt-up-save-btn' }, 'Save User Permissions');
                pSave.onclick = () => this.saveUserPlatformPermissions(pAcctSel.value);
                const pAllowAll = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Enable All');
                pAllowAll.onclick = () => this.saveUserPlatformPermissions(pAcctSel.value, { platform_laravel_queue: 1, platform_laravel_horizon: 1, platform_laravel_reverb: 1, platform_laravel_scheduler: 1, platform_supervisor: 1, platform_chrome: 1 });
                const pRevokeAll = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Disable All');
                pRevokeAll.onclick = () => this.saveUserPlatformPermissions(pAcctSel.value, { platform_laravel_queue: 0, platform_laravel_horizon: 0, platform_laravel_reverb: 0, platform_laravel_scheduler: 0, platform_supervisor: 0, platform_chrome: 0 });
                pTop.append(pAcctSel, pSave, pAllowAll, pRevokeAll);
                pCard.append(pTop, pChecks);
                lrvBox.append(pCard);
            }

            const fleetBar = mk('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;' });
            fleetBar.append(mk('span', { style: 'font-size:0.82rem;font-weight:600;color: var(--uniselv-text-muted);' }, 'Fleet Account Filter:'));
            const acctSel = mk('select', { id: 'plt-acct-select', class: 'uniselv-form-input', style: 'min-width:200px;' });
            const allOpt = mk('option', { value: '' }, 'All Accounts (Fleet Overview)');
            if (!curUser) allOpt.selected = true;
            acctSel.append(allOpt);
            accounts.forEach(u => {
                const o = mk('option', { value: u }, u);
                if (u === curUser) o.selected = true;
                acctSel.append(o);
            });
            acctSel.onchange = () => {
                this._pltSelectedUser = acctSel.value;
                this.loadPlatformAdmin();
            };
            const selfTestBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: 'plt-lrv-selftest-btn' }, curUser ? `Run Self-Test (${curUser})` : 'Run Live Laravel Self-Test');
            selfTestBtn.onclick = () => this.runPlatformLaravelSelfTest(accounts[0] || '');
            fleetBar.append(acctSel, selfTestBtn, mk('span', { style: 'font-size:0.79rem;color: var(--uniselv-text-muted);' }, 'Auto-discovered project Supervisor workers & active tenant services (no manual setup or .env editing).'));
            lrvBox.append(fleetBar);
            if (curUser && this.mountLaravelSiteProfiles) this.mountLaravelSiteProfiles(lrvBox, curUser);

            if (lrv.budget) {
                const b = lrv.budget;
                lrvBox.append(mk('div', { style: 'font-size:0.82rem;color: var(--uniselv-text-muted);margin-bottom:10px;' },
                    `Account Budget (${b.username}): Plan=${b.plan_name} · Slice=${b.expected_slice} · Max Queue Workers=${b.max_queue_workers} · Max Worker RAM=${b.max_worker_memory_mb} MiB · Horizon/Reverb=${b.horizon_allowed ? 'Allowed' : 'Disabled (<512 MiB or policy)'}`
                ));
            }

            const lrvOut = mk('div', { id: 'plt-lrv-output', style: 'margin-bottom:10px;' });
            lrvBox.append(lrvOut);
            if (this._pltLaravelResult) {
                this._renderPlatformStepBox(lrvOut, this._pltLaravelResult, 'Laravel Service Verification');
            }

            // Services fleet table
            const svcs = lrv.services || [];
            if (svcs.length) {
                const wrap = mk('div', { class: 'uniselv-table-wrap', style: 'margin-bottom:10px;' });
                const tbl = mk('table', { class: 'uniselv-table' });
                const hr = tbl.createTHead().insertRow();
                ['Account', 'Service', 'Project', 'PHP', 'Workers / Port', 'Slice / State', 'Admin Controls'].forEach(c => hr.append(mk('th', {}, c)));
                const tb = tbl.createTBody();
                svcs.forEach(s => {
                    const tr = tb.insertRow();
                    const actTd = mk('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;' });
                    [['start', 'Start'], ['stop', 'Stop'], ['restart', 'Restart'], [s.enabled ? 'disable' : 'enable', s.enabled ? 'Disable' : 'Enable'], ['test', 'Test'], ['logs', 'Logs'], ['uninstall', s.orphaned ? 'Clean / Remove' : 'Remove']].forEach(([op, lbl]) => {
                        const b = mk('button', { class: `uniselv-btn btn-sm ${op === 'uninstall' ? 'btn-danger' : 'btn-outline'}`, type: 'button', style: 'padding:3px 7px;font-size:0.74rem;' }, lbl);
                        b.onclick = async () => {
                            if (op === 'uninstall' && !await UniselvModal.ask(`Are you sure you want to stop and remove worker "${s.service_slug}" for ${s.username}?`)) return;
                            this.controlLaravelService(s.id, op, false, s.username);
                        };
                        actTd.append(b);
                    });
                    const cells = [
                        s.username,
                        `${s.service_type.toUpperCase()} (${s.service_slug})`,
                        s.app_path,
                        s.php_branch,
                        ['reverb', 'voice_relay'].includes(s.service_type) ? `Port ${s.port || '-'}` : `${s.workers}w (${s.queues})`,
                        mk('span', { class: `uniselv-badge ${s.orphaned ? 'badge-critical' : (s.runtime_active ? 'badge-normal' : (s.active_state === 'failed' ? 'badge-critical' : 'badge-warning'))}` }, s.orphaned ? `⚠️ Orphaned (Missing Project)` : `${s.active_state || 'inactive'} · ${s.slice || '-'}`),
                        actTd
                    ];
                    cells.forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                wrap.append(tbl);
                lrvBox.append(wrap);
            } else {
                lrvBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.84rem;color: var(--uniselv-text-muted);' }, curUser ? `No managed Laravel services deployed by ${curUser}.` : 'No managed Laravel services deployed across accounts yet. Customers configure their own projects from Enduser -> App Services & Tools.'));
            }

            // Optional collapsible Admin Support Override
            const supDet = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:8px 12px;' });
            supDet.append(mk('summary', { style: 'cursor:pointer;font-size:0.82rem;font-weight:600;color: var(--uniselv-text-muted);' }, 'Support Override: Provision Laravel Service on Behalf of Selected Account (Optional)'));
            const supBody = mk('div', { style: 'margin-top:10px;' });
            const disc = lrv.discovered_apps || [];
            const phpBranches = lrv.php_branches || ['php84'];
            const defaultPhp = disc[0]?.recommended_php || phpBranches[phpBranches.length - 1] || 'php84';
            if (!curUser) {
                supBody.append(mk('p', { style: 'margin:0;font-size:0.82rem;color: var(--uniselv-text-muted);' }, 'Select a specific account from Fleet Account Filter above to inspect its Laravel projects or provision a support unit.'));
            } else {
                const warnBox = mk('div', { id: 'plt-lrv-env-warn', style: 'display:none;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;border-radius:8px;padding:8px 10px;font-size:0.8rem;margin-bottom:10px;' });
                if (disc.length) {
                    const dWrap = mk('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;align-items:center;' });
                    dWrap.append(mk('span', { style: 'font-size:0.8rem;font-weight:600;color: var(--uniselv-text-main);' }, 'Discovered Laravel Projects:'));
                    disc.forEach(app => {
                        const tag = this._formatLaravelAppLabel(app, app.relative_path === '.' ? '~/ (root)' : app.app_path);
                        const btn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'font-size:0.76rem;' }, tag);
                        btn.onclick = () => this._applyLaravelAppDefaults('plt-lrv', app, phpBranches);
                        dWrap.append(btn);
                    });
                    supBody.append(dWrap);
                }
                const fGrid = mk('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end;' });
                const defaultAppPath = disc[0]?.app_path || `/home/${curUser}/public_html`;
                fGrid.append(
                    mkInput('plt-lrv-type', 'Service Type', 'select', 'queue', {
                        options: [['queue', 'Laravel Queue Worker'], ['horizon', 'Laravel Horizon'], ['reverb', 'Laravel Reverb WebSocket'], ['scheduler', 'Laravel Scheduler']]
                    }),
                    mkInput('plt-lrv-app-path', 'Project Path (artisan)', 'text', defaultAppPath),
                    mkInput('plt-lrv-php', 'PHP Version', 'select', defaultPhp, {
                        options: phpBranches.map(p => [p, p.toUpperCase()])
                    }),
                    mkInput('plt-lrv-workers', 'Workers', 'number', '1', { min: 1, max: 16 }),
                    mkInput('plt-lrv-queues', 'Queues', 'text', disc[0]?.recommended_queues || 'default')
                );
                const instBtn = mk('button', { class: 'uniselv-btn btn-outline', type: 'button' }, `Install for ${curUser}`);
                instBtn.onclick = () => this.installLaravelService(true);
                const instWrap = mk('div');
                instWrap.append(instBtn);
                fGrid.append(instWrap);
                supBody.append(fGrid, warnBox);
                if (disc[0]) this._renderLaravelEnvWarning(warnBox, disc[0]);
            }
            supDet.append(supBody);
            lrvBox.append(supDet);
            host.append(lrvBox);

            // 3. Redis ACL Isolation Policy & Dedicated Port Registry
            const isoBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const isoHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;' });
            const redisGlobalEn = settings.platform_redis_acl_enabled !== '0';
            const redisOnline = redis.redis_running !== false;
            const redisBadges = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' });
            redisBadges.append(
                mk('span', { class: `uniselv-badge ${redisOnline ? 'badge-normal' : 'badge-critical'}` }, redisOnline ? 'REDIS ONLINE' : 'REDIS SERVICE STOPPED'),
                mk('span', { class: `uniselv-badge ${redis.default_protected ? 'badge-normal' : 'badge-warning'}` }, redis.default_protected ? 'DEFAULT USER PROTECTED' : 'PASSWORDLESS ACCESS ENABLED')
            );
            isoHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, `5. Redis Access per Account & App Ports (Redis ${redis.redis_version || 'N/A'})`),
                redisBadges
            );
            isoBox.append(isoHead);
            if (!redisOnline) {
                isoBox.append(mk('div', { style: 'background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:8px;padding:8px 12px;font-size:0.82rem;margin-bottom:10px;' }, `Redis service is currently stopped or unreachable${redis.error ? `: ${redis.error}` : '. Check redis.service and ACL file.'}`));
            }
            const rBar = mk('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:10px 12px;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;margin-bottom:10px;' });
            const rSaveEn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Save Redis Policy');
            rSaveEn.onclick = () => this.savePlatformSettings();
            const rLock = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Disable Passwordless Access');
            rLock.onclick = () => this.runAdminRedisAction('lock_default', true);
            rLock.disabled = redis.default_protected;
            rBar.append(
                mkCheck('plt-redis-global-en', 'Allow Enduser Self-Service Redis ACL', redisGlobalEn),
                rSaveEn,
                rLock
            );
            isoBox.append(rBar);
            const rOut = mk('div', { id: 'plt-redis-output', style: 'margin-bottom:10px;' });
            isoBox.append(rOut);
            if (this._pltRedisTestResult) {
                this._renderPlatformStepBox(rOut, this._pltRedisTestResult, 'Redis ACL Isolation Verification');
            }

            if ((redis.accounts || []).length) {
                const rWrap = mk('div', { class: 'uniselv-table-wrap', style: 'margin-bottom:10px;' });
                const rt = mk('table', { class: 'uniselv-table' });
                const rh = rt.createTHead().insertRow();
                ['Account', 'Redis User', 'Key Prefix', 'Status', 'Password (Masked)', 'Actions'].forEach(c => rh.append(mk('th', {}, c)));
                const rb = rt.createTBody();
                redis.accounts.forEach(a => {
                    const tr = rb.insertRow();
                    const acts = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' });
                    const tBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'padding:3px 8px;font-size:0.74rem;' }, 'Test ACL');
                    tBtn.onclick = () => this.runAdminRedisAction('test', false, a.username);
                    const rvBtn = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button', style: 'padding:3px 8px;font-size:0.74rem;' }, 'Revoke');
                    rvBtn.onclick = () => this.runAdminRedisAction('revoke', false, a.username);
                    acts.append(tBtn, rvBtn);
                    [a.username, a.redis_user, a.key_prefix, a.enabled ? 'ENABLED' : 'DISABLED', a.password_masked || 'SHA-256 Hash Stored', acts].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                rWrap.append(rt);
                isoBox.append(rWrap);
            } else {
                isoBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.83rem;color: var(--uniselv-text-muted);' }, 'No tenant Redis ACL credentials provisioned yet. Endusers create and manage their own prefix-locked Redis credentials inside App Services & Tools.'));
            }

            const rSup = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:8px 12px;margin-bottom:10px;' });
            rSup.append(mk('summary', { style: 'cursor:pointer;font-size:0.82rem;font-weight:600;color: var(--uniselv-text-muted);' }, 'Support Override: Manually Provision / Test Redis ACL for a Username'));
            const rSupBar = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;' });
            const rUser = mk('input', { id: 'plt-redis-user', class: 'uniselv-form-input', style: 'max-width:180px;', value: curUser, placeholder: 'username' });
            const rProv = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Provision/Rotate ACL');
            rProv.onclick = () => this.runAdminRedisAction('provision');
            const rTest = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Test Isolation');
            rTest.onclick = () => this.runAdminRedisAction('test');
            rSupBar.append(rUser, rProv, rTest);
            rSup.append(rSupBar);
            isoBox.append(rSup);

            if (ports.length) {
                const pWrap = mk('div', { class: 'uniselv-table-wrap' });
                const pt = mk('table', { class: 'uniselv-table' });
                const ph = pt.createTHead().insertRow();
                ['Account', 'Octane Port', 'Reverb WS Port', 'Horizon Port', 'Node Port', 'Python Port', 'Socket Dir'].forEach(c => ph.append(mk('th', {}, c)));
                const pb = pt.createTBody();
                ports.forEach(p => {
                    const pm = p.ports || {};
                    const tr = pb.insertRow();
                    [p.username, pm.octane_port, pm.reverb_port, pm.horizon_metrics_port, pm.node_port, pm.python_port, p.socket_dir].forEach(v => { tr.insertCell().textContent = String(v ?? '-'); });
                });
                pWrap.append(pt);
                isoBox.append(pWrap);
            }

            // 3B. Dynamic Server & Plugin Port Map (Conflict Prevention)
            const portInvMount = mk('div', { id: 'plt-port-inventory-box', style: 'margin-top:14px;' });
            this.renderPortInventoryBox(portInvMount, portInv);
            isoBox.append(portInvMount);
            host.append(isoBox);

            // 4. Node/Python Containment, Heavy Binary Guard & Platform Settings
            const guardBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            guardBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 10px 0;' }, `7. Node.js, Python & Heavy Program Limits (${runtimes.length} running)`));
            const sGrid = mk('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;align-items:end;margin-bottom:12px;' });
            sGrid.append(
                mkCheck('plt-rt-contain', 'Enforce slice containment (Node/Python/Laravel)', settings.platform_runtime_containment !== '0'),
                mkCheck('plt-hb-guard', 'Guard Chromium/FFmpeg/LibreOffice', settings.platform_heavy_binary_guard !== '0'),
                mkCheck('plt-log-global-en', 'Allow Enduser App Log Self-Trim', settings.platform_log_watchdog_enabled !== '0'),
                mkCheck('plt-log-auto', 'Auto-trim oversized logs (>threshold)', settings.platform_log_auto_truncate === '1'),
                mkInput('plt-rt-mode', 'Guard Mode', 'select', settings.platform_runtime_mode || 'enforce', { options: [['enforce', 'Enforce (Contain & Cap)'], ['monitor', 'Monitor Only']] }),
                mkInput('plt-max-node', 'Max Node/Pm2 Procs', 'number', settings.platform_max_node_workers || '2', { min: 1, max: 32 }),
                mkInput('plt-max-py', 'Max Python Workers', 'number', settings.platform_max_python_workers || '2', { min: 1, max: 32 }),
                mkInput('plt-hb-conc', 'Heavy Binary Concurrency', 'number', settings.platform_heavy_binary_max_concurrent || '2', { min: 1, max: 16 }),
                mkInput('plt-hb-sec', 'Heavy Binary Max Sec', 'number', settings.platform_heavy_binary_max_sec || '300', { min: 30, max: 3600 }),
                mkInput('plt-log-mb', 'Log Bloat Threshold (MiB)', 'number', settings.platform_log_threshold_mib || '250', { min: 20, max: 10240 }),
                mkInput('plt-lrv-cap', 'Global Max Laravel Workers', 'number', settings.platform_laravel_max_workers_cap || '4', { min: 1, max: 32 })
            );
            const saveSetBtn = mk('button', { class: 'uniselv-btn btn-primary', type: 'button' }, 'Save Platform Policies');
            saveSetBtn.onclick = () => this.savePlatformSettings();
            sGrid.append(mk('div', {}, null));
            sGrid.lastChild.append(saveSetBtn);
            guardBox.append(sGrid);

            if (runtimes.length) {
                const rtWrap = mk('div', { class: 'uniselv-table-wrap' });
                const rtbl = mk('table', { class: 'uniselv-table' });
                const rhr = rtbl.createTHead().insertRow();
                ['PID', 'Account', 'Type', 'Binary', 'RSS (MiB)', 'Age (s)', 'Slice Containment'].forEach(c => rhr.append(mk('th', {}, c)));
                const rtb = rtbl.createTBody();
                runtimes.slice(0, 40).forEach(p => {
                    const tr = rtb.insertRow();
                    [
                        p.pid,
                        p.username,
                        p.kind,
                        p.comm,
                        p.rss_mib,
                        p.age_sec,
                        mk('span', { class: `uniselv-badge ${p.contained ? 'badge-normal' : 'badge-warning'}` }, p.contained ? `CONTAINED (${p.expected_slice})` : `ESCAPED -> ${p.expected_slice}`)
                    ].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                rtWrap.append(rtbl);
                guardBox.append(rtWrap);
            }
            host.append(guardBox);

            // 5. App Log Watchdog & Inode Monitor + 6. Server-to-Server Migration
            const logBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            logBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 8px 0;' }, '8. Large Log Files'));
            if ((logsData.inodes || []).length) {
                const inoWrap = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;' });
                logsData.inodes.forEach(inRow => {
                    inoWrap.append(mk('span', { class: 'uniselv-badge badge-outline' }, `${inRow.mount}: Inodes ${inRow.used}/${inRow.total} (${inRow.use_pct})`));
                });
                logBox.append(inoWrap);
            }
            const findings = logsData.findings || [];
            if (findings.length) {
                const lWrap = mk('div', { class: 'uniselv-table-wrap' });
                const lt = mk('table', { class: 'uniselv-table' });
                const lh = lt.createTHead().insertRow();
                ['Account', 'Log Path', 'Size (MiB)', 'Status', 'Action'].forEach(c => lh.append(mk('th', {}, c)));
                const lb = lt.createTBody();
                findings.slice(0, 30).forEach(f => {
                    const tr = lb.insertRow();
                    const trimBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Trim (Keep Last 1000 Lines)');
                    trimBtn.onclick = () => this.truncateAppLog(f.username, f.log_path, false);
                    [
                        f.username,
                        f.log_path,
                        `${f.size_mib} MiB`,
                        mk('span', { class: `uniselv-badge ${f.over_threshold ? 'badge-critical' : 'badge-normal'}` }, f.over_threshold ? 'OVERSIZED' : 'OK'),
                        trimBtn
                    ].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                lWrap.append(lt);
                logBox.append(lWrap);
            } else {
                logBox.append(mk('p', { style: 'margin:0;font-size:0.84rem;color: var(--uniselv-text-muted);' }, 'No large app log files found in tenant homes.'));
            }
            host.append(logBox);

            // 6. Server-to-Server Policy Migration Export / Import
            const migBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;' });
            migBox.append(
                mk('h6', { style: 'font-weight:700;margin:0 0 6px 0;' }, '9. Copy Settings to Another Server'),
                mk('p', { style: 'font-size:0.83rem;color: var(--uniselv-text-muted);margin:0 0 8px 0;' }, 'Export plans, OpenSwoole & platform policies, package mappings, RBAC permissions, and managed Laravel service templates to JSON or preview/apply an imported bundle on a new server.')
            );
            const migTa = mk('textarea', { id: 'plt-import-json', class: 'uniselv-form-input', rows: '5', style: 'width:100%;font-family:monospace;font-size:0.78rem;margin-bottom:8px;', placeholder: 'Paste exported uniselv-policy-bundle JSON here...' }, this._pltImportText || '');
            migTa.oninput = () => { this._pltImportText = migTa.value; };
            const migBtns = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;' });
            const dryBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Dry-Run Preview Import');
            dryBtn.onclick = () => this.importPlatformPolicy(true);
            const appBtn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Apply Policy Bundle');
            appBtn.onclick = () => this.importPlatformPolicy(false);
            migBtns.append(dryBtn, appBtn);
            const migOut = mk('div', { id: 'plt-import-output', style: 'font-size:0.84rem;' });
            if (this._pltImportPreview) migOut.textContent = this._pltImportPreview;
            migBox.append(migTa, migBtns, migOut);
            host.append(migBox);
        }, { timeoutMs: 25000 });
    },

    _renderPlatformStepBox: function(container, res, title) {
        if (!container || !res) return;
        const mk = this._mkEl.bind(this);
        container.replaceChildren();
        const ok = res.all_passed !== undefined ? res.all_passed : Boolean(res.success);
        const box = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
        box.append(mk('div', { style: 'font-weight:700;font-size:0.86rem;margin-bottom:6px;' }, `${title} — ${ok ? 'PASSED' : 'ATTENTION REQUIRED'}`));
        if (Array.isArray(res.steps)) {
            res.steps.forEach(s => {
                const row = mk('div', { style: 'font-size:0.81rem;margin-bottom:4px;display:flex;gap:8px;align-items:center;' });
                row.append(
                    mk('span', { class: `uniselv-badge ${s.passed ? 'badge-normal' : 'badge-critical'}` }, s.passed ? 'PASS' : 'FAIL'),
                    mk('span', {}, `${s.label || s.name}: ${s.detail || ''}`)
                );
                box.append(row);
            });
        } else if (Array.isArray(res.lines)) {
            const pre = mk('pre', { style: 'background:#0f172a;color:#e2e8f0;padding:8px;border-radius:6px;max-height:220px;overflow:auto;font-size:0.76rem;margin:0;' }, res.lines.join('\n') || '(empty log)');
            box.append(pre);
        } else {
            box.append(mk('div', { style: 'font-size:0.82rem;' }, res.message || res.error || JSON.stringify(res)));
        }
        container.append(box);
    },

    _startDepPolling: function() {
        const jobEl = document.getElementById('uniselv-platform-job');
        if (this._pltPolling) clearInterval(this._pltPolling);
        this._pltPollInFlight = false;
        this._pltPolling = setInterval(() => {
            if (this._pltPollInFlight) return;
            this._pltPollInFlight = true;
            this.callApi('platform_dep_status', {}, (e2, r2) => {
                this._pltPollInFlight = false;
                const d2 = r2?.data || r2;
                const j = d2?.job;
                if (!j) return;
                if (jobEl) jobEl.textContent = `Dependency job (${j.target || 'all'}): ${j.state}${j.error ? ' — ' + j.error : ''}`;
                if (j.state === 'completed' || j.state === 'failed') {
                    clearInterval(this._pltPolling);
                    this._pltPolling = null;
                    if (j.state === 'completed') UniselvNotify.success(`Dependency install (${j.target}) completed.`);
                    else UniselvNotify.error(`Dependency install failed: ${j.error || 'see logs'}`);
                    this.loadPlatformAdmin();
                }
            }, { timeoutMs: 12000 });
        }, 3000);
    },

    installPlatformDeps: function(target) {
        const jobEl = document.getElementById('uniselv-platform-job');
        if (jobEl) jobEl.textContent = `Starting background dependency installation (${target})...`;
        this.callApi('platform_install_deps', { target }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Could not start dependency installer');
                return;
            }
            UniselvNotify.success(d.message || `Started ${target} installer`);
            this._startDepPolling();
        }, { timeoutMs: 30000 });
    },

    savePlatformSettings: function() {
        const allowedTypes = [
            document.getElementById('plt-lrv-allow-queue')?.checked ? 'queue' : '',
            document.getElementById('plt-lrv-allow-horizon')?.checked ? 'horizon' : '',
            document.getElementById('plt-lrv-allow-reverb')?.checked ? 'reverb' : '',
            document.getElementById('plt-lrv-allow-scheduler')?.checked ? 'scheduler' : '',
        ].filter(Boolean).join(',');
        const payload = {
            platform_laravel_services_enabled: document.getElementById('plt-lrv-global-en')?.checked ? '1' : '0',
            platform_laravel_allowed_types: allowedTypes,
            platform_supervisor_enabled: document.getElementById('plt-sup-global-en')?.checked ? '1' : '0',
            platform_redis_acl_enabled: document.getElementById('plt-redis-global-en')?.checked ? '1' : '0',
            platform_log_watchdog_enabled: document.getElementById('plt-log-global-en')?.checked ? '1' : '0',
            platform_runtime_containment: document.getElementById('plt-rt-contain')?.checked ? '1' : '0',
            platform_heavy_binary_guard: document.getElementById('plt-hb-guard')?.checked ? '1' : '0',
            platform_log_auto_truncate: document.getElementById('plt-log-auto')?.checked ? '1' : '0',
            platform_runtime_mode: document.getElementById('plt-rt-mode')?.value || 'enforce',
            platform_max_node_workers: document.getElementById('plt-max-node')?.value || '2',
            platform_max_python_workers: document.getElementById('plt-max-py')?.value || '2',
            platform_heavy_binary_max_concurrent: document.getElementById('plt-hb-conc')?.value || '2',
            platform_heavy_binary_max_sec: document.getElementById('plt-hb-sec')?.value || '300',
            platform_log_threshold_mib: document.getElementById('plt-log-mb')?.value || '250',
            platform_laravel_max_workers_cap: document.getElementById('plt-lrv-cap')?.value || '4',
        };
        this.callApi('platform_save_settings', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed saving platform policies');
            else {
                UniselvNotify.success('Platform governance policies saved.');
                this.loadPlatformAdmin();
            }
        });
    },

    toggleGlobalCapability: function(capKey, enableFlag, currentAllowed, settings) {
        const nextAllowed = new Set(currentAllowed || []);
        if (enableFlag) nextAllowed.add(capKey);
        else nextAllowed.delete(capKey);
        const payload = {
            platform_laravel_services_enabled: nextAllowed.size > 0 ? '1' : (settings?.platform_laravel_services_enabled || '1'),
            platform_laravel_allowed_types: Array.from(nextAllowed).join(','),
        };
        this.callApi('platform_save_settings', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || `Failed updating ${capKey}`);
            else {
                UniselvNotify.success(`${capKey.toUpperCase()} ${enableFlag ? 'activated' : 'deactivated'} globally.`);
                this.loadPlatformAdmin();
            }
        });
    },

    runSupervisorAction: function(operation) {
        if (operation === 'install') {
            this.callApi('platform_supervisor_action', { operation: 'install' }, (err, res) => {
                const d = res?.data || res;
                if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed installing Supervisor');
                else {
                    UniselvNotify.success('Supervisor installation started...');
                    this._startDepPolling();
                }
            }, { timeoutMs: 30000 });
            return;
        }
        this.callApi('platform_supervisor_action', { operation }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || `Supervisor ${operation} failed`);
                return;
            }
            if (operation === 'test') {
                this._pltSupResult = d;
            } else {
                UniselvNotify.success(`Supervisor ${operation} completed (${d.supervisor?.active_state || 'ok'}).`);
            }
            this.loadPlatformAdmin();
        }, { timeoutMs: 30000 });
    },

    saveUserPlatformPermissions: function(username, explicitMap) {
        if (!username) {
            UniselvNotify.warning('Select an account first.');
            return;
        }
        const perms = explicitMap || {
            platform_laravel_queue: document.getElementById('plt-up-queue')?.checked ? 1 : 0,
            platform_laravel_horizon: document.getElementById('plt-up-horizon')?.checked ? 1 : 0,
            platform_laravel_reverb: document.getElementById('plt-up-reverb')?.checked ? 1 : 0,
            platform_laravel_scheduler: document.getElementById('plt-up-scheduler')?.checked ? 1 : 0,
            platform_supervisor: document.getElementById('plt-up-supervisor')?.checked ? 1 : 0,
            platform_chrome: document.getElementById('plt-up-chrome')?.checked ? 1 : 0,
        };
        const payload = Object.assign({ username }, perms);
        this.callApi('save_user_platform_permissions', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed updating user permissions');
            else {
                UniselvNotify.success(`Permissions updated for ${username}.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 30000 });
    },

    installLaravelService: function(isAdminContext) {
        const prefix = isAdminContext ? 'plt-lrv' : 'eu-lrv';
        const payload = {
            username: isAdminContext ? (document.getElementById('plt-acct-select')?.value || this._pltSelectedUser || '') : '',
            service_type: document.getElementById(`${prefix}-type`)?.value || 'queue',
            app_path: document.getElementById(`${prefix}-app-path`)?.value || '',
            php_branch: document.getElementById(`${prefix}-php`)?.value || 'php84',
            workers: document.getElementById(`${prefix}-workers`)?.value || '1',
            queues: document.getElementById(`${prefix}-queues`)?.value || 'default',
            enabled: '1',
        };
        this.callApi('save_laravel_service', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Failed installing Laravel service');
                return;
            }
            UniselvNotify.success(`Installed & enabled ${d.unit_name} (${d.active_state}) in ${d.slice || 'account slice'}.`);
            if (isAdminContext) this.loadPlatformAdmin();
            else this.loadEnduserServices();
        }, { timeoutMs: 40000 });
    },

    controlLaravelService: function(serviceId, operation, isEnduser, username) {
        this.callApi('control_laravel_service', { service_id: serviceId, operation, ...(username ? { username } : {}) }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || `Laravel service ${operation} failed`);
                return;
            }
            if (operation === 'test' || operation === 'logs') {
                if (isEnduser) {
                    this._euLaravelResult = d;
                    this.loadEnduserServices();
                } else {
                    this._pltLaravelResult = d;
                    this.loadPlatformAdmin();
                }
                return;
            }
            UniselvNotify.success(`Service ${d.unit_name}: ${operation} complete (${d.uninstalled ? 'removed' : d.active_state}).`);
            if (isEnduser) this.loadEnduserServices();
            else this.loadPlatformAdmin();
        }, { timeoutMs: 40000 });
    },

    runPlatformLaravelSelfTest: function(fallbackUser = '') {
        const username = document.getElementById('plt-acct-select')?.value || this._pltSelectedUser || fallbackUser || '';
        const php_branch = document.getElementById('plt-lrv-php')?.value || 'php84';
        if (!username) return UniselvNotify.warning('Select a target account first.');
        const out = document.getElementById('plt-lrv-output');
        if (out) out.textContent = `Running live ephemeral Laravel worker & slice self-test for ${username}...`;
        this.callApi('platform_selftest_laravel', { username, php_branch }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Laravel self-test failed');
                return;
            }
            this._pltLaravelResult = d;
            if (d.all_passed) UniselvNotify.success(`Laravel service self-test PASSED for ${username}.`);
            else UniselvNotify.error(`Laravel service self-test failed for ${username}.`);
            this.loadPlatformAdmin();
        }, { timeoutMs: 45000 });
    },

    runAdminRedisAction: function(operation, lockDefault, explicitUser) {
        const username = explicitUser || document.getElementById('plt-redis-user')?.value?.trim() || this._pltSelectedUser || '';
        const payload = { operation, username };
        if (operation === 'lock_default') payload.lock_default = lockDefault ? '1' : '0';
        this.callApi('platform_redis_action', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || `Redis ${operation} failed`);
                return;
            }
            if (operation === 'test') {
                this._pltRedisTestResult = d;
            } else {
                UniselvNotify.success(d.message || `Redis ${operation} succeeded${d.redis_user ? ' for ' + d.redis_user : ''}.`);
            }
            this.loadPlatformAdmin();
        }, { timeoutMs: 30000 });
    },

    enforcePlatformRuntimes: function() {
        this.callApi('platform_enforce_runtimes', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Enforcement sweep failed');
            else {
                UniselvNotify.success(`Contained ${d.contained || 0} runtimes, stopped ${d.terminated || 0} offending binaries.`);
                this.loadPlatformAdmin();
            }
        });
    },

    scanPlatformLogs: function() {
        this.callApi('platform_scan_logs', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Log scan failed');
            else {
                this._pltLogResult = d;
                UniselvNotify.success(`Scanned ${(d.findings || []).length} log files.`);
                this.loadPlatformAdmin();
            }
        });
    },

    syncLaravelWorkersAdmin: function() {
        const username = document.getElementById('plt-acct-select')?.value || this._pltSelectedUser || '';
        const btn = document.getElementById('plt-sync-btn');
        if (btn) btn.disabled = true;
        UniselvNotify.info(username ? `Scanning and reconciling workers for ${username}...` : 'Auto-detecting and reconciling workers across all accounts...');
        this.callApi('sync_laravel_workers', { ...(username ? { username } : {}), auto_prune: true }, (err, res) => {
            if (btn) btn.disabled = false;
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Worker auto-detection failed');
                return;
            }
            const synced = d.synced_count ?? (d.synced || []).length;
            const pruned = d.pruned_count ?? (d.pruned || []).length;
            UniselvNotify.success(`Sync complete: ${synced} active worker(s) synced, ${pruned} orphaned config(s) cleaned up.`);
            this.loadPlatformAdmin();
        }, { timeoutMs: 45000 });
    },

    truncateAppLog: function(username, logPath, isEnduser) {
        this.callApi('truncate_app_log', { username, log_path: logPath, keep_lines: 1000 }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Log trim failed');
            else {
                UniselvNotify.success(`Trimmed ${d.log_path}: freed ${d.freed_bytes || 0} bytes (kept last 1000 lines).`);
                if (isEnduser) this.loadEnduserServices();
                else this.scanPlatformLogs();
            }
        });
    },

    exportPlatformPolicy: function() {
        this.callApi('platform_export_policy', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.bundle) return UniselvNotify.error(err || d?.error || 'Export failed');
            const jsonText = JSON.stringify(d.bundle, null, 2);
            this._pltImportText = jsonText;
            const blob = new Blob([jsonText], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `uniselv-policy-bundle-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            UniselvNotify.success('Policy migration bundle exported (secrets stripped).');
            this.loadPlatformAdmin();
        });
    },

    importPlatformPolicy: function(dryRun) {
        const raw = document.getElementById('plt-import-json')?.value || '';
        if (!raw.trim()) return UniselvNotify.warning('Paste an exported policy bundle JSON first.');
        this.callApi('platform_import_policy', { bundle: raw, dry_run: dryRun ? '1' : '0' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) return UniselvNotify.error(err || d?.error || 'Import failed');
            this._pltImportPreview = `${dryRun ? '[DRY-RUN PREVIEW]' : '[APPLIED]'} Summary: ${JSON.stringify(d.summary || {})}${d.reinstalled_services !== undefined ? ' · Reinstalled services: ' + d.reinstalled_services : ''}`;
            UniselvNotify.success(dryRun ? 'Dry-run preview ready.' : 'Policy migration bundle applied cleanly.');
            this.loadPlatformAdmin();
        }, { timeoutMs: 30000 });
    },

    _formatLaravelAppLabel: function(app, baseLabel) {
        const flags = [
            app && app.has_horizon ? 'Horizon' : '',
            app && app.has_reverb ? 'Reverb' : '',
            app && app.has_vendor === false ? 'no-vendor' : '',
            app && app.env && app.env.has_env === false ? 'no-.env' : '',
        ].filter(Boolean);
        return flags.length ? `${baseLabel} [${flags.join(', ')}]` : baseLabel;
    },

    _renderLaravelEnvWarning: function(warnEl, app) {
        if (!warnEl) return;
        if (app && app.env && app.env.has_env === false) {
            const phpHint = app.php_constraint ? ` (requires PHP ${app.php_constraint})` : '';
            warnEl.style.display = 'block';
            warnEl.textContent = `Heads up: No ".env" file found yet in ${app.app_path}${phpHint}. Run your web installer or create .env before expecting workers to process database/Redis jobs.`;
        } else {
            warnEl.style.display = 'none';
            warnEl.textContent = '';
        }
    },

    _applyLaravelAppDefaults: function(prefix, app, phpBranches) {
        if (!app) return;
        const inp = document.getElementById(`${prefix}-app-path`);
        if (inp) inp.value = app.app_path;
        const phpSel = document.getElementById(`${prefix}-php`);
        if (phpSel) {
            const fallbackPhp = (phpBranches || [])[(phpBranches || []).length - 1] || 'php84';
            const targetPhp = app.recommended_php || fallbackPhp;
            if (Array.from(phpSel.options).some(o => o.value === targetPhp)) {
                phpSel.value = targetPhp;
            }
        }
        const qInp = document.getElementById(`${prefix}-queues`);
        if (qInp && app.recommended_queues) {
            qInp.value = app.recommended_queues;
        }
        this._renderLaravelEnvWarning(document.getElementById(`${prefix}-env-warn`), app);
    },

});
