/* UNISELV Resource Manager: WebSocket Relay and TLS client tools (admin + customer). Loaded after app.js. */
Object.assign(UniselvResMan, {

    // ---------- small helpers ----------
    _xMount: function(tabId, mountId, before) {
        const tab = document.getElementById(tabId);
        if (!tab) return null;
        let m = document.getElementById(mountId);
        if (!m) {
            m = document.createElement('div');
            m.id = mountId;
            m.className = 'uniselv-x-mount';
            const ref = before ? tab.querySelector(before) : null;
            if (ref) ref.parentNode.insertBefore(m, ref);
            else tab.append(m);
        }
        return m;
    },

    _xCard: function(title, subtitle, accent, helpTopic) {
        const mk = this._mkEl.bind(this);
        const card = mk('div', { class: 'uniselv-card mb-4 uniselv-x-card', style: `--x-accent:${accent};` });
        const head = mk('div', { class: 'uniselv-x-head' });
        const left = mk('div', {}, mk('h5', { class: 'uniselv-x-title' }, title), mk('p', { class: 'uniselv-x-sub' }, subtitle));
        const tools = mk('div', { class: 'uniselv-x-tools' });
        if (helpTopic) {
            const hb = mk('button', { class: 'uniselv-btn btn-outline btn-sm', type: 'button' }, 'Guide');
            hb.onclick = () => this.openHelpTopic(helpTopic);
            tools.append(hb);
        }
        head.append(left, tools);
        card.append(head);
        return { card, tools };
    },

    _xBadge: function(text, kind) {
        return this._mkEl('span', { class: `uniselv-badge ${kind || 'badge-outline'}` }, text);
    },

    _xBtn: function(label, cls, onclick, attrs) {
        const b = this._mkEl('button', Object.assign({ class: `uniselv-btn btn-sm ${cls || 'btn-outline'}`, type: 'button' }, attrs || {}), label);
        if (onclick) b.onclick = () => onclick(b);
        return b;
    },

    _xBusy: function(btn, on, text) {
        if (!btn) return;
        if (on) { btn.dataset.label = btn.textContent; btn.textContent = text || 'Working...'; btn.disabled = true; }
        else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
    },

    _xCall: function(subact, params, btn, busyText) {
        return new Promise((resolve) => {
            this._xBusy(btn, true, busyText);
            this.callApi(subact, params || {}, (err, res) => {
                this._xBusy(btn, false);
                const d = res?.data || res || {};
                if (err || d.error) {
                    UniselvNotify.error(d.error || err?.message || 'Request failed');
                    resolve(null);
                } else resolve(d);
            }, { timeoutMs: 120000 });
        });
    },

    _xSteps: function(title, res) {
        const steps = (res && res.steps) || [];
        const html = steps.map(s => `<div class="uniselv-x-step ${s.ok ? 'ok' : 'bad'}"><span>${s.ok ? '✓' : '✕'}</span><div><strong>${this.escapeHtml(s.step)}</strong>${s.detail ? `<small>${this.escapeHtml(s.detail)}</small>` : ''}</div></div>`).join('');
        UniselvModal.alert(html || this.escapeHtml(res?.error || 'No result'), { title, html: true });
    },

    _xGrantToggle: function(username, key, label, granted, onDone) {
        const chk = this._mkEl('input', { type: 'checkbox', 'aria-label': `Allow ${label} for ${username}` });
        chk.checked = !!granted;
        chk.onchange = async () => {
            const allow = chk.checked;
            const ok = await UniselvModal.ask(allow
                ? `Allow ${label} for ${username}? The customer still has to switch it on in Feature Switches.`
                : `Block ${label} for ${username}? Anything of theirs using it stops now.`,
                { title: allow ? 'Allow feature' : 'Block feature', confirmText: allow ? 'Allow' : 'Block', danger: !allow });
            if (!ok) { chk.checked = !allow; return; }
            chk.disabled = true;
            const r = await this._xCall('save_account_permission', { username, permission: key, granted: allow ? '1' : '0' });
            chk.disabled = false;
            if (!r) { chk.checked = !allow; return; }
            UniselvNotify.success(`${label} ${allow ? 'allowed' : 'blocked'} for ${username}.`);
            if (onDone) onDone();
        };
        return chk;
    },

    _xAccountTable: function(matrix, key, label, extraCol) {
        const mk = this._mkEl.bind(this);
        const wrap = mk('div', { class: 'uniselv-table-wrap uniselv-x-table' });
        const t = mk('table', { class: 'uniselv-table' });
        const h = t.createTHead().insertRow();
        ['Account', 'Plan', 'Allowed', 'Customer switch', 'State', ...(extraCol ? [extraCol.title] : [])].forEach(c => h.append(mk('th', {}, c)));
        const tb = t.createTBody();
        (matrix || []).forEach(r => {
            const tr = tb.insertRow();
            const state = r.effective_allowed ? this._xBadge('ON', 'badge-normal')
                : (r.granted ? this._xBadge(r.user_enabled ? 'SERVER OFF' : 'OFF BY CUSTOMER', 'badge-warning') : this._xBadge('BLOCKED', 'badge-outline'));
            const cells = [mk('strong', {}, r.username), r.plan_name || '-',
                this._xGrantToggle(r.username, key, label, r.granted, () => this.loadAdminExtras()),
                r.granted ? (r.user_enabled ? 'On' : 'Off') : '-', state, ...(extraCol ? [extraCol.value(r)] : [])];
            cells.forEach(v => { const td = tr.insertCell(); if (v instanceof Node) td.append(v); else td.textContent = String(v); });
        });
        wrap.append(t);
        return wrap;
    },

    // ==================== ADMIN ====================
    loadAdminExtras: function() {
        const host = this._xMount('tab-platform', 'uniselv-admin-extras');
        if (!host) return;
        if (!host.childElementCount) host.innerHTML = '<div class="uniselv-card mb-4"><div class="uniselv-feature-skeleton"></div></div>';
        Promise.all([
            new Promise(r => this.callApi('get_wsrelay_status', {}, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
            new Promise(r => this.callApi('get_tlsclient_status', {}, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
            new Promise(r => this.callApi('get_openssl_manager', {}, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
        ]).then(([ws, tls, ossl]) => {
            host.textContent = '';
            host.append(this._renderAdminWsRelay(ws || {}), this._renderAdminTls(tls || {}), this._renderAdminOpenSslMgr(ossl || {}));
        });
    },

    _renderAdminWsRelay: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('WebSocket Relay (Apache)',
            'Customers route a path on their own domain (like /app or /socket.io) to one of their own ports, with WebSockets. Written to the Webuzo per-domain include, checked with apachectl configtest, reloaded gracefully, rolled back on failure.',
            '#0ea5e9', 'wsrelay');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        const on = !!d.globally_enabled;
        tools.prepend(
            this._xBadge(on ? 'ON FOR THIS SERVER' : 'OFF FOR THIS SERVER', on ? 'badge-normal' : 'badge-warning'),
            this._xBtn(on ? 'Turn off' : 'Turn on', on ? 'btn-danger' : 'btn-primary', async (b) => {
                const ok = await UniselvModal.ask(on ? 'Turn off WebSocket Relay for the whole server? Every relay is removed from Apache (graceful reload).' : 'Turn on WebSocket Relay for this server? Saved relays of allowed accounts go live (graceful reload).',
                    { title: 'WebSocket Relay', confirmText: on ? 'Turn off' : 'Turn on', danger: on });
                if (!ok) return;
                const r = await this._xCall('set_wsrelay_global_toggle', { enabled: on ? '0' : '1' }, b);
                if (r) { UniselvNotify.success(`WebSocket Relay turned ${on ? 'off' : 'on'}.`); this.loadAdminExtras(); }
            }),
            this._xBtn('Check server', 'btn-outline', async (b) => {
                const r = await this._xCall('check_wsrelay_server', {}, b, 'Checking...');
                if (!r) return;
                const mods = Object.entries(r.apache?.modules || {}).map(([m, v]) => `${v ? '✓' : '✕'} ${m}`).join('<br>');
                UniselvModal.alert(`<div style="text-align:left"><p><strong>Apache ${this.escapeHtml(r.apache?.version || '?')}</strong> · ${r.apache?.wstunnel ? 'mod_proxy_wstunnel loaded' : 'WebSockets through mod_proxy_http (upgrade=websocket)'}</p><p>${mods}</p><p>configtest: <strong>${r.configtest_ok ? 'OK' : 'FAILED'}</strong></p>${r.apache_note ? `<p class="uniselv-x-note bad">${this.escapeHtml(r.apache_note)}</p>` : ''}<p style="margin-bottom:4px">Example of what a relay writes:</p><pre class="uniselv-x-pre">${this.escapeHtml(r.preview || '')}</pre><small>This check does not reload Apache.</small></div>`, { title: 'Server check', html: true });
            }),
            this._xBtn('Re-apply all', 'btn-outline', async (b) => {
                const r = await this._xCall('apply_wsrelays', {}, b, 'Applying...');
                if (r) { UniselvNotify.success(r.changed ? `Updated ${r.changed} domain file(s).` : 'Everything already matches.'); this.loadAdminExtras(); }
            })
        );
        const a = d.apache || {};
        const chips = mk('div', { class: 'uniselv-x-chips' },
            this._xBadge(`Apache ${a.version || '?'}`, 'badge-outline'),
            this._xBadge(d.mode || '', 'badge-outline'),
            ...Object.entries(a.modules || {}).map(([m, v]) => this._xBadge(m.replace('_module', ''), v ? 'badge-normal' : 'badge-critical')));
        card.append(chips);
        if (d.apache_note) card.append(mk('p', { class: 'uniselv-x-note bad' }, d.apache_note));

        card.append(mk('h6', { class: 'uniselv-x-h6' }, `Relays (${(d.relays || []).length})`));
        if ((d.relays || []).length) {
            const wrap = mk('div', { class: 'uniselv-table-wrap uniselv-x-table' });
            const t = mk('table', { class: 'uniselv-table' });
            const h = t.createTHead().insertRow();
            ['Account', 'Address', 'Port', 'State', ''].forEach(c => h.append(mk('th', {}, c)));
            const tb = t.createTBody();
            d.relays.forEach(r => {
                const tr = tb.insertRow();
                const acts = mk('div', { class: 'uniselv-x-actions' },
                    this._xBtn('Test', 'btn-outline', async (b) => {
                        const res = await this._xCall('admin_wsrelay_route', { op: 'test', id: r.id, username: r.username }, b, 'Testing...');
                        if (res) this._xSteps(`Test: ${r.domain}${r.path}`, res);
                    }),
                    this._xBtn('Remove', 'btn-danger', async (b) => {
                        if (!await UniselvModal.ask(`Remove relay https://${r.domain}${r.path} of ${r.username}? Apache reloads gracefully.`, { title: 'Remove relay', confirmText: 'Remove', danger: true })) return;
                        const res = await this._xCall('admin_wsrelay_route', { op: 'delete', id: r.id, username: r.username }, b, 'Removing...');
                        if (res) { UniselvNotify.success('Relay removed.'); this.loadAdminExtras(); }
                    }));
                [r.username, `${r.domain}${r.path}`, `${r.port}${r.upstream_tls ? ' (TLS)' : ''}`,
                    r.live ? this._xBadge('LIVE', 'badge-normal') : this._xBadge(r.enabled ? 'NOT ACTIVE' : 'PAUSED', 'badge-warning'), acts]
                    .forEach(v => { const td = tr.insertCell(); if (v instanceof Node) td.append(v); else td.textContent = String(v); });
            });
            wrap.append(t);
            card.append(wrap);
        } else card.append(mk('p', { class: 'uniselv-x-empty' }, 'No relays yet. Customers add them in App Services & Tools.'));

        card.append(mk('h6', { class: 'uniselv-x-h6' }, 'Access per account'));
        card.append(this._xAccountTable(d.user_matrix, 'platform_wsrelay', 'WebSocket Relay', { title: 'Relays', value: r => String(r.routes || 0) }));
        return card;
    },

    _renderAdminTls: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('TLS client tools (curl-impersonate, utls)',
            'Install, update, or remove curl-impersonate directly from this panel (auto-resolving the latest release for your server architecture, or from a custom URL) and govern access per account via group + ACL.',
            '#a855f7', 'tlsclient');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        const on = !!d.globally_enabled;
        const installed = !!d.managed_installed;
        const arch = d.detected_arch || 'x86_64';
        const srcRow = mk('div', { class: 'uniselv-x-row', style: 'margin:8px 0 4px' });
        const srcInp = mk('input', {
            type: 'text',
            class: 'form-input',
            style: 'flex:1;min-width:240px',
            value: d.source_url || '',
            placeholder: `Auto-detect latest Linux ${arch} release (or paste custom .tar.gz / binary URL)`
        });
        srcRow.append(mk('span', { class: 'uniselv-x-note', style: 'margin:0;white-space:nowrap' }, 'Source URL (optional):'), srcInp);
        const shaRow = mk('div', { class: 'uniselv-x-row', style: 'margin:4px 0' });
        const shaInp = mk('input', {
            type: 'text',
            class: 'form-input',
            style: 'flex:1;min-width:240px;font-family:monospace',
            value: d.pinned_sha256 || '',
            maxlength: '71',
            spellcheck: 'false',
            placeholder: 'SHA-256 of the download (optional; verifies the file before anything changes)'
        });
        shaRow.append(mk('span', { class: 'uniselv-x-note', style: 'margin:0;white-space:nowrap' }, 'Pinned SHA-256:'), shaInp);
        const checksumNote = installed ? mk('p', { class: 'uniselv-x-note' + (d.checksum && d.checksum !== 'unverified' ? '' : ' bad') },
            d.checksum && d.checksum !== 'unverified'
                ? `Installed download verified (${d.checksum}). SHA-256: ${d.installed_sha256 || '-'}`
                : `Installed download was not verified against a published or pinned checksum. SHA-256: ${d.installed_sha256 || 'unknown'}`) : null;

        const installBtn = this._xBtn(installed ? 'Reinstall / Update' : 'Install', 'btn-primary', async (b) => {
            const customUrl = srcInp.value.trim();
            const msg = customUrl
                ? `Download and install TLS client tools from:\n${customUrl}\n\nBinaries will be placed under /opt/curl-impersonate and linked in /usr/local/bin.`
                : `Auto-resolve and install the latest Linux ${arch} curl-impersonate release from GitHub into /opt/curl-impersonate?`;
            if (!await UniselvModal.ask(msg, { title: installed ? 'Update TLS client tools' : 'Install TLS client tools', confirmText: installed ? 'Update' : 'Install' })) return;
            const sha = shaInp.value.trim();
            if (sha && !/^(sha256:)?[0-9a-fA-F]{64}$/.test(sha)) { UniselvNotify.error('SHA-256 must be 64 hexadecimal characters.'); return; }
            const r = await this._xCall('install_tlsclient_tools', { source_url: customUrl, sha256: sha }, b, 'Installing...');
            if (r) {
                UniselvNotify.success(r.message || 'TLS client tools installed.');
                this.loadAdminExtras();
            }
        });

        const uninstallBtn = installed ? this._xBtn('Uninstall', 'btn-danger', async (b) => {
            if (!await UniselvModal.ask('Remove plugin-managed TLS client tools (/opt/curl-impersonate & /usr/local/bin symlinks) and revoke account ACLs?', {
                title: 'Uninstall TLS client tools', confirmText: 'Uninstall', danger: true
            })) return;
            const r = await this._xCall('uninstall_tlsclient_tools', {}, b, 'Uninstalling...');
            if (r) {
                UniselvNotify.success(r.message || 'TLS client tools removed.');
                this.loadAdminExtras();
            }
        }) : null;

        tools.prepend(
            this._xBadge(on ? 'ON FOR THIS SERVER' : 'OFF FOR THIS SERVER', on ? 'badge-normal' : 'badge-warning'),
            installed ? this._xBadge(`MANAGED: ${d.installed_version || 'installed'}`, 'badge-normal') : this._xBadge(`ARCH: ${arch}`, 'badge-neutral'),
            installBtn,
            ...(uninstallBtn ? [uninstallBtn] : []),
            this._xBtn(on ? 'Turn off' : 'Turn on', on ? 'btn-outline' : 'btn-primary', async (b) => {
                const ok = await UniselvModal.ask(on ? 'Turn off TLS client tools? The binaries become root-only (0700).' : 'Turn on TLS client tools? Allowed accounts that switched them on can run them.',
                    { title: 'TLS client tools', confirmText: on ? 'Turn off' : 'Turn on', danger: on });
                if (!ok) return;
                const r = await this._xCall('set_tlsclient_global_toggle', { enabled: on ? '0' : '1' }, b);
                if (r) { UniselvNotify.success(`TLS client tools turned ${on ? 'off' : 'on'}.`); this.loadAdminExtras(); }
            }),
            this._xBtn('Sync permissions', 'btn-outline', async (b) => {
                const r = await this._xCall('sync_tlsclient_permissions', {}, b, 'Syncing...');
                if (r) UniselvNotify.success(`Permissions synced for ${(r.binaries || []).length} file(s).`);
            })
        );
        card.append(srcRow, shaRow);
        if (checksumNote) card.append(checksumNote);
        card.append(mk('p', { class: 'uniselv-x-note' }, 'Shared IP: these tools copy a browser\'s TLS fingerprint. Misuse (aggressive scraping, getting around site protections) can get the server IP blocked for every customer. Allow only accounts you trust.'));
        const bins = d.binaries || [];
        card.append(mk('h6', { class: 'uniselv-x-h6' }, `Tools found (${bins.length})`));
        if (bins.length) {
            const wrap = mk('div', { class: 'uniselv-table-wrap uniselv-x-table' });
            const t = mk('table', { class: 'uniselv-table' });
            const h = t.createTHead().insertRow();
            ['Path', 'Type', 'Mode', 'Health', ''].forEach(c => h.append(mk('th', {}, c)));
            const tb = t.createTBody();
            bins.forEach(b => {
                const tr = tb.insertRow();
                const health = !b.usable ? this._xBadge(`SKIPPED: ${b.problem}`, 'badge-critical')
                    : mk('span', {}, this._xBadge(b.runs ? 'RUNS' : 'DOES NOT RUN', b.runs ? 'badge-normal' : 'badge-critical'), ' ', mk('small', {}, b.version || ''));
                const test = b.usable ? this._xBtn('Test', 'btn-outline', async (btn) => {
                    const r = await this._xCall('run_admin_tlsclient_test', { path: b.path }, btn, 'Testing...');
                    if (r) UniselvModal.alert(`<pre class="uniselv-x-pre">${this.escapeHtml(r.success ? r.output : (r.error || 'Failed'))}</pre>`, { title: `${b.name}: ${r.success ? 'works' : 'failed'}`, html: true });
                }) : '';
                [mk('code', {}, b.path), b.kind, b.mode || '-', health, test]
                    .forEach(v => { const td = tr.insertCell(); if (v instanceof Node) td.append(v); else td.textContent = String(v); });
            });
            wrap.append(t);
            card.append(wrap);
        } else card.append(mk('p', { class: 'uniselv-x-empty' }, 'No curl-impersonate or utls tools found in /usr/local/bin, /usr/bin or /opt.'));

        const pathBox = mk('div', { class: 'uniselv-x-form' });
        const ta = mk('textarea', { class: 'uniselv-form-input', rows: '2', placeholder: '/opt/mytools/bin/utls-client (one per line)', 'aria-label': 'Extra tool paths' });
        ta.value = (d.custom_paths || []).join('\n');
        pathBox.append(mk('label', {}, 'Extra tool paths (root-owned, not writable by others, under /usr/local/bin, /usr/bin or /opt)'), ta,
            this._xBtn('Save paths', 'btn-primary', async (b) => {
                const r = await this._xCall('save_tlsclient_paths', { paths: ta.value }, b, 'Saving...');
                if (!r) return;
                if ((r.rejected || []).length) UniselvNotify.warning('Not added: ' + r.rejected.join('; '));
                else UniselvNotify.success('Paths saved.');
                this.loadAdminExtras();
            }));
        card.append(pathBox);
        card.append(mk('h6', { class: 'uniselv-x-h6' }, 'Access per account'));
        card.append(this._xAccountTable(d.user_matrix, 'platform_tlsclient', 'TLS client tools'));
        return card;
    },

    _osslOptions: function(builds) {
        const opts = [
            { value: 'default', label: 'Follow Server Default' },
            { value: 'system', label: 'System OpenSSL (3.0.x)' },
        ];
        (builds || []).forEach(b => opts.push({ value: b, label: `UniSelv OpenSSL ${b}` }));
        return opts;
    },

    _renderAdminOpenSslMgr: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('Multi-OpenSSL Manager (Per-Account / PHP Pool)',
            'Like MultiPHP Manager: choose which OpenSSL version each account and PHP pool uses. Changes take effect immediately for that pool without affecting other sites.',
            '#10b981', 'openssl');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        tools.prepend(
            this._xBadge(`MODE: ${(d.mode || 'off').toUpperCase()}`, d.mode === 'off' ? 'badge-warning' : 'badge-normal'),
            this._xBadge(`DEFAULT: ${d.server_default_versions || 'php85'}`, 'badge-neutral')
        );
        const phpVers = d.php_versions || [];
        const opts = this._osslOptions(d.available_builds);
        const accounts = d.accounts || [];
        if (!accounts.length || !phpVers.length) {
            card.append(mk('p', { class: 'uniselv-x-empty' }, 'No accounts or PHP pools found.'));
            return card;
        }
        const wrap = mk('div', { class: 'uniselv-table-wrap uniselv-x-table' });
        const t = mk('table', { class: 'uniselv-table' });
        const h = t.createTHead().insertRow();
        ['Account', 'Domains', ...phpVers.map(v => v.toUpperCase())].forEach(c => h.append(mk('th', {}, c)));
        const tb = t.createTBody();
        accounts.forEach(acc => {
            const tr = tb.insertRow();
            const domTxt = (acc.domains || []).length ? acc.domains.slice(0, 3).join(', ') + (acc.domains.length > 3 ? ` (+${acc.domains.length - 3})` : '') : '-';
            const cells = [mk('strong', {}, acc.username), mk('small', {}, domTxt)];
            phpVers.forEach(pv => {
                const sel = mk('select', { class: 'uniselv-form-select', style: 'min-width:165px;padding:4px 8px;font-size:0.82rem;' });
                opts.forEach(o => sel.append(mk('option', { value: o.value }, o.label)));
                sel.value = (acc.overrides && acc.overrides[pv]) || 'default';
                sel.onchange = async () => {
                    const target = sel.value;
                    sel.disabled = true;
                    const r = await this._xCall('set_openssl_unit_override', { username: acc.username, php_version: pv, target }, null);
                    sel.disabled = false;
                    if (r) {
                        UniselvNotify.success(r.message || `Updated ${acc.username} (${pv}).`);
                        card.replaceWith(this._renderAdminOpenSslMgr(r));
                    }
                };
                cells.push(sel);
            });
            cells.forEach(v => { const td = tr.insertCell(); if (v instanceof Node) td.append(v); else td.textContent = String(v); });
        });
        wrap.append(t);
        card.append(wrap);
        return card;
    },

    // ==================== CUSTOMER ====================
    loadEnduserExtras: function() {
        const mounts = [this._xMount('tab-services', 'uniselv-enduser-extras')].filter(Boolean);
        const dash = document.getElementById('uniselv-enduser-dashboard-suite');
        if (dash && !document.getElementById('uniselv-enduser-extras-dash')) {
            const m = document.createElement('div');
            m.id = 'uniselv-enduser-extras-dash';
            dash.insertAdjacentElement('afterend', m);
        }
        const dm = document.getElementById('uniselv-enduser-extras-dash');
        if (dm) mounts.push(dm);
        if (!mounts.length) return;
        Promise.all([
            new Promise(r => this.callApi('wsrelay', { op: 'list' }, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
            new Promise(r => this.callApi('tlsclient', { op: 'info' }, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
            new Promise(r => this.callApi('openssl_mgr', { op: 'list' }, (e, d) => r(e ? { error: e.message } : (d?.data || d)), { timeoutMs: 60000 })),
        ]).then(([ws, tls, ossl]) => {
            this._extrasUser = { ws: ws || {}, tls: tls || {}, ossl: ossl || {} };
            mounts.forEach(m => {
                m.textContent = '';
                const grid = this._mkEl('div', { class: 'uniselv-x-grid' });
                grid.append(this._renderUserWsRelay(ws || {}), this._renderUserTls(tls || {}), this._renderUserOpenSslMgr(ossl || {}));
                m.append(grid);
            });
        });
    },

    _renderUserOpenSslMgr: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('Multi-OpenSSL Manager',
            'Choose which OpenSSL version each of your PHP versions uses. Keep System OpenSSL (3.0.x) for WordPress/legacy APIs, or pick UniSelv OpenSSL 3.5+ for modern TLS.',
            '#10b981', 'guide-openssl');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        tools.prepend(this._xBadge(`SERVER DEFAULT: ${d.server_default_versions || 'php85'}`, 'badge-neutral'));
        const doms = d.domains || [];
        if (doms.length) {
            card.append(mk('p', { class: 'uniselv-x-note' }, `Account domains: ${doms.join(', ')}`));
        }
        const phpVers = d.php_versions || [];
        const opts = this._osslOptions(d.available_builds);
        const wrap = mk('div', { class: 'uniselv-table-wrap uniselv-x-table' });
        const t = mk('table', { class: 'uniselv-table' });
        const h = t.createTHead().insertRow();
        ['PHP Version', 'OpenSSL Version'].forEach(c => h.append(mk('th', {}, c)));
        const tb = t.createTBody();
        phpVers.forEach(pv => {
            const tr = tb.insertRow();
            const sel = mk('select', { class: 'uniselv-form-select', style: 'min-width:210px;padding:4px 8px;font-size:0.82rem;' });
            opts.forEach(o => sel.append(mk('option', { value: o.value }, o.label)));
            sel.value = (d.overrides && d.overrides[pv]) || 'default';
            sel.onchange = async () => {
                const target = sel.value;
                sel.disabled = true;
                const r = await this._xCall('openssl_mgr', { op: 'set', php_version: pv, target }, null);
                sel.disabled = false;
                if (r) {
                    UniselvNotify.success(r.message || `Updated ${pv} OpenSSL.`);
                    this.loadEnduserExtras();
                }
            };
            [mk('strong', {}, pv.toUpperCase()), sel].forEach(v => {
                const td = tr.insertCell();
                if (v instanceof Node) td.append(v); else td.textContent = String(v);
            });
        });
        wrap.append(t);
        card.append(wrap);
        return card;
    },

    _renderUserWsRelay: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('WebSocket Relay',
            'Send a path on your domain (like /app or /socket.io) to your own app port, WebSockets included. No .htaccess or terminal needed.',
            '#0ea5e9', 'guide-wsrelay');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        tools.prepend(this._xBadge(d.effective_allowed ? 'ON' : 'OFF', d.effective_allowed ? 'badge-normal' : 'badge-outline'));
        if (!d.effective_allowed) {
            card.append(mk('p', { class: 'uniselv-x-note' }, d.note || 'Not available.'));
            if (d.account_permitted && d.globally_enabled) card.append(this._xBtn('Open Feature Switches', 'btn-primary', () => this.switchTab('features')));
        }
        const routes = d.routes || [];
        if (routes.length) {
            const list = mk('div', { class: 'uniselv-x-list' });
            routes.forEach(r => {
                const row = mk('div', { class: 'uniselv-x-row' });
                const url = `wss://${r.domain}${r.path}`;
                row.append(
                    mk('div', { class: 'uniselv-x-row-main' }, mk('code', {}, url), mk('small', {}, `→ 127.0.0.1:${r.port}${r.upstream_tls ? ' (TLS)' : ''}`)),
                    r.live ? this._xBadge('LIVE', 'badge-normal') : this._xBadge(r.enabled ? 'NOT ACTIVE' : 'PAUSED', 'badge-warning'),
                    mk('div', { class: 'uniselv-x-actions' },
                        this._xBtn('Test', 'btn-outline', async (b) => {
                            const res = await this._xCall('wsrelay', { op: 'test', id: r.id }, b, 'Testing...');
                            if (res) this._xSteps(`Test: ${r.domain}${r.path}`, res);
                        }),
                        d.effective_allowed ? this._xBtn(r.enabled ? 'Pause' : 'Resume', 'btn-outline', async (b) => {
                            const res = await this._xCall('wsrelay', { op: 'save', domain: r.domain, path: r.path, port: r.port, upstream_tls: r.upstream_tls ? '1' : '0', enabled: r.enabled ? '0' : '1' }, b, 'Saving...');
                            if (res) { UniselvNotify.success(res.message || 'Saved.'); this.loadEnduserExtras(); }
                        }) : '',
                        this._xBtn('Remove', 'btn-danger', async (b) => {
                            if (!await UniselvModal.ask(`Remove the relay ${url}?`, { title: 'Remove relay', confirmText: 'Remove', danger: true })) return;
                            const res = await this._xCall('wsrelay', { op: 'delete', id: r.id }, b, 'Removing...');
                            if (res) { UniselvNotify.success('Relay removed.'); this.loadEnduserExtras(); }
                        })));
                list.append(row);
            });
            card.append(list);
        } else if (d.effective_allowed) card.append(mk('p', { class: 'uniselv-x-empty' }, 'No relays yet. Add your first one below.'));

        if (d.effective_allowed) {
            const form = mk('div', { class: 'uniselv-x-form uniselv-x-form-grid' });
            const dom = mk('select', { class: 'uniselv-form-input', 'aria-label': 'Domain' });
            (d.domains || []).forEach(x => dom.append(mk('option', { value: x }, x)));
            const path = mk('input', { class: 'uniselv-form-input', value: '/app', placeholder: '/app', 'aria-label': 'Path' });
            const presets = mk('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;' });
            ['/app', '/ws', '/socket.io', '/api/ws'].forEach(p => {
                const chip = mk('button', { type: 'button', class: 'btn-outline', style: 'padding:2px 8px;font-size:11px;border-radius:6px;' }, p);
                chip.addEventListener('click', () => { path.value = p; });
                presets.append(chip);
            });
            const port = mk('select', { class: 'uniselv-form-input', 'aria-label': 'Port' });
            (d.ports || []).forEach(p => port.append(mk('option', { value: p.port }, `${p.port} (${p.label})`)));
            const reverb = (d.ports || []).find(p => p.label === 'reverb');
            if (reverb) port.value = String(reverb.port);
            const tlsChk = mk('input', { type: 'checkbox', id: 'x-ws-tls' });
            form.append(
                mk('label', {}, 'Domain', dom), mk('label', {}, 'Path', path, presets), mk('label', {}, 'Your app port', port),
                mk('label', { class: 'uniselv-x-check' }, tlsChk, ' My app itself uses TLS (wss/https)'),
                this._xBtn('Save & activate', 'btn-primary', async (b) => {
                    const res = await this._xCall('wsrelay', { op: 'save', domain: dom.value, path: path.value.trim(), port: port.value, upstream_tls: tlsChk.checked ? '1' : '0', enabled: '1' }, b, 'Applying...');
                    if (res) { UniselvNotify.success(res.message || 'Relay saved.'); this.loadEnduserExtras(); }
                }));
            card.append(form);
            card.append(mk('p', { class: 'uniselv-x-hint' }, `For Laravel Reverb use path /app and port ${reverb ? reverb.port : 'reverb'}, then set REVERB_HOST to your domain, REVERB_PORT=443 and REVERB_SCHEME=https.`));

            // 1-Click Managed Voice Relay Worker (runs claude:voice-relay-serve on assigned port without terminal)
            const vrBox = mk('div', { style: 'margin-top:12px;padding-top:12px;border-top:1px dashed var(--uniselv-border);' });
            vrBox.append(mk('div', { style: 'font-size:0.84rem;font-weight:700;margin-bottom:6px;color:var(--uniselv-text-main);' }, 'Managed OpenSwoole Voice Relay Worker (No Terminal)'));
            const vrForm = mk('div', { class: 'uniselv-x-form uniselv-x-form-grid' });
            const appPathInp = mk('input', { class: 'uniselv-form-input', value: 'public_html', placeholder: 'e.g. public_html or clone.uniselv.com', 'aria-label': 'Laravel App Path' });
            const vrPort = mk('select', { class: 'uniselv-form-input', 'aria-label': 'Voice Relay Port' });
            (d.ports || []).forEach(p => vrPort.append(mk('option', { value: p.port }, `${p.port} (${p.label})`)));
            const vrDefault = (d.ports || []).find(p => p.label === 'voice_relay') || (d.ports || [])[5] || reverb;
            if (vrDefault) vrPort.value = String(vrDefault.port);
            vrForm.append(
                mk('label', {}, 'Laravel Folder (inside home)', appPathInp),
                mk('label', {}, 'Relay Port', vrPort),
                this._xBtn('Start Voice Relay Worker', 'btn-outline', async (b) => {
                    const res = await this._xCall('save_laravel_service', {
                        service_type: 'voice_relay',
                        app_path: appPathInp.value.trim(),
                        port: vrPort.value,
                        enabled: '1'
                    }, b, 'Starting...');
                    if (res && res.success !== false) {
                        UniselvNotify.success(res.message || `Voice Relay started on 127.0.0.1:${vrPort.value}.`);
                        if (typeof this.loadServices === 'function') this.loadServices();
                    }
                })
            );
            vrBox.append(vrForm, mk('p', { class: 'uniselv-x-hint' }, 'Starts php artisan claude:voice-relay-serve in the background via systemd. Pair it with WebSocket Relay path /api/ws on the same port.'));
            card.append(vrBox);
        }
        return card;
    },

    _renderUserTls: function(d) {
        const mk = this._mkEl.bind(this);
        const { card, tools } = this._xCard('TLS client tools',
            'curl-impersonate / utls tools installed by your hosting provider, for API clients that need a browser-like TLS handshake.',
            '#a855f7', 'guide-tlsclient');
        if (d.error) { card.append(mk('p', { class: 'uniselv-x-note bad' }, d.error)); return card; }
        tools.prepend(this._xBadge(d.effective_allowed ? 'ON' : 'OFF', d.effective_allowed ? 'badge-normal' : 'badge-outline'));
        if (!d.effective_allowed) {
            card.append(mk('p', { class: 'uniselv-x-note' }, d.note || 'Not available.'));
            if (d.account_permitted && d.globally_enabled) card.append(this._xBtn('Open Feature Switches', 'btn-primary', () => this.switchTab('features')));
            return card;
        }
        const bins = d.binaries || [];
        if (!bins.length) { card.append(mk('p', { class: 'uniselv-x-empty' }, 'Allowed, but no tools are installed on this server yet.')); return card; }
        const list = mk('div', { class: 'uniselv-x-list' });
        bins.forEach(b => {
            list.append(mk('div', { class: 'uniselv-x-row' },
                mk('div', { class: 'uniselv-x-row-main' }, mk('code', {}, b.path), mk('small', {}, b.kind + (b.path === d.default_path ? ' · default' : ''))),
                mk('div', { class: 'uniselv-x-actions' },
                    this._xBtn('Copy path', 'btn-outline', (btn) => this.copyToClipboard(b.path, btn)),
                    this._xBtn('Test', 'btn-outline', async (btn) => {
                        const r = await this._xCall('tlsclient', { op: 'test', path: b.path }, btn, 'Testing...');
                        if (r) UniselvModal.alert(`<pre class="uniselv-x-pre">${this.escapeHtml(r.success ? r.output : (r.error || 'Failed'))}</pre>`, { title: `${b.name}: ${r.success ? 'works' : 'failed'}`, html: true });
                    }))));
        });
        card.append(list);
        const env = `TLS_CLIENT_BIN=${d.default_path}`;
        card.append(mk('div', { class: 'uniselv-x-env' }, mk('code', {}, env), this._xBtn('Copy', 'btn-outline', (btn) => this.copyToClipboard(env, btn))));
        card.append(mk('p', { class: 'uniselv-x-hint' }, 'Use it like curl, for example: $TLS_CLIENT_BIN -s https://api.example.com. Please respect the terms of the sites you call.'));
        return card;
    },

    extrasEnvLines: function() {
        const x = this._extrasUser || {};
        const out = [];
        if (x.tls?.effective_allowed && x.tls.default_path) {
            out.push('', '# --- TLS CLIENT TOOL (curl-impersonate / utls) ---', `TLS_CLIENT_BIN=${x.tls.default_path}`);
        }
        const live = (x.ws?.routes || []).filter(r => r.live);
        if (live.length) {
            out.push('', '# --- WEBSOCKET RELAY (public addresses) ---');
            live.forEach((r, i) => out.push(`WS_RELAY_${i + 1}_URL=wss://${r.domain}${r.path}`));
        }
        return out;
    },
});
