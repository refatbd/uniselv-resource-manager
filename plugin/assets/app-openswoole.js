/* UNISELV Resource Manager: OpenSwoole governance and multi-PHP. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== OPENSWOOLE GOVERNANCE & MULTI-PHP AUTOMATION ====================

    loadOpenSwooleGovernance: function() {
        const host = document.getElementById('uniselv-openswoole-admin-body');
        if (!this.isAdmin || !host) return;
        host.textContent = 'Loading OpenSwoole multi-PHP & resource governance status...';
        this.callApi('openswoole_status', {}, (err, response) => {
            const data = response?.data || response;
            if (err || !data?.success) {
                host.textContent = `OpenSwoole governance unavailable: ${err || data?.error || 'Check agent status'}`;
                return;
            }
            const jobEl = document.getElementById('uniselv-openswoole-job');
            if (jobEl && !this.oswPolling) {
                const j = data.job;
                jobEl.textContent = j ? `Last OpenSwoole job: ${j.operation} (${j.version || 'all'}) — ${j.state}${j.error ? ': ' + j.error : ''}` : '';
            }
            host.replaceChildren();
            const settings = data.settings || {};

            const mk = (tag, attrs = {}, text = null) => {
                const el = document.createElement(tag);
                for (const [k, v] of Object.entries(attrs)) {
                    if (k === 'class') el.className = v;
                    else if (k === 'style') el.style.cssText = v;
                    else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
                }
                if (text !== null) el.textContent = String(text);
                return el;
            };

            // 1. Global Automation & Resource Directives Form
            const cfgBox = mk('div', { style: 'background:var(--uniselv-bg-subtle,#f8fafc);border:1px solid var(--uniselv-border,#e2e8f0);border-radius:10px;padding:14px;margin-bottom:16px;' });
            cfgBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 10px 0;' }, '1. Main Settings'));
            const grid = mk('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;align-items:end;' });

            const makeCheck = (id, label, checked) => {
                const wrap = mk('label', { style: 'display:flex;align-items:center;gap:8px;font-size:0.86rem;font-weight:600;cursor:pointer;padding:6px 0;' });
                const inp = mk('input', { type: 'checkbox', id });
                inp.checked = Boolean(checked);
                wrap.append(inp, document.createTextNode(label));
                return wrap;
            };
            const makeField = (id, label, type, value, opts = {}) => {
                const wrap = mk('div');
                wrap.append(mk('label', { for: id, style: 'display:block;font-size:0.78rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' }, label));
                if (type === 'select') {
                    const sel = mk('select', { id, class: 'uniselv-form-input', style: 'width:100%;' });
                    (opts.options || []).forEach(([val, txt]) => {
                        const o = mk('option', { value: val }, txt);
                        if (String(value) === String(val)) o.selected = true;
                        sel.append(o);
                    });
                    wrap.append(sel);
                } else {
                    const inp = mk('input', { id, type, class: 'uniselv-form-input', style: 'width:100%;', value: String(value ?? ''), ...(opts.min ? { min: opts.min } : {}), ...(opts.max ? { max: opts.max } : {}) });
                    wrap.append(inp);
                }
                return wrap;
            };

            grid.append(
                makeCheck('osw-auto-new-php', 'Auto-enable on new PHP versions', settings.openswoole_auto_install_new_php === '1'),
                makeCheck('osw-strict-cgroup', 'Strict cgroups v2 slice containment', settings.openswoole_strict_cgroup === '1'),
                makeCheck('osw-enable-coroutine', 'Enable OpenSwoole coroutines', settings.openswoole_enable_coroutine !== '0'),
                makeCheck('osw-preemptive', 'Preemptive coroutine scheduler', settings.openswoole_preemptive_scheduler === '1'),
                makeField('osw-enforce-mode', 'Resource enforcement mode', 'select', settings.openswoole_enforcement_mode || 'enforce', {
                    options: [['enforce', 'Enforce (Cap workers & block disabled)'], ['monitor', 'Monitor & alert only']]
                }),
                makeField('osw-worker-rss', 'Estimated RAM per worker (MiB)', 'number', settings.openswoole_worker_rss_mib || '128', { min: 64, max: 512 }),
                makeField('osw-global-max', 'Global max workers cap', 'number', settings.openswoole_global_max_workers || '4', { min: 1, max: 64 }),
                makeField('osw-sock-buf', 'Unix socket buffer (bytes)', 'number', settings.openswoole_unixsock_buffer_size || '8388608', { min: 1048576, max: 67108864 })
            );
            const saveBtn = mk('button', { class: 'uniselv-btn btn-primary', type: 'button' }, 'Save OpenSwoole Settings');
            saveBtn.onclick = () => this.saveOpenSwooleSettings();
            const btnWrap = mk('div');
            btnWrap.append(saveBtn);
            grid.append(btnWrap);
            cfgBox.append(grid);
            host.append(cfgBox);

            // helper table builder
            const buildTable = (title, cols, rows) => {
                const sec = mk('div', { style: 'margin-bottom:16px;' });
                sec.append(mk('h6', { style: 'font-weight:700;margin:0 0 8px 0;' }, title));
                const wrap = mk('div', { class: 'uniselv-table-wrap' });
                const tbl = mk('table', { class: 'uniselv-table' });
                const trHead = tbl.createTHead().insertRow();
                cols.forEach(c => trHead.append(mk('th', { scope: 'col' }, c)));
                const tbody = tbl.createTBody();
                if (!rows.length) {
                    const td = tbody.insertRow().insertCell();
                    td.colSpan = cols.length;
                    td.style.color = 'var(--uniselv-text-muted)';
                    td.textContent = 'No entries found.';
                } else {
                    rows.forEach(cells => {
                        const r = tbody.insertRow();
                        cells.forEach(c => {
                            const td = r.insertCell();
                            if (c instanceof Node) td.append(c);
                            else td.textContent = String(c ?? '');
                        });
                    });
                }
                wrap.append(tbl);
                sec.append(wrap);
                host.append(sec);
            };

            // 2. Live Verification, Diagnostics & Launch Command Console
            const accountsList = data.accounts || [];
            const phpEntries = Object.entries(data.php_versions || {});
            const testBox = mk('div', { id: 'osw-console-box', style: 'background:var(--uniselv-bg-subtle,#f8fafc);border:1px solid var(--uniselv-border,#e2e8f0);border-radius:10px;padding:14px;margin-bottom:16px;' });
            testBox.append(mk('h6', { style: 'font-weight:700;margin:0 0 8px 0;' }, '2. Test & Launch Command'));
            testBox.append(mk('p', { style: 'font-size:0.83rem;color: var(--uniselv-text-muted);margin:0 0 12px 0;' }, 'Check that OpenSwoole is ready, run a safe test inside one account, or get a ready-made start command.'));

            const ctrlRow = mk('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px;' });
            const accWrap = mk('div', { style: 'min-width:210px;flex:1;' });
            accWrap.append(mk('label', { for: 'osw-test-account', style: 'display:block;font-size:0.78rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' }, 'Target Account (for Self-Test & Command)'));
            const accSel = mk('select', { id: 'osw-test-account', class: 'uniselv-form-input', style: 'width:100%;' });
            const preferredAcc = this._oswSelectedAccount
                || (accountsList.find(a => a.allowed) || accountsList[0] || {}).username
                || '';
            accountsList.forEach(a => {
                const label = `${a.username} (${a.plan_name}: ${a.allowed ? `${a.max_workers}w / ${a.max_task_workers}t` : 'Blocked'})`;
                const o = mk('option', { value: a.username }, label);
                if (a.username === preferredAcc) o.selected = true;
                accSel.append(o);
            });
            if (!accountsList.length) {
                accSel.append(mk('option', { value: '' }, 'No hosted accounts found'));
            }
            accWrap.append(accSel);

            const phpWrap = mk('div', { style: 'min-width:170px;' });
            phpWrap.append(mk('label', { for: 'osw-test-php', style: 'display:block;font-size:0.78rem;font-weight:600;color: var(--uniselv-text-muted);margin-bottom:4px;' }, 'PHP Branch'));
            const phpSel = mk('select', { id: 'osw-test-php', class: 'uniselv-form-input', style: 'width:100%;' });
            const loadedPhp = phpEntries.filter(([, m]) => m.loaded).map(([v]) => v);
            const preferredPhp = (this._oswSelectedPhp && (data.php_versions || {})[this._oswSelectedPhp])
                ? this._oswSelectedPhp
                : (loadedPhp[loadedPhp.length - 1] || (phpEntries[0] && phpEntries[0][0]) || 'php84');
            phpEntries.forEach(([v, m]) => {
                const o = mk('option', { value: v }, `${v} (${m.loaded ? 'Loaded' : m.status})`);
                if (v === preferredPhp) o.selected = true;
                phpSel.append(o);
            });
            if (!phpEntries.length) {
                phpSel.append(mk('option', { value: 'php84' }, 'php84'));
            }
            phpWrap.append(phpSel);

            const diagInlineBtn = mk('button', { id: 'osw-inline-diag-btn', class: 'uniselv-btn btn-outline', type: 'button' }, 'Check PHP & Build Readiness');
            diagInlineBtn.onclick = () => this.runOpenSwooleDiagnostics();
            const selfTestBtn = mk('button', { id: 'osw-selftest-btn', class: 'uniselv-btn btn-primary', type: 'button' }, 'Run Live Self-Test');
            selfTestBtn.onclick = () => this.runOpenSwooleSelfTest();

            ctrlRow.append(accWrap, phpWrap, diagInlineBtn, selfTestBtn);
            testBox.append(ctrlRow);

            const cmdCard = mk('div', { style: 'background:#0f172a;color:#e2e8f0;border-radius:8px;padding:12px;margin-bottom:12px;' });
            const cmdHeader = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;' });
            cmdHeader.append(mk('span', { style: 'font-size:0.76rem;font-weight:700;color: var(--uniselv-text-subtle);text-transform:uppercase;' }, 'Account-Aligned Launch Command & Server->set() Snippet'));
            const copyCmdBtn = mk('button', { class: 'uniselv-btn btn-sm', type: 'button', style: 'background:#1e293b;color:#f8fafc;border:1px solid #475569;padding:4px 10px;border-radius:6px;cursor:pointer;' }, 'Copy Command');
            cmdHeader.append(copyCmdBtn);
            const cmdPre = mk('pre', { id: 'osw-cmd-preview', style: 'margin:0;white-space:pre-wrap;word-break:break-word;font-family:monospace;font-size:0.8rem;line-height:1.45;color:#f8fafc;' });
            cmdCard.append(cmdHeader, cmdPre);
            testBox.append(cmdCard);

            const updateLaunchPreview = () => {
                const chosenAcc = accountsList.find(a => a.username === accSel.value) || accountsList[0];
                const chosenPhp = phpSel.value || 'php84';
                this._oswSelectedAccount = chosenAcc ? chosenAcc.username : '';
                this._oswSelectedPhp = chosenPhp;
                if (!chosenAcc) {
                    cmdPre.textContent = 'No account selected.';
                    return;
                }
                const phpBin = `/usr/local/apps/${chosenPhp}/bin/php`;
                const w = chosenAcc.allowed ? chosenAcc.max_workers : 0;
                const tw = chosenAcc.allowed ? chosenAcc.max_task_workers : 0;
                const maxReq = chosenAcc.max_requests || 1000;
                const memMb = chosenAcc.mem_max_mib || 512;
                const slice = chosenAcc.expected_slice || `golden-${chosenAcc.uid}.slice`;
                if (!chosenAcc.allowed || w < 1) {
                    cmdPre.textContent = `# OpenSwoole is currently BLOCKED for ${chosenAcc.username} (${chosenAcc.plan_name}).\n# Enable Access via Account Override or Plan Policy above to generate an active launch command.`;
                } else {
                    cmdPre.textContent =
                        `# Slice: ${slice} | Plan: ${chosenAcc.plan_name} | Memory Cap: ${memMb} MiB\n` +
                        `${phpBin} artisan octane:start --server=openswoole --host=127.0.0.1 --port=8000 --workers=${w} --task-workers=${tw} --max-requests=${maxReq}\n` +
                        `# Raw OpenSwoole\\HTTP\\Server->set([...]):\n` +
                        `$server->set(['worker_num' => ${w}, 'task_worker_num' => ${tw}, 'max_request' => ${maxReq}]);`;
                }
            };
            accSel.onchange = updateLaunchPreview;
            phpSel.onchange = updateLaunchPreview;
            copyCmdBtn.onclick = () => {
                const txt = cmdPre.textContent || '';
                if (!txt) return;
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(txt).then(
                        () => UniselvNotify.success('Launch command copied to clipboard.'),
                        () => UniselvNotify.info('Copy selected command manually from preview box.')
                    );
                } else {
                    UniselvNotify.info('Clipboard API unavailable; copy command from preview box.');
                }
            };
            updateLaunchPreview();

            const diagOut = mk('div', { id: 'osw-diag-output', style: 'margin-bottom:10px;' });
            const selfOut = mk('div', { id: 'osw-selftest-output' });
            testBox.append(diagOut, selfOut);
            host.append(testBox);
            if (this._lastOswDiagnostics) this._renderOpenSwooleDiagnostics(this._lastOswDiagnostics);
            if (this._lastOswSelfTest) this._renderOpenSwooleSelfTest(this._lastOswSelfTest);

            // 3. Installed PHP Versions Matrix
            buildTable(
                '3. PHP Versions with OpenSwoole',
                ['PHP Branch', 'PHP Version', 'Target PECL', 'Status / Loaded', 'Real extension_dir', 'Actions'],
                phpEntries.map(([ver, m]) => {
                    const badge = mk('span', { class: `uniselv-badge ${m.status === 'active' || m.status === 'active_manual' ? 'badge-normal' : (m.status === 'disabled' ? 'badge-warning' : 'badge-critical')}` },
                        m.loaded ? `Active (${m.openswoole_version || 'loaded'})` : m.status);
                    if (m.last_error && !m.loaded) {
                        badge.title = m.last_error;
                    }
                    const actWrap = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;' });
                    if (m.compatible_versions && m.compatible_versions.length) {
                        if (m.status === 'active' || m.status === 'active_manual') {
                            const bDis = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Disable');
                            bDis.onclick = () => this.triggerOpenSwoolePhpAction('disable', ver);
                            const bReb = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Rebuild');
                            bReb.onclick = () => this.triggerOpenSwoolePhpAction('rebuild', ver);
                            actWrap.append(bDis, bReb);
                        } else {
                            const bEn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', type: 'button' }, m.so_exists ? 'Enable' : 'Compile & Enable');
                            bEn.onclick = () => this.triggerOpenSwoolePhpAction(m.so_exists ? 'enable' : 'install', ver);
                            actWrap.append(bEn);
                        }
                    } else {
                        actWrap.textContent = 'Unsupported PHP';
                    }
                    return [ver, m.php_version || '-', m.recommended_release || '-', badge, m.extension_dir || '-', actWrap];
                })
            );

            // 4. Per-Plan OpenSwoole Resource Policies
            buildTable(
                '4. Limits per Plan',
                ['Plan', 'Plan Limits (CPU / RAM / Tasks)', 'Auto Workers', 'Allow OpenSwoole', 'Overrides (Workers / Tasks)', 'Save'],
                (data.plans || []).map(pl => {
                    const allowSel = mk('select', { class: 'uniselv-form-input', style: 'min-width:105px;' });
                    [['1', 'Allowed'], ['0', 'Disabled']].forEach(([v, t]) => {
                        const o = mk('option', { value: v }, t);
                        if ((pl.allowed ? '1' : '0') === v) o.selected = true;
                        allowSel.append(o);
                    });
                    const ovInp = mk('input', { type: 'number', min: '0', max: '64', class: 'uniselv-form-input', style: 'width:68px;', value: String(pl.max_workers_override || 0), title: 'Max Workers (0 = Auto)' });
                    const taskOvInp = mk('input', { type: 'number', min: '-1', max: '64', class: 'uniselv-form-input', style: 'width:68px;', value: String(pl.max_task_workers_override ?? -1), title: 'Max Task Workers (-1 = Auto)' });
                    const ovWrap = mk('div', { style: 'display:flex;gap:6px;align-items:center;' });
                    ovWrap.append(ovInp, taskOvInp);
                    const savePl = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Apply');
                    savePl.onclick = () => this.saveOpenSwoolePolicy('plan', pl.plan_name, allowSel.value, ovInp.value, taskOvInp.value);
                    return [
                        pl.plan_name,
                        `${pl.cpuquota}% / ${pl.mem_max_mib} MiB / ${pl.maxtask}`,
                        `${pl.auto_calculated_workers} (task: ${pl.max_task_workers})`,
                        allowSel,
                        ovWrap,
                        savePl
                    ];
                })
            );

            // 5. Per-Account Effective Limits & Active Processes
            buildTable(
                '5. Limits per Account & Live Activity',
                ['Account (Plan)', 'Assigned Slice', 'Budget (Workers / Tasks)', 'Live (Workers / RSS)', 'Account Override (Access / W / T)', 'Actions'],
                (data.accounts || []).map(acc => {
                    const allowSel = mk('select', { class: 'uniselv-form-input', style: 'min-width:115px;' });
                    [['-1', 'Inherit Plan'], ['1', 'Force Allow'], ['0', 'Block']].forEach(([v, t]) => {
                        const o = mk('option', { value: v }, t);
                        if (String(acc.override_allowed) === v) o.selected = true;
                        allowSel.append(o);
                    });
                    const ovInp = mk('input', { type: 'number', min: '0', max: '64', class: 'uniselv-form-input', style: 'width:64px;', value: String(acc.override_max_workers || 0), title: 'Workers Override (0 = Inherit/Auto)' });
                    const taskOvInp = mk('input', { type: 'number', min: '-1', max: '64', class: 'uniselv-form-input', style: 'width:64px;', value: String(acc.override_max_task_workers ?? -1), title: 'Task Workers Override (-1 = Inherit/Auto)' });
                    const ovWrap = mk('div', { style: 'display:flex;gap:6px;align-items:center;' });
                    ovWrap.append(allowSel, ovInp, taskOvInp);
                    const actWrap = mk('div', { style: 'display:flex;gap:6px;align-items:center;' });
                    const saveAcc = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Save');
                    saveAcc.onclick = () => this.saveOpenSwoolePolicy('account', acc.username, allowSel.value, ovInp.value, taskOvInp.value);
                    const testUseBtn = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button', title: 'Select this account in Test & Launch Command console' }, 'Test/Cmd');
                    testUseBtn.onclick = () => {
                        this._oswSelectedAccount = acc.username;
                        accSel.value = acc.username;
                        updateLaunchPreview();
                        testBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    };
                    actWrap.append(saveAcc, testUseBtn);
                    const liveText = acc.active_process_count
                        ? `${acc.active_worker_count}w / ${acc.active_rss_mib} MiB` + (acc.escaped_count ? ` (${acc.escaped_count} escaped!)` : '')
                        : 'Idle';
                    return [
                        `${acc.username} (${acc.plan_name})`,
                        acc.expected_slice,
                        acc.allowed ? `${acc.max_workers}w / ${acc.max_task_workers}t (${acc.policy_source})` : `Blocked (${acc.policy_source})`,
                        liveText,
                        ovWrap,
                        actWrap
                    ];
                })
            );

            // 6. Running OpenSwoole Processes
            buildTable(
                '6. Running OpenSwoole Processes',
                ['PID', 'Account', 'PHP', 'Role', 'RSS', 'Cgroup Containment', 'Command', 'Action'],
                (data.live_processes || []).map(p => {
                    const cgBadge = mk('span', { class: `uniselv-badge ${p.contained ? 'badge-normal' : 'badge-critical'}` }, p.contained ? 'Contained' : 'Outside Slice!');
                    const stopBtn = mk('button', { class: 'uniselv-btn btn-danger btn-sm', type: 'button' }, 'Stop');
                    stopBtn.onclick = () => this.stopOpenSwoolePid(p.uid, p.pid);
                    return [
                        String(p.pid),
                        p.username,
                        p.php_version || '-',
                        p.role,
                        `${Math.round((p.rss_bytes || 0) / (1024 * 1024))} MiB`,
                        cgBadge,
                        p.cmdline || p.comm,
                        stopBtn
                    ];
                })
            );

            // 7. Recent OpenSwoole Events
            const fmtTs = (ts) => {
                const n = Number(ts);
                return Number.isFinite(n) && n > 1000000000 ? new Date(n * 1000).toLocaleString() : String(ts || '-');
            };
            const fmtDetails = (det) => {
                if (!det) return '-';
                if (typeof det === 'string') return det;
                if (typeof det === 'object') {
                    const parts = Object.entries(det).map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : v}`);
                    return parts.length ? parts.join(' · ') : '-';
                }
                return String(det);
            };
            buildTable(
                '7. Recent OpenSwoole Events',
                ['Time', 'Event', 'Account', 'Details'],
                (data.audit_logs || []).map(ev => [
                    fmtTs(ev.timestamp),
                    ev.action || '-',
                    ev.target_account || ev.username || '-',
                    fmtDetails(ev.details)
                ])
            );
        }, { timeoutMs: 20000 });
    },

    saveOpenSwooleSettings: function() {
        const payload = {
            openswoole_auto_install_new_php: document.getElementById('osw-auto-new-php')?.checked ? '1' : '0',
            openswoole_strict_cgroup: document.getElementById('osw-strict-cgroup')?.checked ? '1' : '0',
            openswoole_enable_coroutine: document.getElementById('osw-enable-coroutine')?.checked ? '1' : '0',
            openswoole_preemptive_scheduler: document.getElementById('osw-preemptive')?.checked ? '1' : '0',
            openswoole_enforcement_mode: document.getElementById('osw-enforce-mode')?.value || 'enforce',
            openswoole_worker_rss_mib: document.getElementById('osw-worker-rss')?.value || '128',
            openswoole_global_max_workers: document.getElementById('osw-global-max')?.value || '4',
            openswoole_unixsock_buffer_size: document.getElementById('osw-sock-buf')?.value || '8388608'
        };
        this.callApi('openswoole_save_settings', payload, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(`Failed saving OpenSwoole settings: ${err || d?.error || 'Unknown error'}`);
                return;
            }
            const synced = (d.ini_sync?.updated || []).join(', ');
            UniselvNotify.success(synced ? `OpenSwoole settings saved & synced to: ${synced}` : 'OpenSwoole settings saved.');
            this.loadOpenSwooleGovernance();
        }, { timeoutMs: 25000 });
    },

    triggerOpenSwoolePhpAction: function(operation, version = '') {
        if (this.oswPolling) {
            UniselvNotify.warning('An OpenSwoole build/provisioning job is already in progress.');
            return;
        }
        this.callApi('openswoole_php_action', { operation, version }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(d?.error || err || 'Failed triggering OpenSwoole operation');
                return;
            }
            if (!d.queued) {
                UniselvNotify.success(`OpenSwoole ${operation} applied to ${version}.`);
                this.loadOpenSwooleGovernance();
                return;
            }
            this.oswPolling = true;
            const jobEl = document.getElementById('uniselv-openswoole-job');
            if (jobEl) jobEl.textContent = `Running: ${operation} (${version || 'all PHP versions'})... compiling in isolated build slice.`;
            let attempts = 160;
            const poll = () => {
                this.callApi('openswoole_status', {}, (pErr, pRes) => {
                    const st = pRes?.data || pRes;
                    const job = st?.job;
                    if (!pErr && job && job.id === d.jobId && job.state !== 'running') {
                        this.oswPolling = false;
                        if (job.state === 'completed') {
                            UniselvNotify.success(`OpenSwoole ${operation} (${version || 'all'}) completed.`);
                        } else {
                            UniselvNotify.error(job.error || `OpenSwoole ${operation} failed.`);
                        }
                        this.loadOpenSwooleGovernance();
                        return;
                    }
                    if (--attempts > 0) {
                        setTimeout(poll, 3000);
                    } else {
                        this.oswPolling = false;
                        if (jobEl) jobEl.textContent = 'OpenSwoole job is still compiling in background; click Refresh shortly.';
                    }
                }, { timeoutMs: 15000 });
            };
            setTimeout(poll, 2000);
        }, { timeoutMs: 20000 });
    },

    saveOpenSwoolePolicy: function(scope, target, allowed, maxWorkersOverride, maxTaskWorkersOverride) {
        this.callApi('openswoole_save_policy', {
            scope,
            target,
            allowed,
            max_workers_override: maxWorkersOverride || '0',
            max_task_workers_override: maxTaskWorkersOverride ?? '-1'
        }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(`Failed saving OpenSwoole policy: ${err || d?.error}`);
                return;
            }
            UniselvNotify.success(`Updated OpenSwoole ${scope} policy for ${target}.`);
            this.loadOpenSwooleGovernance();
        });
    },

    runOpenSwooleDiagnostics: function() {
        const out = document.getElementById('osw-diag-output');
        if (out) {
            out.textContent = 'Running multi-PHP OpenSwoole readiness & compiler toolchain check...';
        }
        this.callApi('openswoole_diagnostics', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                const msg = err || d?.error || 'Diagnostics failed';
                if (out) out.textContent = `Diagnostics error: ${msg}`;
                UniselvNotify.error(msg);
                return;
            }
            this._lastOswDiagnostics = d;
            this._renderOpenSwooleDiagnostics(d);
            if (d.all_passed) {
                UniselvNotify.success('All PHP branches, INI directives, and build toolchain checks passed.');
            } else {
                UniselvNotify.warning('Some PHP branches or readiness checks require attention.');
            }
        }, { timeoutMs: 25000 });
    },

    _renderOpenSwooleDiagnostics: function(d) {
        const out = document.getElementById('osw-diag-output');
        if (!out || !d) return;
        out.replaceChildren();
        const mk = (tag, attrs = {}, text = null) => {
            const el = document.createElement(tag);
            for (const [k, v] of Object.entries(attrs)) {
                if (k === 'class') el.className = v;
                else if (k === 'style') el.style.cssText = v;
                else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
            }
            if (text !== null) el.textContent = String(text);
            return el;
        };

        const box = mk('div', { class: `uniselv-alert-box ${d.all_passed ? 'alert-success' : 'alert-warning'}` });
        const head = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;' });
        const checkedN = Number(d.checked_at);
        const checkedLabel = Number.isFinite(checkedN) && checkedN > 1000000000 ? new Date(checkedN * 1000).toLocaleString() : (d.checked_at || '');
        head.append(
            mk('strong', { style: 'color: var(--uniselv-text-main);font-size:0.9rem;' }, `PHP & Build Readiness Check${checkedLabel ? ` (${checkedLabel})` : ''}`),
            mk('span', { class: `uniselv-badge ${d.all_passed ? 'badge-normal' : 'badge-warning'}` }, d.all_passed ? 'ALL CHECKS PASSED' : 'ATTENTION NEEDED')
        );
        box.append(head);

        const tools = d.toolchain || {};
        const toolLine = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;font-size:0.78rem;' });
        toolLine.append(mk('span', { style: 'font-weight:600;color: var(--uniselv-text-muted);align-self:center;' }, 'Toolchain & Policy:'));
        Object.entries(tools).forEach(([name, ok]) => {
            toolLine.append(mk('span', { class: `uniselv-badge ${ok ? 'badge-normal' : 'badge-critical'}` }, `${name}: ${ok ? 'OK' : 'Missing'}`));
        });
        toolLine.append(mk('span', { class: `uniselv-badge ${d.policy_manifest_ok ? 'badge-normal' : 'badge-critical'}`, title: d.policy_manifest_path || '' }, `Policy JSON: ${d.policy_manifest_ok ? 'OK' : 'Missing'}`));

        const missingTools = Object.entries(tools).filter(([_, ok]) => !ok);
        if (missingTools.length > 0 && this.isAdmin) {
            const instBtn = mk('button', { class: 'uniselv-btn btn-primary btn-sm', style: 'padding:2px 8px;font-size:0.75rem;margin-left:auto;' }, '🛠️ Install Missing Build Dependencies Now');
            instBtn.onclick = () => {
                UniselvModal.confirm({
                    title: 'Install Missing OS Build Dependencies?',
                    message: `The server is missing build tools (<strong>${missingTools.map(([n]) => n).join(', ')}</strong>). This will run an automated package manager update and install required compilers and header packages.`,
                    icon: 'warning',
                    confirmText: 'Install Dependencies',
                    onConfirm: () => {
                        UniselvNotify.info('Starting background installation of build dependencies...');
                        this.callApi('install_build_dependencies', { target: 'toolchain' }, (iErr, iRes) => {
                            const id = iRes?.data || iRes;
                            if (iErr || !id?.success) {
                                UniselvNotify.error(iErr || id?.error || 'Failed to start build dependency installation');
                            } else {
                                UniselvNotify.success(id.message || 'Build dependency installation started in background.');
                                if (this.isAdmin) setTimeout(() => this.runOpenSwooleDiagnostics(), 4000);
                            }
                        });
                    }
                });
            };
            toolLine.append(instBtn);
        }
        box.append(toolLine);

        const wrap = mk('div', { class: 'uniselv-table-wrap' });
        const tbl = mk('table', { class: 'uniselv-table' });
        const thRow = tbl.createTHead().insertRow();
        ['Branch', 'PHP / Ext', '.so Present', 'openswoole.ini', 'CLI Startup', 'FPM Guard', 'Result'].forEach(c => thRow.append(mk('th', { scope: 'col' }, c)));
        const tbody = tbl.createTBody();
        (d.php_checks || []).forEach(c => {
            const tr = tbody.insertRow();
            [
                c.version,
                `${c.php_version || '-'} (${c.openswoole_version || c.status})`,
                c.so_exists ? 'Yes' : 'No',
                c.ini_exists ? (c.ini_synced ? 'Synced' : 'Out-of-sync') : 'Missing',
                c.startup_ok ? 'OK' : (c.error || 'Fail'),
                c.fpm_isolated_active ? 'Yes' : 'No',
                mk('span', { class: `uniselv-badge ${c.passed ? 'badge-normal' : (c.status === 'unsupported' ? 'badge-warning' : 'badge-critical')}` }, c.passed ? 'PASS' : c.status)
            ].forEach(val => {
                const td = tr.insertCell();
                if (val instanceof Node) td.append(val);
                else td.textContent = String(val ?? '-');
            });
        });
        wrap.append(tbl);
        box.append(wrap);
        out.append(box);
    },

    runOpenSwooleSelfTest: function() {
        const username = document.getElementById('osw-test-account')?.value || this._oswSelectedAccount || '';
        const phpVersion = document.getElementById('osw-test-php')?.value || this._oswSelectedPhp || 'php84';
        if (!username) {
            UniselvNotify.warning('Select a target hosted account before running the live self-test.');
            return;
        }
        const btn = document.getElementById('osw-selftest-btn');
        const out = document.getElementById('osw-selftest-output');
        if (btn) btn.disabled = true;
        if (out) {
            out.textContent = `Running live OpenSwoole cgroup v2 & worker-cap self-test for ${username} (${phpVersion})...`;
        }
        this.callApi('openswoole_selftest', { username, php_version: phpVersion }, (err, res) => {
            if (btn) btn.disabled = false;
            const d = res?.data || res;
            if (err || !d?.success) {
                const msg = err || d?.error || 'Live self-test failed';
                if (out) out.textContent = `Live self-test error: ${msg}`;
                UniselvNotify.error(msg);
                return;
            }
            this._lastOswSelfTest = d;
            if (d.all_passed) {
                UniselvNotify.success(`OpenSwoole live self-test PASSED for ${d.username} (${d.elapsed_ms || 0} ms).`);
            } else {
                UniselvNotify.error(`OpenSwoole live self-test detected failures for ${d.username}.`);
            }
            this.loadOpenSwooleGovernance();
        }, { timeoutMs: 40000 });
    },

    _renderOpenSwooleSelfTest: function(d) {
        const out = document.getElementById('osw-selftest-output');
        if (!out || !d) return;
        out.replaceChildren();
        const mk = (tag, attrs = {}, text = null) => {
            const el = document.createElement(tag);
            for (const [k, v] of Object.entries(attrs)) {
                if (k === 'class') el.className = v;
                else if (k === 'style') el.style.cssText = v;
                else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
            }
            if (text !== null) el.textContent = String(text);
            return el;
        };

        const box = mk('div', { class: `uniselv-alert-box ${d.all_passed ? 'alert-success' : 'alert-danger'}` });
        const head = mk('div', { style: 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;' });
        head.append(
            mk('strong', { style: 'color: var(--uniselv-text-main);font-size:0.9rem;' }, `Live E2E Self-Test: ${d.username} (UID ${d.uid}, ${d.plan_name}, ${d.php_version}) · ${d.elapsed_ms || 0} ms`),
            mk('span', { class: `uniselv-badge ${d.all_passed ? 'badge-normal' : 'badge-critical'}` }, d.all_passed ? 'PASSED' : 'FAILED')
        );
        box.append(head);

        const list = mk('div', { style: 'display:flex;flex-direction:column;gap:6px;' });
        (d.steps || []).forEach(st => {
            const row = mk('div', { style: 'display:flex;gap:8px;align-items:flex-start;font-size:0.83rem;background: var(--uniselv-bg-card);border: 1px solid var(--uniselv-border);border-radius:6px;padding:8px 10px;' });
            row.append(
                mk('span', { class: `uniselv-badge ${st.passed ? 'badge-normal' : 'badge-critical'}`, style: 'flex-shrink:0;' }, st.passed ? 'PASS' : 'FAIL'),
                mk('div', {}, `${st.label}: ${st.detail || ''}`)
            );
            list.append(row);
        });
        box.append(list);
        out.append(box);
    },

    enforceOpenSwooleNow: function() {
        this.callApi('openswoole_enforce', { mode: 'reconcile' }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(`Enforcement pass failed: ${err || d?.error}`);
                return;
            }
            UniselvNotify.success(`Checked ${d.scanned || 0} OpenSwoole processes (${d.contained_moves || 0} contained, ${(d.terminated_pids || []).length} stopped).`);
            this.loadOpenSwooleGovernance();
        });
    },

    stopOpenSwoolePid: function(uid, pid) {
        this.callApi('openswoole_enforce', { mode: 'stop_pid', uid, pid }, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(d?.error || d?.message || 'Failed stopping PID');
                return;
            }
            UniselvNotify.success(`Stopped OpenSwoole PID ${pid}.`);
            this.loadOpenSwooleGovernance();
        });
    },

    loadEnduserOpenSwoole: function() {
        const host = document.getElementById('uniselv-enduser-openswoole-body');
        if (!host) return;
        host.textContent = 'Loading your OpenSwoole resource limits...';
        this.callApi('openswoole_status', {}, (err, res) => {
            const d = res?.data || res;
            if (err || !d?.success) {
                host.textContent = 'OpenSwoole budget information unavailable.';
                return;
            }
            const pol = d.policy || {};
            const g = d.guidance || {};
            host.replaceChildren();

            const summary = document.createElement('div');
            summary.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px;';
            const card = (lbl, val) => {
                const box = document.createElement('div');
                box.style.cssText = 'background: var(--uniselv-bg-subtle);border: 1px solid var(--uniselv-border);border-radius:8px;padding:10px 12px;';
                const l = document.createElement('div');
                l.style.cssText = 'font-size:0.75rem;color: var(--uniselv-text-muted);text-transform:uppercase;font-weight:600;';
                l.textContent = lbl;
                const v = document.createElement('div');
                v.style.cssText = 'font-size:1rem;font-weight:700;color: var(--uniselv-text-main);margin-top:2px;';
                v.textContent = val;
                box.append(l, v);
                return box;
            };
            summary.append(
                card('OpenSwoole Access', pol.allowed ? 'Enabled' : 'Disabled on Plan'),
                card('Max Workers', pol.allowed ? `${pol.max_workers} Workers` : '0'),
                card('Max Task Workers', pol.allowed ? `${pol.max_task_workers} Tasks` : '0'),
                card('Active PHP Builds', (g.active_php_versions || []).join(', ') || 'None')
            );
            host.append(summary);

            if (pol.allowed && g.recommended_octane_command) {
                const cmdRow = this._mkCodeCopyBox(g.recommended_octane_command, 'Copy Octane Command');
                if (g.assigned_octane_port) {
                    const pBadge = document.createElement('div');
                    pBadge.style.cssText = 'font-size:0.78rem;color: var(--uniselv-text-muted);margin-bottom:6px;';
                    pBadge.textContent = `Assigned Dedicated Octane Port: ${g.assigned_octane_port}`;
                    host.append(pBadge);
                }
                host.append(cmdRow);
            }

            const procs = d.live_processes || [];
            const note = document.createElement('div');
            note.style.cssText = 'font-size:0.84rem;color: var(--uniselv-text-muted);';
            note.textContent = procs.length
                ? `Currently running ${procs.length} OpenSwoole processes inside ${pol.expected_slice}.`
                : 'No active OpenSwoole server processes running for this account.';
            host.append(note);
        }, { timeoutMs: 15000 });
    },

});
