/* UNISELV Resource Manager: Feature Switches: admin feature table and customer switches. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== ADMIN: CUSTOMER FEATURE MATRIX ====================
    loadFeatureMatrix: function() {
        const body = document.getElementById('uniselv-feature-matrix-body');
        if (!body) return;
        if (!this._featureMatrix) body.innerHTML = '<div class="uniselv-feature-skeleton"></div><div class="uniselv-feature-skeleton"></div>';
        this.callApi('feature_matrix', {}, (err, res) => {
            if (err || !res || res.error || !Array.isArray(res.accounts)) {
                body.textContent = 'Could not load the table: ' + (res?.error || err?.message || 'no answer');
                return;
            }
            this._featureMatrix = res;
            this.renderFeatureMatrix(res);
        }, { timeoutMs: 30000 });
    },

    renderFeatureMatrix: function(data) {
        const body = document.getElementById('uniselv-feature-matrix-body');
        if (!body) return;
        body.textContent = '';
        const wrap = document.createElement('div');
        wrap.className = 'uniselv-table-wrap uniselv-fm-wrap';
        const table = document.createElement('table');
        table.className = 'uniselv-table uniselv-fm-table';
        const head = table.createTHead().insertRow();
        const th0 = document.createElement('th');
        th0.textContent = 'Account';
        head.append(th0);
        data.features.forEach(f => {
            const th = document.createElement('th');
            th.textContent = f.label;
            th.title = f.server_note ? `${f.label}: ${f.server_note}` : f.label;
            if (f.server_note) th.classList.add('is-server-off');
            head.append(th);
        });
        const tb = table.createTBody();
        data.accounts.forEach(acc => {
            const tr = tb.insertRow();
            const td0 = tr.insertCell();
            td0.innerHTML = `<strong></strong><small></small>`;
            td0.querySelector('strong').textContent = acc.username;
            td0.querySelector('small').textContent = acc.plan_name ? ` ${acc.plan_name}` : '';
            data.features.forEach(f => {
                const c = acc.cells[f.key] || {};
                const td = tr.insertCell();
                const state = c.active ? 'is-on' : (c.allowed ? 'is-waiting' : 'is-blocked');
                const text = c.active ? 'On' : (c.allowed ? (c.enabled ? 'Allowed (server off)' : 'Allowed, off') : 'Not allowed');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `uniselv-fm-cell ${state}`;
                btn.innerHTML = `<i class="uniselv-fm-dot ${state}"></i>`;
                btn.title = `${acc.username} - ${f.label}: ${text}` + (f.per_account ? `\nClick to ${c.allowed ? 'block' : 'allow'}` : '\nServer-wide setting (Settings > General Settings)');
                btn.setAttribute('aria-label', btn.title);
                if (!f.per_account) btn.disabled = true;
                else btn.onclick = () => this.toggleFeatureGrant(acc.username, f, !c.allowed, btn);
                td.append(btn);
            });
        });
        wrap.append(table);
        body.append(wrap);
    },

    toggleFeatureGrant: async function(username, feature, allow, btn) {
        const ok = await UniselvModal.ask(
            allow ? `Allow "${feature.label}" for ${username}? The customer still has to switch it on in their panel (they get a notification).`
                  : `Block "${feature.label}" for ${username}? If it is running for this account it stops now.`,
            { title: allow ? 'Allow feature' : 'Block feature', confirmText: allow ? 'Allow' : 'Block', danger: !allow });
        if (!ok) return;
        btn.disabled = true;
        btn.classList.add('is-saving');
        this.callApi('save_account_permission', { username, permission: feature.key, granted: allow ? '1' : '0' }, (err, res) => {
            if (err || !res || res.error) {
                btn.disabled = false;
                btn.classList.remove('is-saving');
                UniselvNotify.error(res?.error || err?.message || 'Not saved');
                return;
            }
            UniselvNotify.success(`${feature.label} is now ${allow ? 'allowed' : 'blocked'} for ${username}.`);
            this.loadFeatureMatrix();
            this.loadPermissions();
        }, { timeoutMs: 60000 });
    },

    // ==================== CUSTOMER FEATURE SWITCHES ====================
    loadEnduserFeatures: function() {
        const body = document.getElementById('uniselv-features-body');
        if (!body) return;
        if (!this._featuresData) body.innerHTML = '<div class="uniselv-feature-skeleton"></div><div class="uniselv-feature-skeleton"></div><div class="uniselv-feature-skeleton"></div>';
        this.callApi('features', {}, (err, res) => {
            if (err || !res || res.error || !Array.isArray(res.features)) {
                body.textContent = 'Could not load your features: ' + (res?.error || err?.message || 'no answer from the server');
                return;
            }
            this._featuresData = res.features;
            this.renderEnduserFeatures(res.features);
        }, { timeoutMs: 20000 });
    },

    renderEnduserFeatures: function(rows) {
        const body = document.getElementById('uniselv-features-body');
        if (!body) return;
        const groups = [['apps', 'Apps & services'], ['panel', 'Panel tools']];
        body.textContent = '';
        const activeCount = rows.filter(r => r.active).length;
        const allowedCount = rows.filter(r => r.allowed).length;
        const summary = document.createElement('div');
        summary.className = 'uniselv-feature-summary';
        summary.innerHTML = `<span class="uniselv-badge badge-normal">${activeCount} on</span> <span class="uniselv-badge badge-outline">${allowedCount} allowed by your provider</span> <span class="uniselv-badge badge-outline">${rows.length - allowedCount} not allowed</span>`;
        body.append(summary);
        groups.forEach(([gid, gtitle]) => {
            const items = rows.filter(r => r.group === gid);
            if (!items.length) return;
            const h = document.createElement('h6');
            h.className = 'uniselv-feature-group-title';
            h.textContent = gtitle;
            body.append(h);
            const grid = document.createElement('div');
            grid.className = 'uniselv-feature-grid';
            items.forEach(row => {
                const card = document.createElement('label');
                card.className = 'uniselv-switch-container uniselv-feature-card' + (row.allowed ? '' : ' is-locked') + (row.active ? ' is-active' : '');
                const text = document.createElement('div');
                text.className = 'uniselv-switch-text';
                const title = document.createElement('div');
                title.className = 'uniselv-switch-title';
                title.textContent = row.label;
                const state = document.createElement('span');
                state.className = 'uniselv-feature-state';
                state.textContent = !row.allowed ? 'Not allowed' : (row.active ? 'On' : (row.enabled ? 'Waiting' : 'Off'));
                title.append(' ', state);
                const desc = document.createElement('div');
                desc.className = 'uniselv-switch-desc';
                desc.textContent = row.desc;
                text.append(title, desc);
                if (row.note) {
                    const note = document.createElement('div');
                    note.className = 'uniselv-feature-note';
                    note.textContent = row.note;
                    text.append(note);
                }
                const sw = document.createElement('span');
                sw.className = 'uniselv-switch';
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.checked = Boolean(row.enabled && row.allowed);
                input.disabled = !row.allowed;
                input.setAttribute('aria-label', row.label);
                const slider = document.createElement('span');
                slider.className = 'uniselv-slider';
                sw.append(input, slider);
                input.addEventListener('change', () => this.saveEnduserFeature(row, input));
                card.append(text, sw);
                grid.append(card);
            });
            body.append(grid);
        });
    },

    saveEnduserFeature: async function(row, input) {
        const want = input.checked;
        if (!want && ['platform_chrome', 'platform_laravel_queue', 'platform_laravel_horizon', 'platform_laravel_reverb', 'platform_laravel_scheduler', 'platform_supervisor'].includes(row.key)) {
            const ok = await UniselvModal.ask(`Turn off "${row.label}"? Anything of yours that uses it will be stopped now.`, { title: 'Turn off feature', confirmText: 'Turn off', danger: true });
            if (!ok) { input.checked = true; return; }
        }
        input.disabled = true;
        const card = input.closest('.uniselv-feature-card');
        card?.classList.add('is-saving');
        this.callApi('save_feature', { feature: row.key, enabled: want ? '1' : '0' }, (err, res) => {
            card?.classList.remove('is-saving');
            if (err || !res || res.error || !Array.isArray(res.features)) {
                input.checked = !want;
                input.disabled = false;
                UniselvNotify.error(res?.error || err?.message || 'The change was not saved.', 'Feature not changed');
                return;
            }
            this._featuresData = res.features;
            this.renderEnduserFeatures(res.features);
            if (res.applied_ok === false) UniselvNotify.warning(`${row.label} was saved, but applying it right away hit a problem. It will be applied within a few minutes.`);
            else UniselvNotify.success(`${row.label} is now ${want ? 'on' : 'off'}.`, 'Feature updated');
            this._platformServicesData = null;
        }, { timeoutMs: 60000 });
    },

    callApi: function(subact, params, callback, options = {}) {
        const url = new URL(this.apiEndpoint, window.location.origin);
        url.searchParams.set('subact', subact);
        url.searchParams.set('api', 'json');

        const postData = new FormData();
        for (let k in params) {
            postData.append(k, params[k]);
        }
        if (this.csrfToken) {
            postData.append('csrf_token', this.csrfToken);
        }

        // Timeout only bounded read-only telemetry; long-running mutations keep
        // their existing lifecycle and are never cached or sent across tabs.
        const controller = options.timeoutMs && typeof AbortController !== 'undefined' ? new AbortController() : null;
        let finished = false;
        let timer = null;
        const finish = (error, data) => {
            if (finished) return;
            finished = true;
            if (timer) clearTimeout(timer);
            callback(error, data);
        };
        if (controller) timer = setTimeout(() => controller.abort(), options.timeoutMs);
        fetch(url.toString(), {
            method: 'POST', body: postData,
            ...(controller ? {signal: controller.signal} : {})
        }).then(response => {
            if (!response.ok) throw new Error('Request failed (HTTP ' + response.status + ')');
            return response.json();
        }).then(data => finish(null, data), error => finish(error, null));
        return () => { if (controller) controller.abort(); };

    },

    latestRead: function(view, action, params, callback) {
        this.pendingReads ??= new Map();
        const previous = this.pendingReads.get(view);
        const request = {};
        this.pendingReads.set(view, request);
        previous?.cancel?.();
        request.cancel = this.callApi(action, params, (err, res) => {
            if (this.pendingReads.get(view) !== request) return;
            this.pendingReads.delete(view);
            if (view.startsWith('admin-') && this.selectedAdminUser && params.username !== this.selectedAdminUser) return;
            callback(err, res);
        }, {timeoutMs: 17000});
    },

    showUsageError: function(grid, tables, message, retry) {
        for (const [table, columns] of tables) {
            if (!table) continue;
            table.innerHTML = '<tr><td class="uniselv-request-error" colspan="' + columns + '"></td></tr>';
            table.rows[0].cells[0].textContent = message;
        }
        if (!grid) return;
        const notice = document.createElement('div');
        notice.className = 'uniselv-request-error';
        notice.style.gridColumn = '1 / -1';
        notice.setAttribute('role', 'status');
        notice.append(document.createTextNode(message + ' '));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'uniselv-btn btn-outline';
        button.textContent = this.translate('retry', 'Retry');
        button.addEventListener('click', retry);
        notice.appendChild(button);
        grid.replaceChildren(notice);
    },

    renderChartsToContainer: function(chartContainer, points) {
        chartContainer.innerHTML = '';
        const cpuData = points.map(p => ({ x: Number(p.t) || 0, y: Number(p.cpu) || 0, limit: Number(p.limit_cpu) || 0 }));
        chartContainer.appendChild(this.renderSvgChart(this.translate('chart_cpu', 'CPU usage') + ' (100% = 1 vCPU)', cpuData, '%', '#2563eb'));

        const memData = points.map(p => ({ x: Number(p.t) || 0, y: Math.round((Number(p.mem) || 0) / 1024 / 1024), limit: Math.round((Number(p.limit_mem) || 0) / 1024 / 1024) }));
        chartContainer.appendChild(this.renderSvgChart(this.translate('chart_mem', 'Memory usage'), memData, 'MiB', '#059669'));

        const taskData = points.map(p => ({ x: Number(p.t) || 0, y: Number(p.tasks) || 0, limit: Number(p.limit_tasks) || 0 }));
        chartContainer.appendChild(this.renderSvgChart(this.translate('chart_tasks', 'Active tasks and threads'), taskData, 'tasks', '#7c3aed'));

        const ioData = points.map(p => ({ x: Number(p.t) || 0, y: Math.round(((Number(p.read_bw) || 0) + (Number(p.write_bw) || 0)) / 1024), limit: 0 }));
        chartContainer.appendChild(this.renderSvgChart(this.translate('chart_io', 'Disk throughput'), ioData, 'KiB/s', '#d97706'));
    },

});
