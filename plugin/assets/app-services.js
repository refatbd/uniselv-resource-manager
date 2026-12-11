/* UNISELV Resource Manager: Customer App Services & Tools. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== ENDUSER APP SERVICES & TOOLS ====================

    loadEnduserStackSuite: function(force = false) {
        const dashMount = document.getElementById('uniselv-enduser-dashboard-suite');
        if (!dashMount) return;
        if (this._platformServicesData && !force) {
            this.renderModernStackSuite(dashMount, this._platformServicesData);
            return;
        }
        dashMount.innerHTML = '<div style="background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:12px;padding:16px;text-align:center;color: var(--uniselv-text-muted);font-size:0.85rem;"><span class="uniselv-card-pulse" style="display:inline-block;margin-right:8px;">●</span> Loading apps & services...</div>';
        this.callApi('platform_services', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                dashMount.innerHTML = `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:14px;color:#92400e;font-size:0.83rem;">Stack suite temporarily unavailable: ${err || d?.error || 'Check daemon'}</div>`;
                return;
            }
            this._platformServicesData = d;
            this.renderModernStackSuite(dashMount, d);
        });
    },

    renderModernStackSuite: function(host, d) {
        if (!host || !d) return;
        const mk = this._mkEl.bind(this);
        host.replaceChildren();

        const impl = d.implementation_data || {};
        const lrv = d.laravel || {};
        const budget = lrv.budget || {};
        const redisData = d.redis || {};
        const ports = (d.port_allocation || lrv.port_allocation || {}).ports || {};
        const supervisorData = d.supervisor || {};
        const oswData = d.openswoole || {};
        const chromeData = d.chrome || {};
        const warpData = d.warp || {};
        const disc = lrv.discovered_apps || [];
        const activeSvcs = lrv.services || [];

        // Main Wrapper Box
        const container = mk('div', { class: 'uniselv-suite-container' });

        // Header Row
        const topRow = mk('div', { class: 'uniselv-suite-top' });
        const titleWrap = mk('div');
        const mainTitle = mk('h5', { class: 'uniselv-suite-title' },
            mk('span', { style: 'color:var(--uniselv-primary);font-size:1.25rem;' }, '⚡'),
            'Apps & Services'
        );
        const subTitle = mk('p', { class: 'uniselv-suite-subtitle' },
            'Live service status, interactive instant diagnostic tests, and copy-ready project implementation inputs for Laravel & web projects.'
        );
        titleWrap.append(mainTitle, subTitle);

        const actionsWrap = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' });
        const testAllBtn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, '⚡ Test All 9 Services');
        testAllBtn.onclick = () => this.testAllStackServices(testAllBtn);

        const copyAllEnvBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '📋 Copy Complete .env');
        copyAllEnvBtn.onclick = () => this.copyUnifiedEnv(impl, copyAllEnvBtn);

        const refreshBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '🔄 Refresh');
        refreshBtn.onclick = () => {
            this._platformServicesData = null;
            this.loadEnduserStackSuite(true);
            if (document.getElementById('uniselv-enduser-services-body')) this.loadEnduserServices();
        };

        actionsWrap.append(testAllBtn, copyAllEnvBtn, refreshBtn);
        topRow.append(titleWrap, actionsWrap);
        container.append(topRow);

        // Grid of 9 Services
        const grid = mk('div', { class: 'uniselv-suite-grid' });

        const servicesList = [
            {
                key: 'redis',
                title: 'Redis Cache',
                category: 'In-Memory Cache & Queues',
                accent: '#ef4444',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>',
                iconBg: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                status: redisData.redis_running === false ? 'OFFLINE (Service Stopped)' : ((redisData.accounts || []).length ? 'ACTIVE (your private login is ready)' : 'READY (127.0.0.1:6379)'),
                statusType: redisData.redis_running === false ? 'warning' : ((redisData.accounts || []).length ? 'active' : 'ready'),
                metrics: [
                    ['Host', '127.0.0.1'],
                    ['Port', '6379'],
                    ['Prefix', impl.redis?.env?.REDIS_PREFIX || `${d.username}:`]
                ],
                desc: 'Dedicated prefix-isolated Redis cache, session storage, and queue backend for Laravel & WordPress.'
            },
            {
                key: 'supervisor',
                title: 'Supervisor Process Manager',
                category: 'Keeps your background programs running',
                accent: '#8b5cf6',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/></svg>',
                iconBg: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
                status: supervisorData.runtime_active ? 'ACTIVE & SUPERVISED' : 'READY (nothing running)',
                statusType: supervisorData.runtime_active ? 'active' : 'ready',
                metrics: [
                    ['Config folder', '~/.uniselv-supervisor/conf.d']
                ],
                desc: 'Non-root user-scoped Supervisor drop-ins ensuring background workers auto-restart upon reboot or crash.'
            },
            {
                key: 'queue',
                title: 'Laravel Queue Workers',
                category: 'Runs queued jobs in the background',
                accent: '#3b82f6',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>',
                iconBg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                status: activeSvcs.some(s => s.runtime_active) ? `ACTIVE (${activeSvcs.filter(s => s.runtime_active).length} Workers)` : (budget.queue_allowed ? `PERMITTED (Max ${budget.max_queue_workers || 1})` : 'DISABLED'),
                statusType: activeSvcs.some(s => s.runtime_active) ? 'active' : (budget.queue_allowed ? 'ready' : 'warning'),
                metrics: [
                    ['Max Workers', String(budget.max_queue_workers || 1)],
                    ['RAM Cap', `${budget.max_worker_memory_mb || 256} MiB`]
                ],
                desc: 'Offloads slow operations (emails, notifications, processing) to background workers for sub-50ms web latency.'
            },
            {
                key: 'horizon',
                title: 'Laravel Horizon Dashboard',
                category: 'Queue dashboard',
                accent: '#6366f1',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>',
                iconBg: 'linear-gradient(135deg, #6366f1, #4338ca)',
                status: (budget.mem_max_mib >= 512) ? `READY (Port ${ports.horizon_metrics_port || 22243})` : 'REQUIRES >= 512M RAM',
                statusType: (budget.mem_max_mib >= 512) ? 'ready' : 'warning',
                metrics: [
                    ['Metrics Port', String(ports.horizon_metrics_port || 22243)],
                    ['Prefix', impl.horizon?.env?.HORIZON_PREFIX || `${d.username}:horizon:`]
                ],
                desc: 'Real-time Redis queue dashboard, job throughput analytics, runtime graphs, and automatic balancing.'
            },
            {
                key: 'reverb',
                title: 'Laravel Reverb / WebSocket',
                category: 'Live updates (WebSockets)',
                accent: '#f59e0b',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0"/></svg>',
                iconBg: 'linear-gradient(135deg, #f59e0b, #b45309)',
                status: (budget.reverb_allowed) ? `READY (Port ${ports.reverb_port || 22241})` : 'DISABLED BY ADMIN',
                statusType: (budget.reverb_allowed) ? 'ready' : 'warning',
                metrics: [
                    ['Private Port', String(ports.reverb_port || 22241)],
                    ['Client URL', `wss://${impl.domain || 'domain'}/app`]
                ],
                desc: 'First-party high-performance WebSocket server for instant chat, live updates, and push notifications.'
            },
            {
                key: 'scheduler',
                title: 'Laravel Scheduler (Cron)',
                category: 'Runs your scheduled tasks',
                accent: '#06b6d4',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
                iconBg: 'linear-gradient(135deg, #06b6d4, #0891b2)',
                status: 'READY (every minute)',
                statusType: 'ready',
                metrics: [
                    ['Interval', '* * * * * (1m)'],
                    ['Binary', impl.latest_php ? `PHP ${impl.latest_php.replace('php','')}` : 'PHP CLI']
                ],
                desc: 'Automates recurring tasks, daily cleanups, database maintenance, and email digests using a single Webuzo cron.'
            },
            {
                key: 'chrome',
                title: 'Chrome Browser Engine',
                category: 'PDFs and screenshots from your code',
                accent: '#14b8a6',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/></svg>',
                iconBg: 'linear-gradient(135deg, #14b8a6, #0d9488)',
                status: chromeData.effective_allowed ? 'ACTIVE & PERMITTED' : (!chromeData.globally_enabled ? 'OFF ON THIS SERVER' : (chromeData.account_permitted && chromeData.user_enabled === false ? 'SWITCHED OFF BY YOU' : 'DISABLED')),
                statusType: chromeData.effective_allowed ? 'active' : 'warning',
                metrics: [
                    ['Binary', 'Google Chrome Stable'],
                    ['Sandbox', '--no-sandbox']
                ],
                desc: 'Server-side headless Chrome engine for generating pixel-perfect invoices, PDF generation, and Browsershot.'
            },
            {
                key: 'openswoole',
                title: 'OpenSwoole & Laravel Octane',
                category: 'Fast PHP app server',
                accent: '#10b981',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>',
                iconBg: 'linear-gradient(135deg, #10b981, #059669)',
                status: (oswData.policy?.allowed !== false) ? `ACTIVE (Port ${ports.octane_port || 22242})` : 'DISABLED',
                statusType: (oswData.policy?.allowed !== false) ? 'active' : 'warning',
                metrics: [
                    ['Octane Port', String(ports.octane_port || 22242)],
                    ['PHP Runtimes', '7.4, 8.1, 8.2, 8.4']
                ],
                desc: 'Maintains Laravel in memory for instant request execution, up to 10,000 req/sec and 10x faster response time.'
            },
            {
                key: 'warp',
                title: 'Cloudflare WARP Proxy',
                category: 'Private outgoing connection',
                accent: '#f97316',
                iconSvg: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"/></svg>',
                iconBg: 'linear-gradient(135deg, #f97316, #c2410c)',
                status: !warpData.installed ? 'NOT INSTALLED' : (warpData.effective_allowed ? 'ACTIVE & PERMITTED' : (!warpData.globally_enabled ? 'OFF ON THIS SERVER' : (warpData.account_permitted && warpData.user_enabled === false ? 'SWITCHED OFF BY YOU' : 'DISABLED BY ADMIN'))),
                statusType: (warpData.installed && warpData.effective_allowed) ? 'active' : 'warning',
                metrics: [
                    ['SOCKS5', `127.0.0.1:${warpData.proxy_port || 40000}`],
                    ['Isolation', 'Only your account']
                ],
                desc: 'UID-isolated Cloudflare WARP SOCKS5 proxy for API calls, scraping, and Puppeteer without needing a VPS.'
            }
        ];

        servicesList.forEach(srv => {
            const card = mk('div', { class: 'uniselv-service-card', id: `uniselv-card-srv-${srv.key}` });
            card.style.setProperty('--card-accent', srv.accent);

            const cTop = mk('div', { class: 'uniselv-card-top-row' });
            const meta = mk('div', { class: 'uniselv-service-meta' });
            const iconBox = mk('div', { class: 'uniselv-service-icon', style: `background: ${srv.iconBg};` });
            iconBox.innerHTML = srv.iconSvg;

            const tCol = mk('div');
            tCol.append(
                mk('div', { class: 'uniselv-service-category' }, srv.category),
                mk('div', { class: 'uniselv-service-title' }, srv.title)
            );
            meta.append(iconBox, tCol);

            const badge = mk('span', { class: `uniselv-status-pill status-pill-${srv.statusType}`, id: `uniselv-pill-${srv.key}` },
                mk('span', { class: 'uniselv-status-dot' }),
                srv.status
            );
            cTop.append(meta, badge);
            card.append(cTop);

            const cBody = mk('div', { class: 'uniselv-service-body' });
            const tagsRow = mk('div', { class: 'uniselv-metric-tag-row' });
            srv.metrics.forEach(([lbl, val]) => {
                tagsRow.append(mk('span', { class: 'uniselv-metric-tag' }, `${lbl}: `, mk('strong', {}, val)));
            });
            cBody.append(tagsRow, mk('p', { class: 'uniselv-service-desc' }, srv.desc));

            const resultBox = mk('div', { class: 'uniselv-service-test-result', id: `uniselv-test-res-${srv.key}`, style: 'display:none;' });
            cBody.append(resultBox);
            card.append(cBody);

            const cActs = mk('div', { class: 'uniselv-service-actions' });
            const testBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: `uniselv-btn-test-${srv.key}`, style: 'padding:4px 10px;font-size:0.77rem;font-weight:600;' }, '⚡ Test');
            testBtn.onclick = () => this.testStackService(srv.key, testBtn, resultBox);

            const configBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'padding:4px 10px;font-size:0.77rem;' }, '⚙️ Config & Fields');
            configBtn.onclick = () => this.showServiceConfigModal(srv.key, impl[srv.key] || {}, impl);

            const guideBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'padding:4px 10px;font-size:0.77rem;border-color:transparent;color: var(--uniselv-text-muted);' }, '📖 Guide');
            guideBtn.onclick = () => this.openHelpTopic(`guide-${srv.key}`);

            cActs.append(testBtn, configBtn, guideBtn);
            card.append(cActs);

            grid.append(card);
        });

        container.append(grid);
        host.append(container);
    },

    testStackService: function(serviceKey, btnEl, resEl) {
        if (!resEl) resEl = document.getElementById(`uniselv-test-res-${serviceKey}`);
        if (!btnEl) btnEl = document.getElementById(`uniselv-btn-test-${serviceKey}`);
        const origText = btnEl ? btnEl.textContent : '⚡ Test';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = '⏳ Testing...';
        }
        if (resEl) {
            resEl.style.display = 'block';
            resEl.innerHTML = '<span class="uniselv-card-pulse" style="display:inline-block;margin-right:6px;">●</span> Executing live server containment & health probe...';
        }
        this.callApi('service_test', { service: serviceKey }, (err, res) => {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = origText;
            }
            const d = res?.data || res;
            if (err || !d?.success) {
                const errMsg = err || d?.error || 'Diagnostic test failed';
                UniselvNotify.error(`${serviceKey.toUpperCase()}: ${errMsg}`);
                if (resEl) {
                    resEl.innerHTML = `<div style="color:#dc2626;font-weight:600;">✕ Test Failed: ${errMsg}</div>`;
                }
                return;
            }
            const result = d.result || d;
            const steps = result.steps || [];
            const allPassed = result.success !== false && (steps.length ? steps.every(s => s.passed) : true);
            const lat = result.latency_ms !== undefined ? ` · Latency: ${result.latency_ms}ms` : '';

            const pill = document.getElementById(`uniselv-pill-${serviceKey}`);
            if (pill) {
                pill.className = `uniselv-status-pill ${allPassed ? 'status-pill-active' : 'status-pill-warning'}`;
                pill.replaceChildren(
                    this._mkEl('span', { class: 'uniselv-status-dot' }),
                    document.createTextNode(allPassed ? 'VERIFIED ACTIVE ✓' : 'TEST ATTENTION ⚠️')
                );
            }

            if (resEl) {
                resEl.style.display = 'block';
                const wrap = this._mkEl('div');
                wrap.append(
                    this._mkEl('div', { style: `font-weight:700;color:${allPassed ? '#16a34a' : '#b45309'};display:flex;justify-content:space-between;` },
                        allPassed ? '✓ All Diagnostic Probes Passed' : '⚠️ Warning in Diagnostic Checks',
                        this._mkEl('span', { style: 'font-weight:normal;color: var(--uniselv-text-muted);font-size:0.75rem;' }, lat)
                    )
                );
                if (steps.length) {
                    const ul = this._mkEl('ul', { class: 'uniselv-step-list' });
                    steps.forEach(s => {
                        const li = this._mkEl('li', { class: 'uniselv-step-item' });
                        const ico = this._mkEl('span', { class: s.passed ? 'uniselv-step-icon-ok' : 'uniselv-step-icon-fail' }, s.passed ? '✓' : '✕');
                        const txt = this._mkEl('span', {}, `${s.label}: `, this._mkEl('span', { style: 'color: var(--uniselv-text-muted);' }, s.detail || (s.passed ? 'OK' : 'Failed')));
                        li.append(ico, txt);
                        ul.append(li);
                    });
                    wrap.append(ul);
                }
                resEl.replaceChildren(wrap);
            }
            if (allPassed) {
                UniselvNotify.success(`${result.title || serviceKey.toUpperCase()} passed all diagnostic checks!`);
            } else {
                UniselvNotify.warning(`${result.title || serviceKey.toUpperCase()} completed with attention notices.`);
            }
        }, { timeoutMs: 35000 });
    },

    testAllStackServices: function(btnEl) {
        const origText = btnEl ? btnEl.textContent : '⚡ Test All 9 Services';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = '⏳ Testing All 9 Services...';
        }
        UniselvNotify.info('Running full diagnostic test suite across all 9 modern services...');
        this.callApi('service_test', { service: 'all' }, (err, res) => {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = origText;
            }
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(`Test suite failed: ${err || d?.error || 'Unknown error'}`);
                return;
            }
            const results = d.results || {};
            let passedCount = 0;
            let totalCount = 0;
            for (const [srvKey, r] of Object.entries(results)) {
                totalCount++;
                const skipped = Boolean(r.skipped);
                const ok = r.success !== false;
                if (ok) passedCount++;
                const resEl = document.getElementById(`uniselv-test-res-${srvKey}`);
                const pill = document.getElementById(`uniselv-pill-${srvKey}`);
                if (pill) {
                    pill.className = `uniselv-status-pill ${skipped ? 'status-pill-ready' : (ok ? 'status-pill-active' : 'status-pill-warning')}`;
                    pill.replaceChildren(
                        this._mkEl('span', { class: 'uniselv-status-dot' }),
                        document.createTextNode(skipped ? 'SKIPPED (OPTIONAL)' : (ok ? 'VERIFIED ACTIVE ✓' : 'TEST ATTENTION ⚠️'))
                    );
                }
                if (resEl) {
                    resEl.style.display = 'block';
                    const wrap = this._mkEl('div');
                    const lat = r.latency_ms !== undefined ? ` (${r.latency_ms}ms)` : '';
                    wrap.append(
                        this._mkEl('div', { style: `font-weight:700;color:${skipped ? '#64748b' : (ok ? '#16a34a' : '#b45309')};` },
                            skipped ? '⏭ Skipped (Not permitted or not installed)' : (ok ? `✓ Verified Active${lat}` : '⚠️ Attention Needed')
                        )
                    );
                    const steps = r.steps || [];
                    if (steps.length) {
                        const ul = this._mkEl('ul', { class: 'uniselv-step-list' });
                        steps.forEach(s => {
                            const li = this._mkEl('li', { class: 'uniselv-step-item' });
                            li.append(
                                this._mkEl('span', { class: s.passed ? 'uniselv-step-icon-ok' : 'uniselv-step-icon-fail' }, s.passed ? '✓' : '✕'),
                                this._mkEl('span', {}, `${s.label}: `, this._mkEl('span', { style: 'color: var(--uniselv-text-muted);' }, s.detail || (s.passed ? 'OK' : 'Failed')))
                            );
                            ul.append(li);
                        });
                        wrap.append(ul);
                    }
                    resEl.replaceChildren(wrap);
                }
            }
            UniselvNotify.success(`Stack Suite Complete: ${passedCount} of ${totalCount} services verified in ${d.total_duration_sec || 0}s!`);
        }, { timeoutMs: 40000 });
    },

    showServiceConfigModal: function(serviceKey, srvData, fullImpl) {
        const modalId = 'uniselv-service-config-modal';
        let existing = document.getElementById(modalId);
        if (existing) existing.remove();

        const mk = this._mkEl.bind(this);
        const currentTheme = document.querySelector('.uniselv-container')?.getAttribute('data-theme') || localStorage.getItem('uniselv_theme') || 'light';
        const modal = mk('div', { class: 'uniselv-modal-overlay', id: modalId, 'data-theme': currentTheme });
        const dialog = mk('div', { class: 'uniselv-modal-dialog' });

        const header = mk('div', { class: 'uniselv-modal-header' });
        header.append(
            mk('h5', { style: 'margin:0;font-weight:700;display:flex;align-items:center;gap:8px;' },
                '⚙️ ' + (srvData.title || `${serviceKey.toUpperCase()} Configuration & Project Input Fields`)
            )
        );
        const closeBtn = mk('button', {
            type: 'button',
            style: 'background:none;border:none;font-size:1.4rem;line-height:1;cursor:pointer;color: var(--uniselv-text-muted);'
        }, '×');
        closeBtn.onclick = () => modal.remove();
        header.append(closeBtn);
        dialog.append(header);

        const body = mk('div', { class: 'uniselv-modal-body' });
        body.append(mk('p', { style: 'font-size:0.84rem;color: var(--uniselv-text-muted);margin:0 0 14px 0;' },
            'These environment variables and input fields are specifically generated and pre-filled for your account. Copy and paste them directly into your project without modification.'
        ));

        const fields = srvData.fields || [];
        if (fields.length) {
            body.append(mk('h6', { style: 'font-weight:700;font-size:0.88rem;margin:0 0 6px 0;' }, 'Required Project Input Fields:'));
            const tbl = mk('table', { class: 'uniselv-field-table' });
            const thRow = tbl.createTHead().insertRow();
            ['Field / Key', 'Pre-Filled Account Value', 'Field Description'].forEach(h => thRow.append(mk('th', {}, h)));
            const tb = tbl.createTBody();
            fields.forEach(f => {
                const tr = tb.insertRow();
                tr.append(
                    mk('td', { style: 'font-family:monospace;font-weight:600;color:#0369a1;' }, f.key),
                    mk('td', { style: 'font-family:monospace;font-weight:700;' }, f.value),
                    mk('td', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);' }, f.help)
                );
            });
            body.append(tbl);
        }

        const envSnippet = srvData.env_snippet;
        if (envSnippet) {
            body.append(mk('h6', { style: 'font-weight:700;font-size:0.88rem;margin:12px 0 4px 0;' }, 'Copy to your .env file:'));
            body.append(this._mkCodeCopyBox(envSnippet, '📋 Copy .env Snippet'));
        }

        const confSnippet = srvData.conf_snippet || srvData.browsershot_snippet || srvData.supervisor_snippet || srvData.apache_proxy_snippet || srvData.crontab_snippet || srvData.laravel_snippet;
        if (confSnippet) {
            body.append(mk('h6', { style: 'font-weight:700;font-size:0.88rem;margin:12px 0 4px 0;' }, 'Code / Config Snippet:'));
            body.append(this._mkCodeCopyBox(confSnippet, '📋 Copy Snippet'));
        }
        if (srvData.curl_snippet) {
            body.append(mk('h6', { style: 'font-weight:700;font-size:0.88rem;margin:12px 0 4px 0;' }, 'PHP cURL Snippet:'));
            body.append(this._mkCodeCopyBox(srvData.curl_snippet, '📋 Copy cURL Snippet'));
        }

        const cmd = srvData.artisan_cmd || srvData.octane_start_cmd;
        if (cmd) {
            body.append(mk('h6', { style: 'font-weight:700;font-size:0.88rem;margin:12px 0 4px 0;' }, 'CLI / Execution Command:'));
            body.append(this._mkCodeCopyBox(cmd, '📋 Copy Command'));
        }

        dialog.append(body);

        const footer = mk('div', { class: 'uniselv-modal-footer' });
        const helpLink = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '📖 Open Step-by-Step Guide');
        helpLink.onclick = () => {
            modal.remove();
            this.openHelpTopic(`guide-${serviceKey}`);
        };
        const dismissBtn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, 'Done');
        dismissBtn.onclick = () => modal.remove();
        footer.append(helpLink, dismissBtn);
        dialog.append(footer);

        modal.append(dialog);
        const targetParent = document.querySelector('.uniselv-container') || document.body;
        targetParent.appendChild(modal);
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    },

    copyUnifiedEnv: function(impl, btnEl) {
        if (!impl) impl = (this._platformServicesData || {}).implementation_data || {};
        const rEnv = impl.redis?.env_snippet || '';
        const revEnv = impl.reverb?.env_snippet || '';
        const qEnv = impl.queue?.env_snippet || 'QUEUE_CONNECTION=redis';
        const octEnv = impl.openswoole?.env_snippet || '';
        const chrEnv = impl.chrome?.env_snippet || '';
        const warpAllowed = Boolean((this._platformServicesData || {}).warp?.effective_allowed);
        const warpEnv = warpAllowed ? (impl.warp?.env_snippet || '') : '';

        const sections = [
            `# ========================================================`,
            `# UNISELV 9-SERVICE MODERN APPLICATION STACK ENVIRONMENT`,
            `# Account: ${impl.username || 'user'} | Domain: ${impl.domain || 'domain.com'}`,
            `# ========================================================`,
            ``,
            `# --- 1. REDIS CACHING, SESSIONS & HORIZON ---`,
            rEnv,
            ``,
            `# --- 2. LARAVEL QUEUE WORKERS ---`,
            qEnv,
            ``,
            `# --- 3. LARAVEL REVERB WEBSOCKET ---`,
            revEnv,
            ``,
            `# --- 4. CHROME BROWSER ENGINE (HEADLESS) ---`,
            chrEnv,
            ``,
            `# --- 5. OPENSWOOLE & LARAVEL OCTANE ---`,
            octEnv
        ];
        if (warpEnv) {
            sections.push(``, `# --- 6. CLOUDFLARE WARP PROXY (SOCKS5) ---`, warpEnv);
        }
        if (this.extrasEnvLines) sections.push(...this.extrasEnvLines());
        const masterEnv = sections.join('\n');

        this.copyToClipboard(masterEnv, btnEl, 'Copied Complete .env! ✓');
        UniselvNotify.success('Complete unified .env block copied to clipboard!');
    },

    loadEnduserServices: function() {
        const host = document.getElementById('uniselv-enduser-services-body');
        if (!host) return;
        host.textContent = 'Loading your Laravel services, dedicated ports, Redis ACL & logs...';
        this.callApi('platform_services', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                host.textContent = `App services unavailable: ${err || d?.error || 'Check daemon status'}`;
                return;
            }
            this._platformServicesData = d;
            const mk = this._mkEl.bind(this);
            const cfg = d.settings || {};
            const lrv = d.laravel || {};
            const redis = d.redis || {};
            const alloc = d.port_allocation || lrv.port_allocation || {};
            const logsData = d.logs || {};
            const disc = lrv.discovered_apps || [];
            host.replaceChildren();

            // Mount Modern 9-Services Stack Suite at top of App Services & Tools
            const suiteMount = mk('div', { id: 'uniselv-enduser-services-suite' });
            host.append(suiteMount);
            this.renderModernStackSuite(suiteMount, d);

            // Also update dashboard mount if present
            const dashMount = document.getElementById('uniselv-enduser-dashboard-suite');
            if (dashMount) this.renderModernStackSuite(dashMount, d);

            // 1. Granted Feature Permissions & Scoped Supervisor Access (Zero manual forms / zero .env edits)
            const lrvBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            lrvBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 6px 0;' }, '1. Granted Feature Permissions & Project Integration'));
            lrvBox.append(mk('p', { style: 'margin:0 0 10px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'Your server administrator manages server packages and grants permissions below. Configure Queue Workers, Horizon, Reverb WebSocket, Scheduler, and Supervisor directly inside your own Laravel project admin panel or settings — UNISELV never edits your .env or requires terminal access.'
            ));
            const lrvBudget = lrv.budget || {};
            const lrvGlobalOn = cfg.platform_laravel_services_enabled !== '0' && lrvBudget.services_globally_enabled !== false;
            const supReady = lrvBudget.supervisor_allowed && lrvBudget.supervisor_active;
            const phpBranches = lrv.php_branches || ['php84'];
            const latestPhp = phpBranches[phpBranches.length - 1] || 'php84';
            const reverbPort = alloc.ports?.reverb_port || '-';
            const horizonPort = alloc.ports?.horizon_metrics_port || '-';

            if (!lrvGlobalOn) {
                lrvBox.append(mk('div', { style: 'background:#fffbeb;border:1px solid #fcd34d;color:#92400e;border-radius:8px;padding:10px 12px;font-size:0.84rem;margin-bottom:10px;' }, 'Laravel platform capabilities are currently deactivated globally by your server administrator.'));
            }

            const permWrap = mk('div', { class: 'uniselv-table-wrap', style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;margin-bottom:12px;' });
            const permTbl = mk('table', { class: 'uniselv-table' });
            const permHr = permTbl.createTHead().insertRow();
            ['Feature / Runtime', 'Permission Status', 'How Your Project Uses It'].forEach(c => permHr.append(mk('th', {}, c)));
            const permTb = permTbl.createTBody();
            [
                [
                    'Supervisor (No Terminal)',
                    supReady ? 'ACTIVE & PERMITTED' : (lrvBudget.supervisor_allowed ? 'PERMITTED (DAEMON STOPPED)' : 'DISABLED BY ADMIN'),
                    supReady,
                    `Scoped drop-in folder: /home/${d.username}/.uniselv-supervisor/conf.d/ — projects with built-in Supervisor setup run automatically under ${lrvBudget.expected_slice || 'your account slice'}.`
                ],
                [
                    'Laravel Queue Workers',
                    lrvBudget.queue_allowed ? `PERMITTED (Max ${lrvBudget.max_queue_workers || 1} Workers)` : 'DISABLED BY ADMIN',
                    lrvBudget.queue_allowed,
                    `Configure queue driver & workers inside your project's own admin panel or installer (${lrvBudget.max_worker_memory_mb || 256} MiB/worker cap).`
                ],
                [
                    'Laravel Horizon',
                    lrvBudget.horizon_allowed ? `PERMITTED (Port ${horizonPort})` : (lrvBudget.mem_max_mib < 512 ? 'NEEDS >=512 MiB PLAN' : 'DISABLED BY ADMIN'),
                    lrvBudget.horizon_allowed,
                    `Configure Redis & Horizon in your Laravel project settings when enabled on your plan.`
                ],
                [
                    'Laravel Reverb / WebSocket',
                    lrvBudget.reverb_allowed ? `PERMITTED (Port ${reverbPort})` : (lrvBudget.mem_max_mib < 512 ? 'NEEDS >=512 MiB PLAN' : 'DISABLED BY ADMIN'),
                    lrvBudget.reverb_allowed,
                    `Set assigned WebSocket port ${reverbPort} directly in your project's Reverb/Broadcasting settings.`
                ],
                [
                    'Laravel Scheduler',
                    lrvBudget.scheduler_allowed ? 'PERMITTED' : 'DISABLED BY ADMIN',
                    lrvBudget.scheduler_allowed,
                    `Use PHP CLI (/usr/local/apps/${latestPhp}/bin/php) in your project scheduler or Webuzo Cron (* * * * * ... artisan schedule:run).`
                ],
                [
                    'Chrome Browser Engine (Headless)',
                    (d.chrome?.effective_allowed) ? 'ACTIVE & PERMITTED' : (!(d.chrome?.globally_enabled) ? 'GLOBALLY DISABLED' : ((d.chrome?.account_permitted && d.chrome?.user_enabled === false) ? 'SWITCHED OFF BY YOU' : 'DISABLED BY ADMIN')),
                    Boolean(d.chrome?.effective_allowed),
                    `Executable path: ${d.chrome?.executable_path || '/usr/bin/google-chrome'} --no-sandbox. Use with Spatie Browsershot, Puppeteer, or headless PDF generation.`
                ]
            ].forEach(([feat, statusTxt, ok, guide]) => {
                const tr = permTb.insertRow();
                let guideCellContent = mk('span', { style: 'font-size:0.8rem;color: var(--uniselv-text-muted);' }, guide);
                if (feat === 'Laravel Scheduler' && ok) {
                    const wrapGuide = mk('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;' });
                    wrapGuide.append(guideCellContent);
                    const cronBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'padding:2px 8px;font-size:0.75rem;white-space:nowrap;' }, '⏱️ Webuzo Cron');
                    cronBtn.onclick = () => this.manageSchedulerCronDialog(disc, latestPhp, true);
                    wrapGuide.append(cronBtn);
                    guideCellContent = wrapGuide;
                }
                [
                    mk('strong', {}, feat),
                    mk('span', { class: `uniselv-badge ${ok ? 'badge-normal' : 'badge-warning'}` }, statusTxt),
                    guideCellContent
                ].forEach(v => {
                    const td = tr.insertCell();
                    td.append(v);
                });
            });
            permWrap.append(permTbl);
            lrvBox.append(permWrap);

            if (lrv.budget) {
                const b = lrv.budget;
                lrvBox.append(mk('div', { style: 'font-size:0.82rem;color: var(--uniselv-text-muted);margin-bottom:10px;' },
                    `Account Plan (${b.plan_name}): Up to ${b.max_queue_workers} Workers · ${b.max_worker_memory_mb} MiB/Worker · Isolated Slice: ${b.expected_slice}`
                ));
            }

            const euOut = mk('div', { id: 'eu-lrv-output', style: 'margin-bottom:10px;' });
            lrvBox.append(euOut);
            if (this._euLaravelResult) this._renderPlatformStepBox(euOut, this._euLaravelResult, 'Worker Health & Logs');

            const svcs = lrv.services || [];
            if (svcs.length) {
                lrvBox.append(mk('div', { style: 'font-size:0.82rem;font-weight:700;color: var(--uniselv-text-main);margin:8px 0 6px 0;' }, 'Detected Active Workers (From Your Project Config)'));
                const sw = mk('div', { class: 'uniselv-table-wrap' });
                const st = mk('table', { class: 'uniselv-table' });
                const sh = st.createTHead().insertRow();
                ['Program / Service', 'Project Path', 'Workers / Port', 'State', 'Health Tools'].forEach(c => sh.append(mk('th', {}, c)));
                const sb = st.createTBody();
                svcs.forEach(s => {
                    const tr = sb.insertRow();
                    const acts = mk('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;' });
                    const btns = [['restart', 'Restart'], ['test', 'Test'], ['logs', 'Logs']];
                    btns.push(['uninstall', s.orphaned ? 'Clean / Remove' : 'Remove']);
                    btns.forEach(([op, lbl]) => {
                        const b = mk('button', { class: `uniselv-btn btn-sm ${op === 'uninstall' ? 'btn-danger' : 'btn-outline'}`, type: 'button', style: 'padding:3px 7px;font-size:0.74rem;' }, lbl);
                        b.onclick = async () => {
                            if (op === 'uninstall' && !await UniselvModal.ask(`Are you sure you want to stop and remove worker "${s.service_slug}"?${s.source === 'project_dropin' ? ' This will delete its supervisor drop-in configuration.' : ''}`)) return;
                            this.controlLaravelService(s.id, op, true);
                        };
                        acts.append(b);
                    });
                    [
                        s.source === 'project_dropin' ? `SUPERVISOR (${s.service_slug})` : `${s.service_type.toUpperCase()} (${s.service_slug})`,
                        s.app_path,
                        s.service_type === 'reverb' ? `Port ${s.port || '-'}` : `${s.workers}w (${s.queues})`,
                        mk('span', { class: `uniselv-badge ${s.orphaned ? 'badge-critical' : (s.runtime_active ? 'badge-normal' : (s.active_state === 'failed' ? 'badge-critical' : 'badge-warning'))}` }, s.orphaned ? '⚠️ Orphaned (Missing Project)' : (s.active_state || 'inactive')),
                        acts
                    ].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                sw.append(st);
                lrvBox.append(sw);
            } else {
                lrvBox.append(mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                    'No active background workers detected yet. Enable Queue/Horizon/Reverb/Supervisor directly inside your Laravel project settings or admin panel.'
                ));
            }
            host.append(lrvBox);

            // 2. Assigned Ports, Sockets & Proxy Snippet
            const pBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            pBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 8px 0;' }, '2. Dedicated Ports, Private Sockets & Proxy Snippet'));
            const portsMap = alloc.ports || {};
            pBox.append(mk('div', { style: 'font-size:0.84rem;margin-bottom:8px;' },
                `Octane: ${portsMap.octane_port || '-'} · Reverb WS: ${portsMap.reverb_port || '-'} · Horizon: ${portsMap.horizon_metrics_port || '-'} · Node: ${portsMap.node_port || '-'} · Python: ${portsMap.python_port || '-'} · Socket Dir: ${alloc.socket_dir || '-'}`
            ));
            if (alloc.reverb_proxy_snippet) {
                pBox.append(mk('div', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);margin-bottom:6px;' }, 'Reverb WebSocket /domain vhost proxy template (apply in Webuzo custom vhost config or request support):'));
                const proxyRow = mk('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;' });
                proxyRow.append(this._mkCodeCopyBox(alloc.reverb_proxy_snippet, 'Copy Proxy Config'));
                const proxyBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', style: 'padding:4px 10px;font-size:0.78rem;' }, '🌐 Enable Proxy in Webuzo Apache VHost');
                proxyBtn.onclick = () => this.manageReverbProxyDialog(disc);
                proxyRow.append(proxyBtn);
                pBox.append(proxyRow);
            }
            host.append(pBox);

            // 3. Optional Redis ACL Credentials (Read-Only Values for Project Settings)
            const rBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-bottom:16px;' });
            const rHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;' });
            rHead.append(mk('h6', { style: 'font-weight:700;margin:0;' }, '3. Isolated Redis ACL Credentials (Optional Project Settings)'));
            const redisGlobalOn = cfg.platform_redis_acl_enabled !== '0';
            const rBtns = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' });
            if (redisGlobalOn) {
                const rp = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, (redis.accounts || []).length ? 'Rotate Redis Password' : 'Create My Redis ACL');
                rp.onclick = () => this.runEnduserRedisAction('provision');
                const rt = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Test Isolation');
                rt.onclick = () => this.runEnduserRedisAction('test');
                rBtns.append(rp, rt);
            }
            rHead.append(rBtns);
            rBox.append(rHead);
            const euR = (redis.accounts || [])[0];
            if (!redisGlobalOn && !euR) {
                rBox.append(mk('div', { style: 'background:#fffbeb;border:1px solid #fcd34d;color:#92400e;border-radius:8px;padding:10px 12px;font-size:0.83rem;' }, 'Self-service Redis ACL provisioning is disabled by your server administrator.'));
            } else if (this._euRedisProvision?.env_snippet) {
                rBox.append(this._mkCodeCopyBox(this._euRedisProvision.env_snippet, 'Copy settings'));
            } else if (euR) {
                const infoRow = mk('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.84rem;' });
                infoRow.append(
                    mk('span', { class: 'uniselv-badge badge-normal' }, euR.password_masked || 'SHA-256 Hash Stored'),
                    mk('span', {}, 'Redis credentials are shown only when generated. Store them in your application settings or click Rotate Redis Password.')
                );
                rBox.append(infoRow);
            } else {
                rBox.append(mk('p', { style: 'font-size:0.83rem;color: var(--uniselv-text-muted);margin:0;' }, 'Click "Create My Redis ACL" to generate dedicated prefix-locked Redis credentials for your Laravel queues & cache.'));
            }
            if (this._euRedisResult) {
                const ro = mk('div');
                this._renderPlatformStepBox(ro, this._euRedisResult, 'Redis ACL Isolation Test');
                rBox.append(ro);
            }
            host.append(rBox);

            // 4. App Logs Cleanup
            const lgBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;' });
            lgBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 8px 0;' }, '4. Application Log Watchdog & Safe Trim'));
            const logSelfTrimOn = cfg.platform_log_watchdog_enabled !== '0';
            if (!logSelfTrimOn) {
                lgBox.append(mk('div', { style: 'font-size:0.81rem;color: var(--uniselv-text-muted);margin-bottom:8px;' }, 'Self-service log trimming is currently managed by your server administrator.'));
            }
            const lgRows = logsData.findings || [];
            if (lgRows.length) {
                const tw = mk('div', { class: 'uniselv-table-wrap' });
                const lt = mk('table', { class: 'uniselv-table' });
                const lh = lt.createTHead().insertRow();
                ['Log File', 'Size (MiB)', 'Status', 'Action'].forEach(c => lh.append(mk('th', {}, c)));
                const lb = lt.createTBody();
                lgRows.forEach(f => {
                    const tr = lb.insertRow();
                    const tb = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, logSelfTrimOn ? 'Trim (Keep 1000 Lines)' : 'Managed by Admin');
                    if (!logSelfTrimOn) tb.disabled = true;
                    else tb.onclick = () => this.truncateAppLog(d.username, f.log_path, true);
                    [f.log_path, `${f.size_mib} MiB`, f.over_threshold ? 'OVERSIZED' : 'OK', tb].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                tw.append(lt);
                lgBox.append(tw);
            } else {
                lgBox.append(mk('p', { style: 'margin:0;font-size:0.83rem;color: var(--uniselv-text-muted);' }, 'No log files detected yet inside storage/logs or .uniselv-logs.'));
            }
            host.append(lgBox);

            // 5. Chrome Browser Engine & Headless Tools (Enduser)
            const euChrome = d.chrome || {};
            const euChromeBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-top:16px;' });
            const euChromeHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;' });
            const euChromeOk = Boolean(euChrome.effective_allowed);
            euChromeHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '5. Chrome Browser Engine & Headless PDF/Web Tools'),
                mk('span', { class: `uniselv-badge ${euChromeOk ? 'badge-normal' : 'badge-warning'}` },
                    euChromeOk ? 'ACTIVE & PERMITTED' : (euChrome.globally_enabled ? 'DISABLED BY ADMIN' : 'GLOBALLY DISABLED')
                )
            );
            euChromeBox.append(euChromeHead);
            euChromeBox.append(mk('p', { style: 'margin:0 0 12px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'Server-side Google Chrome headless rendering engine for PDF generation, website snapshots, and web scraping with Spatie Browsershot, Puppeteer, and native PHP.'
            ));

            const runningProcs = euChrome.running_processes || [];
            let totalChromeRss = 0;
            let maxChromeAge = 0;
            runningProcs.forEach(p => {
                totalChromeRss += Number(p.rss_mib || 0);
                if (Number(p.age_sec || 0) > maxChromeAge) maxChromeAge = Number(p.age_sec || 0);
            });
            const chromeAgeStr = maxChromeAge > 0 ? `${Math.floor(maxChromeAge / 60)}m ${maxChromeAge % 60}s` : 'Idle On-Demand';

            // 4-Card Visual Telemetry Grid
            const chromeGrid = mk('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:12px;margin-bottom:14px;' });
            const c1 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            c1.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Engine Version'),
                mk('div', { style: 'font-size:0.95rem;font-weight:700;color: var(--uniselv-text-main);margin:4px 0;' }, euChrome.version || 'Google Chrome 157'),
                mk('div', { style: 'font-size:0.75rem;color:#0284c7;font-family:monospace;overflow:hidden;text-overflow:ellipsis;' }, euChrome.executable_path || '/opt/google/chrome/chrome')
            );
            const c2 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            c2.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Runtime & Lifecycle'),
                mk('div', { style: `font-size:0.95rem;font-weight:700;color:${runningProcs.length ? '#16a34a' : 'var(--uniselv-text-muted)'};margin:4px 0;` }, runningProcs.length ? `Active: ${chromeAgeStr}` : 'Idle On-Demand'),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, runningProcs.length ? `${runningProcs.length} active process(es)` : '0 background instances')
            );
            const c3 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            c3.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Dedicated RAM (RSS)'),
                mk('div', { style: 'font-size:0.95rem;font-weight:700;color:#0284c7;margin:4px 0;' }, `${totalChromeRss.toFixed(1)} MiB`),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, 'Isolated sandbox consumption')
            );
            const c4 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            c4.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Policy & Safety'),
                mk('div', { style: 'font-size:0.95rem;font-weight:700;color: var(--uniselv-text-main);margin:4px 0;' }, `Max ${euChrome.max_concurrent || 2} Concurrent`),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, `Max ${euChrome.max_timeout_sec || 300}s · Cgroup isolated`)
            );
            chromeGrid.append(c1, c2, c3, c4);
            euChromeBox.append(chromeGrid);

            const euToolbar = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:10px;' });
            euToolbar.append(this._mkCodeCopyBox(`CHROME_PATH=${euChrome.executable_path || '/usr/bin/google-chrome'}`, 'Copy Path'));
            const bEuTest = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '🧪 Run Chrome Smoke Test');
            bEuTest.onclick = () => this.runEnduserChromeTest(bEuTest);
            bEuTest.disabled = !euChromeOk;
            const bEuKill = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, '🧹 Stop All My Chrome Processes');
            bEuKill.onclick = () => this.killEnduserChromeProcesses();
            const bEuRefresh = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '🔄 Refresh Telemetry');
            bEuRefresh.onclick = () => this.loadEnduserServices();
            euToolbar.append(bEuTest, bEuKill, bEuRefresh);
            euChromeBox.append(euToolbar);

            const euChromeTestOut = mk('div', { id: 'eu-chrome-test-output', style: 'margin-bottom:10px;' });
            euChromeBox.append(euChromeTestOut);

            if (runningProcs.length) {
                euChromeBox.append(mk('div', { style: 'font-size:0.82rem;font-weight:700;color: var(--uniselv-text-main);margin-bottom:6px;' }, `Active Headless Instances (${runningProcs.length})`));
                const procWrap = mk('div', { class: 'uniselv-table-wrap', style: 'margin-bottom:10px;' });
                const pt = mk('table', { class: 'uniselv-table' });
                const ph = pt.createTHead().insertRow();
                ['PID', 'Command', 'RAM (RSS)', 'Runtime', 'Action'].forEach(c => ph.append(mk('th', {}, c)));
                const pb = pt.createTBody();
                runningProcs.forEach(pr => {
                    const tr = pb.insertRow();
                    const stopB = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button', style: 'padding:2px 6px;font-size:0.72rem;' }, 'Stop');
                    stopB.onclick = () => this.stopProcess(pr.pid);
                    [pr.pid, pr.comm, `${pr.rss_mib || 0} MiB`, `${pr.age_sec || 0}s`, stopB].forEach(v => {
                        const td = tr.insertCell();
                        if (v instanceof Node) td.append(v);
                        else td.textContent = String(v ?? '-');
                    });
                });
                procWrap.append(pt);
                euChromeBox.append(procWrap);
            } else {
                euChromeBox.append(mk('div', { style: 'font-size:0.78rem;color: var(--uniselv-text-muted);margin-bottom:10px;padding:6px 10px;background: var(--uniselv-bg-card);border:1px dashed #cbd5e1;border-radius:6px;display:flex;align-items:center;gap:6px;' },
                    mk('span', { style: 'color:#16a34a;font-weight:700;' }, '●'),
                    'Active Headless Instances: 0 (No background Chrome processes consuming server memory)'
                ));
            }

            const snipDet = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:8px 12px;' });
            snipDet.append(mk('summary', { style: 'cursor:pointer;font-size:0.82rem;font-weight:600;color: var(--uniselv-text-muted);' }, 'Integration Code Snippets (Browsershot, Puppeteer, Native PHP)'));
            const snipBody = mk('div', { style: 'margin-top:10px;' });
            const chromeExec = euChrome.executable_path || '/usr/bin/google-chrome';
            const browsershotCode = `use Spatie\\Browsershot\\Browsershot;\n\nBrowsershot::url('https://example.com')\n    ->setChromePath('${chromeExec}')\n    ->addChromiumArguments([\n        'no-sandbox',\n        'disable-setuid-sandbox',\n        'disable-dev-shm-usage',\n        'disable-gpu'\n    ])\n    ->save('invoice.pdf');`;
            const puppeteerCode = `const puppeteer = require('puppeteer-core');\n\nconst browser = await puppeteer.launch({\n    executablePath: '${chromeExec}',\n    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']\n});\nconst page = await browser.newPage();\nawait page.goto('https://example.com');\nawait page.pdf({ path: 'page.pdf', format: 'A4' });\nawait browser.close();`;
            const phpShellCode = `$cmd = '${chromeExec} --headless --disable-gpu --no-sandbox --print-to-pdf=' . escapeshellarg('output.pdf') . ' ' . escapeshellarg('https://example.com');\nshell_exec($cmd);`;

            snipBody.append(
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin-bottom:4px;' }, '1. Spatie Browsershot (Laravel / PHP)'),
                this._mkCodeCopyBox(browsershotCode, 'Copy Browsershot Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '2. Puppeteer (Node.js)'),
                this._mkCodeCopyBox(puppeteerCode, 'Copy Puppeteer Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '3. Native PHP (shell_exec)'),
                this._mkCodeCopyBox(phpShellCode, 'Copy PHP Snippet')
            );
            snipDet.append(snipBody);
            euChromeBox.append(snipDet);
            host.append(euChromeBox);

            // 6. Cloudflare WARP Proxy (Private Outbound Routing)
            const euWarp = d.warp || {};
            const euWarpInstalled = Boolean(euWarp.installed);
            const euWarpOk = euWarpInstalled && Boolean(euWarp.effective_allowed);
            const warpProxyUrl = euWarp.proxy_url || `socks5h://127.0.0.1:${euWarp.proxy_port || 40000}`;
            const warpBox = mk('div', { style: 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:10px;padding:14px;margin-top:16px;' });
            const warpHead = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;' });
            warpHead.append(
                mk('h6', { style: 'font-weight:700;margin:0;' }, '6. Cloudflare WARP Proxy (Private Outbound Routing)'),
                mk('span', { class: `uniselv-badge ${euWarpOk ? 'badge-normal' : 'badge-warning'}` },
                    euWarpOk ? 'ACTIVE & PERMITTED' : (!euWarpInstalled ? 'NOT INSTALLED' : (euWarp.globally_enabled ? 'DISABLED BY ADMIN' : 'GLOBALLY DISABLED'))
                )
            );
            warpBox.append(warpHead);
            warpBox.append(mk('p', { style: 'margin:0 0 12px 0;font-size:0.82rem;color: var(--uniselv-text-muted);' },
                'UID-isolated Cloudflare WARP Local SOCKS5 Proxy for routing outbound API requests, scrapers, and Headless Chrome traffic through Cloudflare WARP without needing a VPS.'
            ));

            const warpGrid = mk('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:12px;margin-bottom:14px;' });
            const w1 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            w1.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Daemon & Tier'),
                mk('div', { style: 'font-size:0.95rem;font-weight:700;color: var(--uniselv-text-main);margin:4px 0;' }, euWarp.account_type || 'Free WARP'),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, euWarp.connected ? 'Tunnel Connected' : (euWarpInstalled ? 'Daemon Standby' : 'Not Installed'))
            );
            const w2 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            w2.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'SOCKS5 Endpoint'),
                mk('div', { style: 'font-size:0.92rem;font-weight:700;color:#ea580c;font-family:monospace;margin:4px 0;' }, warpProxyUrl),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, 'socks5h:// resolves DNS via WARP')
            );
            const w3 = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
            w3.append(
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);font-weight:600;text-transform:uppercase;' }, 'Isolation Policy'),
                mk('div', { style: 'font-size:0.95rem;font-weight:700;color: var(--uniselv-text-main);margin:4px 0;' }, 'UID Firewall Enforced'),
                mk('div', { style: 'font-size:0.75rem;color: var(--uniselv-text-muted);' }, 'Zero impact on site routing')
            );
            warpGrid.append(w1, w2, w3);
            warpBox.append(warpGrid);

            const warpToolbarEu = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;margin-bottom:10px;' });
            warpToolbarEu.append(this._mkCodeCopyBox(`WARP_PROXY_URL=${warpProxyUrl}`, 'Copy .env'));
            const bEuWarpTest = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '🧪 Run WARP Proxy Test');
            bEuWarpTest.onclick = () => this.runEnduserWarpTest(bEuWarpTest);
            bEuWarpTest.disabled = !euWarpOk;
            const bEuWarpRefresh = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, '🔄 Refresh Status');
            bEuWarpRefresh.onclick = () => this.loadEnduserServices();
            warpToolbarEu.append(bEuWarpTest, bEuWarpRefresh);
            warpBox.append(warpToolbarEu);

            const euWarpTestOut = mk('div', { id: 'eu-warp-test-output', style: 'margin-bottom:10px;' });
            warpBox.append(euWarpTestOut);

            const wImpl = (d.implementation_data || {}).warp || {};
            const wSnipDet = mk('details', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:8px 12px;' });
            wSnipDet.append(mk('summary', { style: 'cursor:pointer;font-size:0.82rem;font-weight:600;color: var(--uniselv-text-muted);' }, 'Integration Code Snippets (Laravel, PHP cURL, Node.js, Puppeteer/Chrome, Python)'));
            const wSnipBody = mk('div', { style: 'margin-top:10px;' });
            wSnipBody.append(
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin-bottom:4px;' }, '1. Laravel Http Client (.env + Http::withOptions)'),
                this._mkCodeCopyBox(wImpl.laravel_snippet || '', 'Copy Laravel Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '2. Native PHP (cURL SOCKS5_HOSTNAME)'),
                this._mkCodeCopyBox(wImpl.curl_snippet || '', 'Copy PHP cURL Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '3. Node.js / Axios (socks-proxy-agent)'),
                this._mkCodeCopyBox(wImpl.node_snippet || '', 'Copy Node.js Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '4. Puppeteer / Headless Chrome via WARP'),
                this._mkCodeCopyBox(wImpl.chrome_snippet || '', 'Copy Chrome+WARP Snippet'),
                mk('div', { style: 'font-weight:700;font-size:0.79rem;margin:10px 0 4px 0;' }, '5. Python (requests[socks])'),
                this._mkCodeCopyBox(wImpl.python_snippet || '', 'Copy Python Snippet')
            );
            wSnipDet.append(wSnipBody);
            warpBox.append(wSnipDet);
            host.append(warpBox);
        }, { timeoutMs: 20000 });
    },

    installChromeEngine: async function() {
        if (!await UniselvModal.ask('Install Google Chrome and required headless rendering libraries on this server?')) return;
        UniselvNotify.info('Starting Chrome Engine installation via apt/dpkg...');
        this.callApi('install_chrome_engine', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Chrome installation failed');
            else {
                UniselvNotify.success('Chrome Engine installed successfully!');
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 180000 });
    },

    uninstallChromeEngine: async function() {
        if (!await UniselvModal.ask('Are you sure you want to stop all Chrome processes and purge Chrome Engine from this server?')) return;
        UniselvNotify.info('Purging Chrome Engine from server...');
        this.callApi('uninstall_chrome_engine', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Chrome uninstallation failed');
            else {
                UniselvNotify.success('Chrome Engine uninstalled successfully.');
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 180000 });
    },

    toggleChromeGlobal: async function(enabled) {
        const msg = enabled ? 'Enable Chrome Engine globally across all server tenants?' : 'Disable Chrome Engine globally? (All active headless processes will be stopped)';
        if (!await UniselvModal.ask(msg)) {
            this.loadPlatformAdmin();
            return;
        }
        this.callApi('set_chrome_global_toggle', { enabled: enabled ? '1' : '0' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed updating Chrome global state');
            else {
                UniselvNotify.success(`Chrome Engine ${enabled ? 'enabled' : 'disabled'} globally.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 30000 });
    },

    syncChromePermissions: function() {
        UniselvNotify.info('Syncing OS permissions and uniselv-chrome group...');
        this.callApi('sync_chrome_permissions', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed syncing Chrome permissions');
            else {
                UniselvNotify.success(`Synchronized OS permissions across ${d.synced_count || 0} accounts.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 30000 });
    },

    testAdminChrome: function(btn) {
        const outBox = document.getElementById('plt-chrome-test-output');
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Testing Engine...';
        }
        if (outBox) {
            outBox.innerHTML = '<div style="padding:10px 12px;background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;font-size:0.8rem;color: var(--uniselv-text-muted);display:flex;align-items:center;gap:8px;"><span style=\"display:inline-block;width:12px;height:12px;border:2px solid #cbd5e1;border-top-color:#0284c7;border-radius:50%;animation:uniselv-spin 0.8s linear infinite;\"></span> Running headless smoke test as root...</div>';
        }
        this.callApi('run_admin_chrome_test', { username: 'root' }, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || 'Run Smoke Test';
            }
            const d = res?.data || res;
            if (!outBox) return;
            outBox.replaceChildren();
            const mk = this._mkEl.bind(this);
            const ok = Boolean(d?.success);
            const card = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
            card.append(
                mk('div', { style: 'font-weight:700;margin-bottom:4px;' }, `Chrome Smoke Test — ${ok ? 'PASSED' : 'FAILED'} (${d?.duration_sec || 0}s)`),
                mk('pre', { style: 'background:#0f172a;color:#f8fafc;padding:8px;border-radius:6px;font-size:0.75rem;max-height:120px;overflow:auto;margin:0;' }, d?.output_snippet || d?.error || 'No output')
            );
            outBox.append(card);
            if (ok) UniselvNotify.success('Headless Chrome test passed successfully!');
            else UniselvNotify.error(`Chrome test failed: ${d?.error || 'see output'}`);
        }, { timeoutMs: 35000 });
    },

    toggleUserChromePermission: function(username, granted) {
        const permsMap = {};
        permsMap[username] = granted ? 1 : 0;
        this.callApi('save_user_chrome_permissions', { permissions: JSON.stringify(permsMap) }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed updating user Chrome permission');
            else {
                UniselvNotify.success(`Chrome ${granted ? 'granted' : 'revoked'} for ${username}.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 25000 });
    },

    bulkUserChromePermissions: async function(grantAll) {
        const msg = grantAll ? 'Grant Chrome Engine access to ALL hosting accounts?' : 'Revoke Chrome Engine access from ALL hosting accounts?';
        if (!await UniselvModal.ask(msg)) return;
        this.callApi('get_chrome_status', {}, (cErr, cRes) => {
            const cd = cRes?.data || cRes;
            const matrix = cd?.user_matrix || [];
            const permsMap = {};
            matrix.forEach(row => { permsMap[row.username] = grantAll ? 1 : 0; });
            this.callApi('save_user_chrome_permissions', { permissions: JSON.stringify(permsMap) }, (err, res) => {
                const rd = res?.data || res;
                if (err || !rd?.success) UniselvNotify.error(err || rd?.error || 'Failed bulk updating Chrome permissions');
                else {
                    UniselvNotify.success(`Updated Chrome permissions for ${Object.keys(permsMap).length} accounts.`);
                    this.loadPlatformAdmin();
                }
            }, { timeoutMs: 35000 });
        });
    },

    runEnduserChromeTest: function(btn) {
        const outBoxes = [
            document.getElementById('eu-chrome-test-output'),
            document.getElementById('eu-chrome-test-output-dash')
        ].filter(Boolean);
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Testing Engine...';
        }
        outBoxes.forEach(outBox => {
            outBox.innerHTML = '<div style="padding:10px 12px;background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;font-size:0.8rem;color: var(--uniselv-text-muted);display:flex;align-items:center;gap:8px;"><span style=\"display:inline-block;width:12px;height:12px;border:2px solid #cbd5e1;border-top-color:#0284c7;border-radius:50%;animation:uniselv-spin 0.8s linear infinite;\"></span> Executing headless smoke test under your account identity...</div>';
        });
        this.callApi('enduser_chrome_test', {}, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || '🧪 Run Chrome Smoke Test';
            }
            const d = res?.data || res;
            const mk = this._mkEl.bind(this);
            const ok = Boolean(d?.success);
            outBoxes.forEach(outBox => {
                outBox.replaceChildren();
                const card = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
                card.append(
                    mk('div', { style: 'font-weight:700;margin-bottom:4px;' }, `Chrome Engine Smoke Test — ${ok ? 'PASSED' : 'FAILED'} (${d?.duration_sec || 0}s)`),
                    mk('pre', { style: 'background:#0f172a;color:#f8fafc;padding:8px;border-radius:6px;font-size:0.75rem;max-height:120px;overflow:auto;margin:0;' }, d?.output_snippet || d?.error || 'No output')
                );
                outBox.append(card);
            });
            if (ok) UniselvNotify.success('Chrome headless execution confirmed for your account!');
            else UniselvNotify.error(`Chrome test failed: ${d?.error || 'Permission error'}`);
        }, { timeoutMs: 35000 });
    },

    killEnduserChromeProcesses: async function() {
        if (!await UniselvModal.ask('Stop all running Chrome / headless instances for your account?')) return;
        this.callApi('enduser_chrome_kill', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed to stop Chrome instances');
            else {
                UniselvNotify.success(`Stopped ${d.stopped_count || 0} Chrome processes.`);
                this.loadEnduserServices();
            }
        }, { timeoutMs: 25000 });
    },

    installWarpEngine: async function() {
        if (!await UniselvModal.ask('Install Cloudflare WARP (cloudflare-warp) in safe Local Proxy mode on this server?')) return;
        UniselvNotify.info('Installing Cloudflare WARP via official APT repository...');
        this.callApi('install_warp_engine', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'WARP installation failed');
            else {
                UniselvNotify.success('Cloudflare WARP Proxy installed and isolated successfully!');
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 180000 });
    },

    uninstallWarpEngine: async function() {
        if (!await UniselvModal.ask('Disconnect WARP, remove nftables rules, and purge cloudflare-warp from this server?')) return;
        UniselvNotify.info('Purging Cloudflare WARP from server...');
        this.callApi('uninstall_warp_engine', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'WARP uninstallation failed');
            else {
                UniselvNotify.success('Cloudflare WARP uninstalled successfully.');
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 180000 });
    },

    toggleWarpGlobal: async function(enabled) {
        const msg = enabled ? 'Enable Cloudflare WARP Proxy globally for permitted accounts?' : 'Disable Cloudflare WARP Proxy globally? (Stops warp-svc and blocks proxy port)';
        if (!await UniselvModal.ask(msg)) {
            this.loadPlatformAdmin();
            return;
        }
        this.callApi('set_warp_global_toggle', { enabled: enabled ? '1' : '0' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed updating WARP global state');
            else {
                UniselvNotify.success(`Cloudflare WARP Proxy ${enabled ? 'enabled' : 'disabled'} globally.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 35000 });
    },

    saveWarpSettings: function() {
        const portEl = document.getElementById('plt-warp-proxy-port');
        const licEl = document.getElementById('plt-warp-license-key');
        const proxyPort = portEl ? portEl.value.trim() : '40000';
        const licenseKey = licEl ? licEl.value.trim() : '';
        this.callApi('save_warp_settings', { proxy_port: proxyPort, license_key: licenseKey, reset_license: '0' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed saving WARP settings');
            else {
                if (licEl) licEl.value = '';
                UniselvNotify.success(`WARP Proxy settings saved (127.0.0.1:${d.proxy_port || proxyPort}).`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 35000 });
    },

    revertWarpToFree: async function() {
        if (!await UniselvModal.ask('Revert WARP+ license back to Free WARP registration?')) return;
        const portEl = document.getElementById('plt-warp-proxy-port');
        const proxyPort = portEl ? portEl.value.trim() : '40000';
        this.callApi('save_warp_settings', { proxy_port: proxyPort, license_key: '', reset_license: '1' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed reverting WARP registration');
            else {
                UniselvNotify.success('Reverted Cloudflare WARP registration to Free tier.');
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 35000 });
    },

    syncWarpPermissions: function() {
        UniselvNotify.info('Syncing nftables UID firewall and uniselv-warp group...');
        this.callApi('sync_warp_permissions', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed syncing WARP firewall permissions');
            else {
                UniselvNotify.success(`Synchronized WARP UID firewall across ${d.synced_count || 0} accounts.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 30000 });
    },

    testAdminWarp: function(btn) {
        const outBox = document.getElementById('plt-warp-test-output');
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Testing WARP...';
        }
        if (outBox) {
            outBox.innerHTML = '<div style="padding:10px 12px;background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;font-size:0.8rem;color: var(--uniselv-text-muted);">Testing Cloudflare WARP SOCKS5 proxy trace as root...</div>';
        }
        this.callApi('run_admin_warp_test', { username: 'root' }, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || 'Run Smoke Test';
            }
            const d = res?.data || res;
            if (!outBox) return;
            outBox.replaceChildren();
            const mk = this._mkEl.bind(this);
            const ok = Boolean(d?.success);
            const card = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
            card.append(
                mk('div', { style: 'font-weight:700;margin-bottom:4px;' }, `Cloudflare WARP Proxy Test — ${ok ? 'PASSED' : 'FAILED'} (${d?.duration_sec || 0}s)`),
                mk('pre', { style: 'background:#0f172a;color:#f8fafc;padding:8px;border-radius:6px;font-size:0.75rem;max-height:120px;overflow:auto;margin:0;' }, d?.output_snippet || d?.error || 'No output')
            );
            outBox.append(card);
            if (ok) UniselvNotify.success(`WARP Proxy active (warp=${d?.warp_state || 'on'}, IP ${d?.exit_ip || '-'})`);
            else UniselvNotify.error(`WARP test failed: ${d?.error || 'see output'}`);
        }, { timeoutMs: 30000 });
    },

    _renderWarpCsfCheckResult: function(outBox, d) {
        if (!outBox || !d) return;
        const mk = this._mkEl.bind(this);
        outBox.replaceChildren();
        const ok = Boolean(d?.success);
        const box = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
        box.append(mk('div', { style: 'font-weight:700;margin-bottom:6px;' }, `CSF & WARP Connectivity Check — ${ok ? 'PASSED' : 'ATTENTION NEEDED'}`));
        const steps = d?.steps || [];
        if (steps.length) {
            const ul = mk('ul', { class: 'uniselv-step-list', style: 'margin:0 0 6px 0;' });
            steps.forEach(s => {
                const li = mk('li', { class: 'uniselv-step-item' });
                li.append(
                    mk('span', { class: s.passed ? 'uniselv-step-icon-ok' : 'uniselv-step-icon-fail' }, s.passed ? '✓' : '✕'),
                    mk('span', {}, `${s.label}: `, mk('span', { style: 'color: var(--uniselv-text-muted);' }, s.detail || ''))
                );
                ul.append(li);
            });
            box.append(ul);
        }
        if (!ok && d?.csf_egress?.egress_blocked) {
            box.append(mk('div', { style: 'font-size:0.79rem;margin-top:4px;' }, d.error || 'Update CSF UDP_OUT / UDP6_OUT in Webuzo CSF UI and restart csf+lfd.'));
        }
        outBox.append(box);
    },

    testWarpCsfAndConnect: function(btn) {
        const outBox = document.getElementById('plt-warp-test-output');
        const origText = btn ? btn.textContent : '';
        this._lastWarpCsfCheck = null;
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Checking CSF & WARP...';
        }
        if (outBox) {
            outBox.innerHTML = '<div style="padding:10px 12px;background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;font-size:0.8rem;color: var(--uniselv-text-muted);">Checking CSF outbound UDP ports, reconnecting WARP tunnel, and running live trace...</div>';
        }
        this.callApi('test_warp_csf_and_connect', {}, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || 'CSF + Tunnel Check';
            }
            const d = res?.data || res;
            this._lastWarpCsfCheck = d || null;
            this._renderWarpCsfCheckResult(document.getElementById('plt-warp-test-output'), d);
            const ok = Boolean(d?.success);
            if (ok) {
                UniselvNotify.success('CSF egress and WARP proxy tunnel verified working!');
                setTimeout(() => this.loadPlatformAdmin(), 400);
            } else {
                UniselvNotify.error(d?.error || 'CSF/WARP check failed — see details below.');
            }
        }, { timeoutMs: 45000 });
    },

    renderPortInventoryBox: function(mount, inv) {
        if (!mount) return;
        const mk = this._mkEl.bind(this);
        mount.replaceChildren();
        const data = inv || {};
        const summary = data.summary || {};
        const livePorts = data.live_ports || [];
        const pluginPorts = data.plugin_ports || [];
        const conflicts = data.conflicts || [];

        const box = mk('div', { style: 'background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:8px;padding:12px;' });
        const head = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;' });
        const badges = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;' });
        badges.append(
            mk('span', { class: 'uniselv-badge badge-outline' }, `Live Host Ports: ${summary.total_live_ports ?? livePorts.length}`),
            mk('span', { class: 'uniselv-badge badge-outline' }, `Plugin Reserved: ${summary.plugin_managed_ports ?? pluginPorts.length}`),
            mk('span', { class: 'uniselv-badge badge-outline' }, `Webuzo Panel: ${summary.webuzo_ports ?? 0}`),
            mk('span', { class: `uniselv-badge ${conflicts.length ? 'badge-critical' : 'badge-normal'}` },
                conflicts.length ? `CONFLICTS: ${conflicts.length}` : '0 Conflicts'
            )
        );
        const rescanBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', id: 'plt-rescan-ports-btn' }, '🔄 Rescan Server Ports');
        rescanBtn.onclick = () => this.refreshPortInventory(rescanBtn);
        badges.append(rescanBtn);
        head.append(
            mk('h6', { style: 'font-weight:700;margin:0;color: var(--uniselv-text-main);' }, '6. Port List (avoid conflicts)'),
            badges
        );
        box.append(head);

        if (conflicts.length) {
            const cAlert = mk('div', { class: 'uniselv-alert-box alert-danger', style: 'margin-bottom:10px;font-size:0.81rem;' });
            cAlert.append(mk('strong', {}, 'Port Conflicts Detected: '), conflicts.map(c => `Port ${c.port} (${c.plugin_label} vs ${c.live_process})`).join('; '));
            box.append(cAlert);
        }

        // Build unified list: all live listening ports + idle plugin-reserved ports not currently listening
        const livePortSet = new Set(livePorts.map(x => Number(x.port)));
        const rowsData = livePorts.map(lp => ({
            port: lp.port,
            proto: (lp.protocols || []).join(', ') || 'tcp',
            addr: (lp.addresses || []).join(', ') || '*',
            proc: lp.pid ? `${lp.process} (PID ${lp.pid})` : (lp.process || '-'),
            cat: lp.category || 'Other Service',
            plugin: lp.plugin_label || '-',
            status: lp.conflict ? 'CONFLICT' : 'LISTENING',
            isPlugin: Boolean(lp.managed_by_plugin),
            isWebuzoOrSys: ['Webuzo Panel', 'Web Server', 'Database / Cache', 'Mail / DNS', 'System / SSH'].includes(lp.category),
        }));
        pluginPorts.forEach(pp => {
            if (!livePortSet.has(Number(pp.port))) {
                rowsData.push({
                    port: pp.port,
                    proto: 'tcp (reserved)',
                    addr: '127.0.0.1',
                    proc: pp.installed === false ? 'Not installed' : 'Idle / On-demand',
                    cat: 'UNISELV Plugin',
                    plugin: `${pp.owner} · ${pp.service} (${pp.range})`,
                    status: pp.conflict ? 'CONFLICT' : 'RESERVED',
                    isPlugin: true,
                    isWebuzoOrSys: false,
                });
            }
        });
        rowsData.sort((a, b) => Number(a.port) - Number(b.port));

        const filterRow = mk('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;' });
        const qIn = mk('input', { type: 'text', placeholder: '🔍 Filter port, process, category, account...', class: 'uniselv-form-input', style: 'max-width:260px;font-size:0.78rem;padding:4px 10px;height:28px;' });
        const fAll = mk('button', { class: 'uniselv-btn btn-sm btn-primary', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `All (${rowsData.length})`);
        const fPlugin = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Plugin (${rowsData.filter(r => r.isPlugin).length})`);
        const fSys = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Webuzo & VPS (${rowsData.filter(r => r.isWebuzoOrSys).length})`);
        const fConf = mk('button', { class: 'uniselv-btn btn-sm btn-outline', type: 'button', style: 'font-size:0.72rem;padding:3px 8px;' }, `Conflicts (${conflicts.length})`);
        filterRow.append(qIn, fAll, fPlugin, fSys, fConf);
        box.append(filterRow);

        const wrap = mk('div', { class: 'uniselv-table-wrap', style: 'max-height:320px;overflow-y:auto;' });
        const tbl = mk('table', { class: 'uniselv-table' });
        const th = tbl.createTHead().insertRow();
        ['Port', 'Protocol', 'Bind Address', 'Process / PID', 'Category', 'Plugin Assignment', 'Status'].forEach(c => th.append(mk('th', {}, c)));
        const tb = tbl.createTBody();

        let curMode = 'all';
        const applyFilter = () => {
            const q = qIn.value.toLowerCase().trim();
            tb.querySelectorAll('tr').forEach(tr => {
                const hay = tr.dataset.hay || '';
                const matchQ = !q || hay.includes(q);
                let matchMode = true;
                if (curMode === 'plugin') matchMode = tr.dataset.plugin === '1';
                else if (curMode === 'sys') matchMode = tr.dataset.sys === '1';
                else if (curMode === 'conf') matchMode = tr.dataset.conf === '1';
                tr.style.display = (matchQ && matchMode) ? '' : 'none';
            });
        };
        qIn.oninput = applyFilter;
        const setBtnActive = (activeBtn) => {
            [fAll, fPlugin, fSys, fConf].forEach(b => { b.className = b === activeBtn ? 'uniselv-btn btn-sm btn-primary' : 'uniselv-btn btn-sm btn-outline'; });
        };
        fAll.onclick = () => { curMode = 'all'; setBtnActive(fAll); applyFilter(); };
        fPlugin.onclick = () => { curMode = 'plugin'; setBtnActive(fPlugin); applyFilter(); };
        fSys.onclick = () => { curMode = 'sys'; setBtnActive(fSys); applyFilter(); };
        fConf.onclick = () => { curMode = 'conf'; setBtnActive(fConf); applyFilter(); };

        rowsData.forEach(r => {
            const tr = tb.insertRow();
            tr.dataset.hay = `${r.port} ${r.proto} ${r.addr} ${r.proc} ${r.cat} ${r.plugin} ${r.status}`.toLowerCase();
            tr.dataset.plugin = r.isPlugin ? '1' : '0';
            tr.dataset.sys = r.isWebuzoOrSys ? '1' : '0';
            tr.dataset.conf = r.status === 'CONFLICT' ? '1' : '0';
            const stBadge = mk('span', { class: `uniselv-badge ${r.status === 'CONFLICT' ? 'badge-critical' : (r.status === 'LISTENING' ? 'badge-normal' : 'badge-outline')}` }, r.status);
            [r.port, r.proto, r.addr, r.proc, r.cat, r.plugin, stBadge].forEach(v => {
                const td = tr.insertCell();
                if (v instanceof Node) td.append(v);
                else td.textContent = String(v ?? '-');
            });
        });
        wrap.append(tbl);
        box.append(wrap);
        mount.append(box);
    },

    refreshPortInventory: function(btn) {
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Scanning...';
        }
        this.callApi('get_server_port_inventory', {}, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || '🔄 Rescan Server Ports';
            }
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Failed scanning server ports');
                return;
            }
            const mount = document.getElementById('plt-port-inventory-box');
            if (mount) this.renderPortInventoryBox(mount, d);
            UniselvNotify.success(`Port scan updated: ${d.summary?.total_live_ports ?? 0} live host port(s), ${d.summary?.conflict_count ?? 0} conflict(s).`);
        }, { timeoutMs: 25000 });
    },

    toggleUserWarpPermission: function(username, granted) {
        const permsMap = {};
        permsMap[username] = granted ? 1 : 0;
        this.callApi('save_user_warp_permissions', { permissions: JSON.stringify(permsMap) }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Failed updating user WARP permission');
            else {
                UniselvNotify.success(`WARP Proxy ${granted ? 'granted' : 'revoked'} for ${username}.`);
                this.loadPlatformAdmin();
            }
        }, { timeoutMs: 25000 });
    },

    bulkUserWarpPermissions: async function(grantAll) {
        const msg = grantAll ? 'Grant Cloudflare WARP Proxy access to ALL hosting accounts?' : 'Revoke Cloudflare WARP Proxy access from ALL hosting accounts?';
        if (!await UniselvModal.ask(msg)) return;
        this.callApi('get_warp_status', {}, (wErr, wRes) => {
            const wd = wRes?.data || wRes;
            const matrix = wd?.user_matrix || [];
            const permsMap = {};
            matrix.forEach(row => { permsMap[row.username] = grantAll ? 1 : 0; });
            this.callApi('save_user_warp_permissions', { permissions: JSON.stringify(permsMap) }, (err, res) => {
                const rd = res?.data || res;
                if (err || !rd?.success) UniselvNotify.error(err || rd?.error || 'Failed bulk updating WARP permissions');
                else {
                    UniselvNotify.success(`Updated WARP permissions for ${Object.keys(permsMap).length} accounts.`);
                    this.loadPlatformAdmin();
                }
            }, { timeoutMs: 35000 });
        });
    },

    runEnduserWarpTest: function(btn) {
        const outBoxes = [
            document.getElementById('eu-warp-test-output'),
            document.getElementById('eu-warp-test-output-dash')
        ].filter(Boolean);
        const origText = btn ? btn.textContent : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Testing WARP...';
        }
        outBoxes.forEach(outBox => {
            outBox.innerHTML = '<div style="padding:10px 12px;background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;font-size:0.8rem;color: var(--uniselv-text-muted);">Testing Cloudflare WARP SOCKS5 proxy under your account UID...</div>';
        });
        this.callApi('enduser_warp_test', {}, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.textContent = origText || '🧪 Run WARP Proxy Test';
            }
            const d = res?.data || res;
            const mk = this._mkEl.bind(this);
            const ok = Boolean(d?.success);
            outBoxes.forEach(outBox => {
                outBox.replaceChildren();
                const card = mk('div', { class: `uniselv-alert-box ${ok ? 'alert-success' : 'alert-danger'}` });
                card.append(
                    mk('div', { style: 'font-weight:700;margin-bottom:4px;' }, `WARP Proxy Test — ${ok ? 'PASSED' : 'FAILED'} (${d?.duration_sec || 0}s)`),
                    mk('pre', { style: 'background:#0f172a;color:#f8fafc;padding:8px;border-radius:6px;font-size:0.75rem;max-height:120px;overflow:auto;margin:0;' }, d?.output_snippet || d?.error || 'No output')
                );
                outBox.append(card);
            });
            if (ok) UniselvNotify.success(`WARP Proxy verified (warp=${d?.warp_state || 'on'}, IP ${d?.exit_ip || '-'})`);
            else UniselvNotify.error(`WARP test failed: ${d?.error || 'Permission or daemon error'}`);
        }, { timeoutMs: 30000 });
    },

    scanEnduserLogs: function() {
        this.callApi('scan_app_logs', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) UniselvNotify.error(err || d?.error || 'Could not scan logs');
            else {
                UniselvNotify.success(`Found ${(d.findings || []).length} log files.`);
                this.loadEnduserServices();
            }
        });
    },

    syncLaravelWorkers: function() {
        UniselvNotify.info('Scanning projects and auto-detecting workers...');
        this.callApi('sync_laravel_workers', { auto_prune: true }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Worker auto-detection failed');
                return;
            }
            const synced = d.synced_count ?? (d.synced || []).length;
            const pruned = d.pruned_count ?? (d.pruned || []).length;
            UniselvNotify.success(`Auto-detection complete: ${synced} active worker(s) synced, ${pruned} orphaned config(s) cleaned up.`);
            this.loadEnduserServices();
        }, { timeoutMs: 35000 });
    },

    runEnduserRedisAction: function(operation) {
        this.callApi('enduser_redis_action', { operation }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) return UniselvNotify.error(err || d?.error || `Redis ${operation} failed`);
            if (operation === 'test') {
                this._euRedisResult = d;
            } else {
                this._euRedisProvision = d.env_snippet ? { env_snippet: d.env_snippet } : null;
                UniselvNotify.success(`Redis ACL updated for ${d.redis_user || 'your account'}.`);
            }
            this.loadEnduserServices();
        }, { timeoutMs: 30000 });
    },

    killStuckCliTasks: function() {
        UniselvModal.confirm({
            title: 'Terminate Stuck Background CLI Processes?',
            message: 'This will safely terminate runaway or hanging CLI background tasks (artisan commands, queue workers, bash/python scripts) owned by your account. <strong>Web server processes (PHP-FPM, Apache/LiteSpeed) are strictly protected and will remain running uninterrupted.</strong>',
            icon: 'danger',
            confirmText: 'Kill Stuck CLI Tasks',
            isDanger: true,
            onConfirm: () => {
                UniselvNotify.info('Scanning and terminating stuck CLI processes...');
                this.callApi('kill_stuck_cli_processes', {}, (err, res) => {
                    const d = res?.data || res;
                    if (err || !d?.success) {
                        UniselvNotify.error(err || d?.error || 'Failed to terminate CLI tasks');
                    } else {
                        const count = d.killed_count || 0;
                        if (count > 0) {
                            UniselvNotify.success(`Successfully terminated ${count} stuck CLI process(es). Details: ${(d.killed_pids || []).join(', ')}`);
                        } else {
                            UniselvNotify.info('No runaway or stuck CLI processes were found.');
                        }
                        this.loadLiveProcesses();
                    }
                });
            }
        });
    },

    manageSchedulerCronDialog: function(disc, phpBranch, isEnduser) {
        const apps = disc || [];
        const appPath = apps[0]?.app_path || '';
        if (!appPath) {
            UniselvNotify.warning('No Laravel application directory detected yet. Once your project is created in your home folder, click here to manage its Webuzo Cron.');
            return;
        }

        this.callApi('manage_laravel_scheduler_cron', { operation: 'status', app_path: appPath, php_branch: phpBranch }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Failed to check scheduler cron status');
                return;
            }
            const isInstalled = !!d.is_installed;
            const cronLine = d.cron_line || `* * * * * /usr/local/apps/${phpBranch}/bin/php ${appPath}/artisan schedule:run > /dev/null 2>&1`;

            UniselvModal.confirm({
                title: 'Laravel Scheduler Webuzo Cron Manager',
                message: isInstalled
                    ? `<div style="text-align:left;">
                        <p style="margin:0 0 8px 0;">The Laravel scheduler is currently <strong>active</strong> in your Webuzo system crontab:</p>
                        <pre style="background:#0f172a;color:#86efac;padding:10px;border-radius:6px;font-size:0.76rem;overflow-x:auto;">${this.escapeHtml(cronLine)}</pre>
                        <p style="margin:8px 0 0 0;font-size:0.82rem;color: var(--uniselv-text-muted);">Click below to safely remove it from crontab.</p>
                       </div>`
                    : `<div style="text-align:left;">
                        <p style="margin:0 0 8px 0;">Install the 1-minute Laravel scheduler job directly into your Webuzo account crontab:</p>
                        <pre style="background:#0f172a;color:#f8fafc;padding:10px;border-radius:6px;font-size:0.76rem;overflow-x:auto;">${this.escapeHtml(cronLine)}</pre>
                        <p style="margin:8px 0 0 0;font-size:0.82rem;color: var(--uniselv-text-muted);">Runs safely as tenant user without terminal access.</p>
                       </div>`,
                icon: isInstalled ? 'warning' : 'info',
                confirmText: isInstalled ? 'Remove Cron Job' : 'Install into Webuzo Cron',
                isDanger: isInstalled,
                onConfirm: () => {
                    const nextOp = isInstalled ? 'remove' : 'install';
                    UniselvNotify.info(`${isInstalled ? 'Removing' : 'Installing'} scheduler cron...`);
                    this.callApi('manage_laravel_scheduler_cron', { operation: nextOp, app_path: appPath, php_branch: phpBranch }, (cErr, cRes) => {
                        const cd = cRes?.data || cRes;
                        if (cErr || !cd?.success) {
                            UniselvNotify.error(cErr || cd?.error || `Failed to ${nextOp} scheduler cron`);
                        } else {
                            UniselvNotify.success(cd.message || `Scheduler cron successfully ${nextOp}ed!`);
                            this.loadEnduserServices();
                        }
                    });
                }
            });
        });
    },

    manageReverbProxyDialog: function(disc) {
        const apps = disc || [];
        const domain = apps[0]?.domain || document.querySelector('.uniselv-brand-subtitle')?.textContent.match(/\(([^()]+\.[^()]+)\)/)?.[1];
        if (!domain) {
            UniselvNotify.warning('No active domain detected for Reverb WebSocket reverse proxy.');
            return;
        }
        this.callApi('manage_reverb_vhost_proxy', { operation: 'status', domain: domain }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Failed to inspect Apache VHost proxy status');
                return;
            }
            const isInstalled = !!d.is_installed;
            const port = Number(d.port) || 0;
            if (!isInstalled && !port) return UniselvNotify.warning('Enable a managed Reverb service for this account first.');
            UniselvModal.confirm({
                title: `Reverb Apache Reverse Proxy (${domain})`,
                message: isInstalled
                    ? `<div style="text-align:left;">
                        <p style="margin:0 0 8px 0;">A dedicated Apache reverse proxy include is currently <strong>active</strong> for domain <code>${this.escapeHtml(domain)}</code>:</p>
                        <pre style="background:#0f172a;color:#86efac;padding:10px;border-radius:6px;font-size:0.76rem;overflow-x:auto;">/var/webuzo-data/apache2/custom/domains/${this.escapeHtml(domain)}.conf\n\nWebSocket /app/ → 127.0.0.1:${port}</pre>
                        <p style="margin:8px 0 0 0;font-size:0.82rem;color: var(--uniselv-text-muted);">Click below to safely remove this proxy configuration and reload Apache.</p>
                       </div>`
                    : `<div style="text-align:left;">
                        <p style="margin:0 0 8px 0;">Automatically configure Apache reverse proxy for <code>${this.escapeHtml(domain)}</code>:</p>
                        <pre style="background:#0f172a;color:#f8fafc;padding:10px;border-radius:6px;font-size:0.76rem;overflow-x:auto;">Include /var/webuzo-data/apache2/custom/domains/${this.escapeHtml(domain)}.conf\nWebSocket /app/ → 127.0.0.1:${port}</pre>
                        <p style="margin:8px 0 0 0;font-size:0.82rem;color: var(--uniselv-text-muted);">This uses modular Apache include files without modifying your vhost files directly, performs an <code>apachectl configtest</code>, and reloads gracefully.</p>
                       </div>`,
                icon: isInstalled ? 'warning' : 'info',
                confirmText: isInstalled ? 'Remove Proxy Config' : 'Enable Reverse Proxy',
                isDanger: isInstalled,
                onConfirm: () => {
                    const nextOp = isInstalled ? 'remove' : 'install';
                    UniselvNotify.info(`${isInstalled ? 'Removing' : 'Enabling'} Reverb Apache proxy...`);
                    this.callApi('manage_reverb_vhost_proxy', { operation: nextOp, domain: domain }, (pErr, pRes) => {
                        const pd = pRes?.data || pRes;
                        if (pErr || !pd?.success) {
                            UniselvNotify.error(pErr || pd?.error || `Failed to ${nextOp} Reverb proxy`);
                        } else {
                            UniselvNotify.success(pd.message || `Reverb reverse proxy ${nextOp}ed successfully!`);
                            this.loadEnduserServices();
                        }
                    });
                }
            });
        });
    }
});
