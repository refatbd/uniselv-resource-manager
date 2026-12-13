/* UNISELV Resource Manager: Usage charts, admin account analytics, snapshots and notifications. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== CPANEL CURRENT USAGE & 8 CHARTS ENGINE ====================
    loadCurrentUsage: function(timeframe) {
        timeframe = timeframe || 'today';
        const dateEl = document.getElementById('uniselv-usage-date-str');
        if (dateEl) {
            dateEl.innerText = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
        }

        const totalTbody = document.getElementById('uniselv-account-total-tbody');
        const gridEl = document.getElementById('uniselv-usage-8charts-grid');
        const rollupTbody = document.getElementById('uniselv-usage-rollup-tbody');
        this.hourlyUsageRecords = [];
        document.getElementById('uniselv-usage-rollup-pagination')?.replaceChildren();

        if (totalTbody) totalTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Loading account totals...</td></tr>';
        if (gridEl) gridEl.innerHTML = '<div style="grid-column: 1 / -1; text-align:center; color: var(--uniselv-text-muted); padding:40px; background: var(--uniselv-bg-card); border:1px solid var(--uniselv-border); border-radius:8px;">Loading resource charts...</div>';
        if (rollupTbody) rollupTbody.innerHTML = '<tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">Loading hourly usage records...</td></tr>';

        this.latestRead('enduser-usage', 'history', { range: timeframe, username: this.currentUser }, (err, res) => {
            if (err || !res || res.error) {
                const message = String(err?.message || res?.error || this.translate('telemetry_offline', 'Telemetry offline'));
                this.showUsageError(gridEl, [[totalTbody, 4], [rollupTbody, 20]], message, () => this.loadCurrentUsage(timeframe));
                return;
            }

            // 1. Render Account Total Card
            if (totalTbody) {
                const totals = res.account_total || [];
                if (totals.length === 0) {
                    totalTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:16px;">No account totals recorded.</td></tr>';
                } else {
                    let html = '';
                    totals.forEach(r => {
                        const faultHtml = (r.fault > 0) ? `<span class="uniselv-fault-badge">${r.fault}</span>` : '0';
                        let usageStr = r.usage;
                        if (typeof usageStr === 'string' && usageStr.includes('B/s')) {
                            const parts = usageStr.split(' ');
                            const num = parseFloat(parts[0]);
                            if (!isNaN(num)) {
                                usageStr = (num >= 100 ? num.toFixed(1) : num.toFixed(2)) + ' ' + (parts.slice(1).join(' ') || 'B/s');
                            }
                        }
                        html += `
                            <tr>
                                <td style="font-weight:600; color: var(--uniselv-text-main);">${this.escapeHtml(r.desc)}</td>
                                <td style="font-weight:600;">${this.escapeHtml(usageStr)}</td>
                                <td style="color: var(--uniselv-text-muted);">${this.escapeHtml(r.limit)}</td>
                                <td>${faultHtml}</td>
                            </tr>
                        `;
                    });
                    totalTbody.innerHTML = html;
                }
            }

            // 2. Render 8 Interactive Charts Grid
            if (gridEl) {
                gridEl.innerHTML = '';
                const pts = res.points || [];
                if (pts.length < 2) {
                    gridEl.innerHTML = '<div style="grid-column: 1 / -1; text-align:center; color: var(--uniselv-text-muted); padding:40px; background: var(--uniselv-bg-card); border:1px solid var(--uniselv-border); border-radius:8px;">Not enough telemetry points collected for this timeframe yet. Telemetry daemon is actively sampling.</div>';
                } else {
                    // Chart 1: CPU (SPEED)
                    const cpuData = pts.map(p => ({ x: p.t, y: p.speed, limit: p.limit_speed }));
                    const cpuAvg = (cpuData.reduce((s, p) => s + p.y, 0) / cpuData.length).toFixed(1);
                    const cpuMax = Math.max(...cpuData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_cpu', 'CPU usage') + ' (100% = 1 vCPU)', cpuData, '%', '#2563eb', `Plotted avg: ${cpuAvg}% | max: ${cpuMax}%`));

                    // Chart 2: Virtual memory (RAM + Swap)
                    const vmemData = pts.map(p => ({ x: p.t, y: p.vmem, limit: p.limit_vmem }));
                    const vmemMax = Math.max(...vmemData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_vmem', 'Virtual memory (RAM + Swap)'), vmemData, 'MiB', '#6366f1', `Plotted max: ${vmemMax} MiB; historical limit unavailable`));

                    // Chart 3: Physical memory
                    const pmemData = pts.map(p => ({ x: p.t, y: p.pmem, limit: p.limit_pmem }));
                    const pmemMax = Math.max(...pmemData.map(p => p.y)).toFixed(1);
                    const pmemAvg = (pmemData.reduce((s, p) => s + p.y, 0) / pmemData.length).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_mem', 'Memory usage'), pmemData, 'MiB', '#059669', `Plotted avg: ${pmemAvg} MiB | max: ${pmemMax} MiB`));

                    // Chart 4: IO
                    const ioData = pts.map(p => ({ x: p.t, y: p.io, limit: p.limit_io }));
                    const ioMax = Math.max(...ioData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_io', 'Disk throughput'), ioData, 'KiB/s', '#d97706', `Plotted max: ${ioMax} KiB/s`));

                    // Chart 5: IOPS
                    const iopsData = pts.map(p => ({ x: p.t, y: p.iops, limit: p.limit_iops }));
                    const iopsMax = Math.max(...iopsData.map(p => p.y)).toFixed(0);
                    gridEl.appendChild(this.renderUsage8Chart('IOPS', iopsData, 'iops', '#0891b2', `Max: ${iopsMax} iops`));

                    // Chart 6: Entry processes
                    const epData = pts.map(p => ({ x: p.t, y: p.ep, limit: p.limit_ep }));
                    const hasEp = pts.some(p => p.ep !== null && p.ep !== undefined);
                    const epStat = hasEp ? `Max: ${Math.max(...epData.filter(p => p.y !== null).map(p => p.y)).toFixed(1)} EP` : 'N/A (Governed via NPROC)';
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_ep', 'Entry processes'), epData, 'EP', '#7c3aed', epStat));

                    // Chart 7: Processes
                    const nprocData = pts.map(p => ({ x: p.t, y: p.nproc, limit: p.limit_nproc }));
                    const nprocMax = Math.max(...nprocData.map(p => p.y));
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_tasks', 'Active tasks and threads'), nprocData, 'procs', '#4f46e5', `Max: ${nprocMax}`));

                    // Chart 8: Faults
                    const faultData = pts.map(p => ({ x: p.t, y: p.faults, limit: 0 }));
                    const faultTot = faultData.reduce((s, p) => s + p.y, 0);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_faults', 'Faults'), faultData, 'events', '#dc2626', `Total: ${faultTot} events`));
                }
            }

            // 3. Render Usage Historical Rollup Table with client-side pagination
            this.hourlyUsageRecords = res.hourly_usage || [];
            this.rollupCurrentPage = 1;
            this.renderRollupPage();
        });
    },

    hourlyUsageRecords: [],
    rollupCurrentPage: 1,
    rollupPageSize: 12,

    renderRollupPage: function() {
        const rollupTbody = document.getElementById('uniselv-usage-rollup-tbody');
        if (!rollupTbody) return;

        const hourly = this.hourlyUsageRecords || [];
        if (hourly.length === 0) {
            rollupTbody.innerHTML = '<tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No historical telemetry records logged yet for this period.</td></tr>';
            const pag = document.getElementById('uniselv-usage-rollup-pagination');
            if (pag) pag.innerHTML = '';
            return;
        }

        const startIdx = (this.rollupCurrentPage - 1) * this.rollupPageSize;
        const pageItems = hourly.slice(startIdx, startIdx + this.rollupPageSize);

        let html = '';
        pageItems.forEach(h => {
            const sf = (h.speed && h.speed.f > 0) ? `<span class="uniselv-fault-badge">${h.speed.f}</span>` : '0';
            const mf = (h.pmem && h.pmem.f > 0) ? `<span class="uniselv-fault-badge">${h.pmem.f}</span>` : '0';
            const nf = (h.nproc && h.nproc.f > 0) ? `<span class="uniselv-fault-badge">${h.nproc.f}</span>` : '0';

            let ioAvg = (h.io && h.io.a) ? String(h.io.a) : '0 B/s';
            if (ioAvg.includes('B/s')) {
                const parts = ioAvg.split(' ');
                const num = parseFloat(parts[0]);
                if (!isNaN(num)) {
                    ioAvg = (num >= 100 ? num.toFixed(1) : num.toFixed(2)) + ' ' + (parts.slice(1).join(' ') || 'B/s');
                }
            }

            html += `
                <tr>
                    <td>${this.escapeHtml(h.from_time)}</td>
                    <td>${this.escapeHtml(h.to_time)}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.speed.a}</td><td>${h.speed.l}</td><td>${sf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.pmem.a}</td><td>${h.pmem.l}</td><td>${mf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${ioAvg}</td><td>${h.io.l}</td><td>${h.io.f}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.ep.a}</td><td>${h.ep.l}</td><td>${h.ep.f}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.nproc.a}</td><td>${h.nproc.l}</td><td>${nf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.iops.a}</td><td>${h.iops.l}</td><td>${h.iops.f}</td>
                </tr>
            `;
        });
        rollupTbody.innerHTML = html;

        UniselvPagination.render({
            containerId: 'uniselv-usage-rollup-pagination',
            totalItems: hourly.length,
            currentPage: this.rollupCurrentPage,
            pageSize: this.rollupPageSize,
            onPageChange: (newPage) => {
                this.rollupCurrentPage = newPage;
                this.renderRollupPage();
            },
            onPageSizeChange: (newSize) => {
                this.rollupPageSize = newSize;
                this.rollupCurrentPage = 1;
                this.renderRollupPage();
            }
        });
    },

    refreshCurrentUsage: function() {
        const tf = document.getElementById('uniselv-usage-timeframe')?.value || 'today';
        this.loadCurrentUsage(tf);
        this.loadServiceUsage('enduser');
        this.loadLiveProcesses();
    },

    // ==================== USAGE BY SERVICE (plan breakdown) ====================
    loadServiceUsage: function(role) {
        const admin = role === 'admin';
        const box = document.getElementById(admin ? 'admin-service-usage' : 'uniselv-service-usage');
        if (!box) return;
        const target = admin ? (this.selectedAdminUser || document.getElementById('admin-user-selector')?.value || '') : this.currentUser;
        if (admin && !target) return;
        box.setAttribute('aria-busy', 'true');
        const done = (err, res) => {
            box.removeAttribute('aria-busy');
            if (err || !res || res.error || res.success === false) {
                box.textContent = '';
                const p = document.createElement('p');
                p.className = 'uniselv-svc-usage-note bad';
                p.textContent = 'Usage by service is not available: ' + (err || (res && res.error) || 'unknown error');
                box.append(p);
                return;
            }
            this.renderServiceUsage(box, res);
        };
        if (admin && this.latestRead) this.latestRead('admin-service-usage', 'service_usage', { username: target }, done);
        else this.callApi('service_usage', { username: target }, done);
    },

    renderServiceUsage: function(box, res) {
        const el = (tag, attrs, text) => {
            const n = document.createElement(tag);
            Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
            if (text !== undefined && text !== null) n.textContent = String(text);
            return n;
        };
        const mib = v => (v >= 1024 ? (v / 1024).toFixed(2) + ' GB' : Math.round(v) + ' MB');
        const pct = v => (v === null || v === undefined) ? '' : (v < 0.1 && v > 0 ? '<0.1' : (Math.round(v * 10) / 10)) + '%';
        const bar = (value, title) => {
            const wrap = el('div', { class: 'uniselv-svc-bar', title: title || '' });
            const fill = el('span', {});
            const v = Math.max(0, Math.min(100, Number(value) || 0));
            fill.style.width = v + '%';
            if (v >= 85) fill.className = 'hot'; else if (v >= 60) fill.className = 'warm';
            wrap.append(fill);
            return wrap;
        };
        const lim = res.limits || {};
        const tot = res.totals || {};
        box.textContent = '';

        const head = el('div', { class: 'uniselv-svc-usage-totals' });
        const tile = (label, value, sub, share) => {
            const t = el('div', { class: 'uniselv-svc-tile' });
            t.append(el('span', { class: 'k' }, label), el('strong', {}, value), el('span', { class: 's' }, sub));
            if (share !== null && share !== undefined) t.append(bar(share, pct(share) + ' of plan'));
            return t;
        };
        head.append(
            tile('CPU now', (tot.cpu_percent || 0) + '%', lim.cpu_cores ? `Plan: ${lim.cpu_cores} CPU core(s) = ${Math.round(lim.cpu_cores * 100)}%` : 'Plan: no CPU cap', tot.cpu_plan_percent),
            tile('RAM now', mib(tot.mem_mib || 0), lim.mem_max_bytes ? `Plan: ${mib(lim.mem_max_bytes / 1048576)}` : 'Plan: no RAM cap', tot.mem_plan_percent),
            tile('Tasks', String(tot.processes || 0), lim.pids_max ? `Plan: ${lim.pids_max} (processes + threads)` : 'Plan: no task cap', lim.pids_max ? (tot.processes || 0) / lim.pids_max * 100 : null)
        );
        box.append(head);

        const rows = res.services || [];
        if (!rows.length) {
            box.append(el('p', { class: 'uniselv-svc-usage-note' }, 'Nothing is running for this account right now.'));
        } else {
            const wrap = el('div', { class: 'uniselv-table-wrap' });
            const table = el('table', { class: 'uniselv-table uniselv-svc-table' });
            const thead = el('thead', {});
            const hr = el('tr', {});
            ['Service', 'CPU', 'Share of plan CPU', 'RAM', 'Share of plan RAM', 'Tasks'].forEach((h, i) => hr.append(el('th', i ? { style: 'text-align:right' } : {}, h)));
            thead.append(hr);
            const tbody = el('tbody', {});
            rows.forEach(r => {
                const tr = el('tr', {});
                const name = el('td', {});
                name.append(el('strong', {}, r.label));
                const sub = (r.details || []).filter(Boolean).join(', ');
                name.append(el('div', { class: 'uniselv-svc-desc' }, r.description + (sub ? ' (' + sub + ')' : '')));
                const cpuShare = el('td', { style: 'text-align:right' });
                if (r.cpu_plan_percent !== null && r.cpu_plan_percent !== undefined) cpuShare.append(bar(r.cpu_plan_percent), el('small', {}, pct(r.cpu_plan_percent)));
                const memShare = el('td', { style: 'text-align:right' });
                if (r.mem_plan_percent !== null && r.mem_plan_percent !== undefined) memShare.append(bar(r.mem_plan_percent), el('small', {}, pct(r.mem_plan_percent)));
                tr.append(name, el('td', { style: 'text-align:right;font-weight:700' }, (r.cpu_percent || 0) + '%'), cpuShare,
                    el('td', { style: 'text-align:right;font-weight:600' }, mib(r.mem_mib || 0)), memShare,
                    el('td', { style: 'text-align:right' }, String(r.processes || 0)));
                tbody.append(tr);
            });
            table.append(thead, tbody);
            wrap.append(table);
            box.append(wrap);
        }
        (res.shared || []).forEach(s => {
            const gb = (s.bytes_sent || 0) / 1073741824;
            box.append(el('p', { class: 'uniselv-svc-usage-note' },
                `${s.label}: ${gb >= 1 ? gb.toFixed(2) + ' GB' : Math.round((s.bytes_sent || 0) / 1048576) + ' MB'} sent over ${s.connections || 0} connection(s). ${s.description}`));
        });
        box.append(el('p', { class: 'uniselv-svc-usage-note' }, res.note || ''));
        box.append(el('p', { class: 'uniselv-svc-usage-note muted' }, 'CPU 100% = one full CPU core, measured over the last refresh. RAM includes file cache that the system reclaims first. Tasks = processes and their threads, the unit of the plan\'s process limit.'));
    },

    loadLiveProcesses: function() {
        const tbody = document.getElementById('uniselv-live-processes-tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Refreshing live process table...</td></tr>';

        this.callApi('processes', { username: this.currentUser }, (err, res) => {
            if (err || res.error || !res.processes) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#b91c1c; padding:20px;">Failed to load processes: ${err || res.error}</td></tr>`;
                return;
            }

            const procs = res.processes;
            if (procs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No active background processes currently running for this account.</td></tr>';
                return;
            }

            let html = '';
            procs.forEach(p => {
                const cpuVal = (typeof p.cpu_percent === 'number') ? p.cpu_percent : 0;
                const cpuColor = (cpuVal > 50) ? '#dc2626' : ((cpuVal > 15) ? '#d97706' : 'var(--uniselv-text-main)');
                const memVal = p.mem_formatted || p.mem_mb || 0;
                const cmdEsc = this.escapeHtml(p.cmdline || p.comm || 'unknown');
                const tooltipEsc = this.escapeHtml(p.tooltip || p.cmdline || cmdEsc);

                html += `
                    <tr>
                        <td><strong>${p.pid}</strong></td>
                        <td>
                            <span class="uniselv-cmd-text" title="${tooltipEsc}">${cmdEsc}</span>
                        </td>
                        <td style="text-align:right; font-weight:700; color:${cpuColor};">${p.cpu_formatted || cpuVal + '%'}</td>
                        <td style="text-align:right; font-weight:600; color:#059669;" title="${p.rss_formatted || memVal + ' MB'}">${memVal}</td>
                        <td style="text-align:right;">
                            <button class="uniselv-btn btn-danger btn-sm uniselv-stop-proc-btn" onclick="UniselvResMan.stopProcess(${p.pid}, ${p.start_time})">Stop</button>
                        </td>
                    </tr>
                `;
            });
            tbody.innerHTML = html;
        });
    },

    renderUsage8Chart: function(title, points, unit, strokeColor, statText) {
        const card = document.createElement('div');
        card.className = 'uniselv-chart-card';

        const header = document.createElement('div');
        header.className = 'uniselv-chart-card-header';
        header.innerHTML = `
            <h6 class="uniselv-chart-title">${this.escapeHtml(title)}</h6>
            <span class="uniselv-chart-stat">${this.escapeHtml(statText || '')}</span>
        `;
        card.appendChild(header);

        if (!points || points.length < 2) {
            const empty = document.createElement('div');
            empty.innerText = 'No chart telemetry available for this range.';
            empty.style.padding = '30px';
            empty.style.textAlign = 'center';
            empty.style.color = '#94a3b8';
            card.appendChild(empty);
            return card;
        }

        const allNull = points.every(p => p.y === null || p.y === undefined);
        if (allNull) {
            const empty = document.createElement('div');
            empty.innerHTML = `<div style="padding: 34px 16px; text-align: center; color: var(--uniselv-text-muted); font-size: 0.82rem; line-height: 1.5;">
                <div style="font-weight: 600; color: var(--uniselv-text-muted); margin-bottom: 4px;">Metric Unavailable</div>
                Entry processes are not measured separately on this server; the process limit (NPROC) covers them.<br>Account concurrency is governed via <strong>Processes (NPROC)</strong>.
            </div>`;
            card.appendChild(empty);
            return card;
        }

        const width = 540;
        const height = 150;
        const padLeft = 45;
        const padRight = 20;
        const padTop = 20;
        const padBottom = 25;

        const cleanPoints = points.map(p => ({
            x: Number(p.x) || 0,
            y: (typeof p.y === 'number' && !isNaN(p.y)) ? p.y : 0,
            limit: (typeof p.limit === 'number' && !isNaN(p.limit)) ? p.limit : 0
        }));

        let maxY = 0;
        let limitY = 0;
        cleanPoints.forEach(p => {
            if (p.y > maxY) maxY = p.y;
            if (p.limit > limitY) limitY = p.limit;
        });
        maxY = Math.max(maxY, limitY, 1);
        maxY = (title === 'CPU (SPEED)' && limitY > 0) ? Math.max(maxY, limitY) : Math.ceil(maxY * 1.15);

        const minX = cleanPoints[0].x;
        const maxX = cleanPoints[cleanPoints.length - 1].x;
        const rangeX = Math.max(1, maxX - minX);

        const scaleX = (x) => padLeft + ((x - minX) / rangeX) * (width - padLeft - padRight);
        const scaleY = (y) => height - padBottom - (y / maxY) * (height - padTop - padBottom);

        let pathD = `M ${scaleX(cleanPoints[0].x)} ${scaleY(cleanPoints[0].y)}`;
        cleanPoints.forEach((p, idx) => {
            if (idx > 0) pathD += ` L ${scaleX(p.x)} ${scaleY(p.y)}`;
        });

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.style.width = '100%';
        svg.style.height = 'auto';
        svg.style.display = 'block';

        // Horizontal Gridlines
        for (let i = 0; i <= 3; i++) {
            const gridVal = Math.round((maxY / 3) * i);
            const yPos = scaleY(gridVal);
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', padLeft);
            line.setAttribute('x2', width - padRight);
            line.setAttribute('y1', yPos);
            line.setAttribute('y2', yPos);
            line.setAttribute('stroke', 'var(--uniselv-border, #e2e8f0)'); line.setAttribute('class', 'uniselv-chart-grid-line');
            line.setAttribute('stroke-width', '1');
            svg.appendChild(line);

            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', padLeft - 6);
            text.setAttribute('y', yPos + 3);
            text.setAttribute('text-anchor', 'end');
            text.setAttribute('font-size', '9');
            text.setAttribute('fill', '#94a3b8');
            text.textContent = gridVal;
            svg.appendChild(text);
        }

        // Limit Line (dashed red)
        if (limitY > 0) {
            const limYPos = scaleY(limitY);
            const limLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            limLine.setAttribute('x1', padLeft);
            limLine.setAttribute('x2', width - padRight);
            limLine.setAttribute('y1', limYPos);
            limLine.setAttribute('y2', limYPos);
            limLine.setAttribute('stroke', '#dc2626');
            limLine.setAttribute('stroke-width', '1.5');
            limLine.setAttribute('stroke-dasharray', '4 4');
            svg.appendChild(limLine);

            const limText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            limText.setAttribute('x', width - padRight);
            limText.setAttribute('y', limYPos - 4);
            limText.setAttribute('text-anchor', 'end');
            limText.setAttribute('font-size', '9');
            limText.setAttribute('fill', '#dc2626');
            limText.setAttribute('font-weight', '600');
            limText.textContent = `Limit: ${limitY} ${unit}`;
            svg.appendChild(limText);
        }

        // Telemetry Path
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathD);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', strokeColor);
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);

        card.appendChild(svg);
        return card;
    },

    loadHistory: function(range) {
        const chartContainer = document.getElementById('uniselv-history-charts');
        if (!chartContainer) return;
        chartContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--uniselv-text-muted);">Loading historical telemetry data...</div>';

        this.latestRead('enduser-history', 'history', { range, view: 'charts', username: this.currentUser }, (err, res) => {
            if (err || !res || res.error) {
                const message = String(err?.message || res?.error || this.translate('telemetry_offline', 'Telemetry offline'));
                this.showUsageError(chartContainer, [], message, () => this.loadHistory(range));
                return;
            }

            if (!res.points || res.points.length === 0) {
                chartContainer.innerHTML = '<div class="uniselv-card" style="text-align: center; color: var(--uniselv-text-muted); padding: 40px;">No historical telemetry recorded yet for this time window. Data collection is running.</div>';
                return;
            }

            this.renderChartsToContainer(chartContainer, res.points);
        });
    },

    // ==================== ADMIN USER ANALYTICS & CHARTS ====================
    selectedAdminUser: '',
    activeAdminUserSubtab: 'usage',

    inspectUserCharts: function(username) {
        this.inspectUserUsage(username);
    },

    inspectUserUsage: function(username) {
        this.switchTab('analytics');
        const sel = document.getElementById('admin-user-selector');
        if (sel) sel.value = username;
        this.onAdminUserSelected(username, 'usage');
    },

    inspectUserSnapshots: function(username) {
        this.switchTab('analytics');
        const sel = document.getElementById('admin-user-selector');
        if (sel) sel.value = username;
        this.onAdminUserSelected(username, 'snapshots');
    },

    switchAdminUserSubtab: function(subtab) {
        this.activeAdminUserSubtab = subtab;
        const usageBtn = document.getElementById('admin-subtab-usage');
        const snapsBtn = document.getElementById('admin-subtab-snapshots');
        const usageView = document.getElementById('admin-view-usage');
        const snapsView = document.getElementById('admin-view-snapshots');

        if (usageBtn) usageBtn.classList.toggle('active', subtab === 'usage');
        if (snapsBtn) snapsBtn.classList.toggle('active', subtab === 'snapshots');
        if (usageView) usageView.style.display = (subtab === 'usage') ? 'block' : 'none';
        if (snapsView) snapsView.style.display = (subtab === 'snapshots') ? 'block' : 'none';

        const targetUser = this.selectedAdminUser || document.getElementById('admin-user-selector')?.value || '';
        if (!targetUser) return;

        if (subtab === 'usage') {
            this.loadAdminUserUsage();
            this.loadServiceUsage('admin');
            this.loadAdminUserProcesses();
        } else if (subtab === 'snapshots') {
            this.loadAdminSnapshotsIndex();
        }
    },

    onAdminUserSelected: function(username, subview) {
        if (!username) {
            const sel = document.getElementById('admin-user-selector');
            username = sel ? sel.value : '';
        }
        this.selectedAdminUser = username;
        const userDisplay = document.getElementById('admin-usage-selected-user');
        if (userDisplay) userDisplay.innerText = username;

        const targetSubview = subview || this.activeAdminUserSubtab || 'usage';
        this.switchAdminUserSubtab(targetSubview);
    },

    refreshAdminUserUsage: function() {
        const tf = document.getElementById('admin-usage-timeframe')?.value || 'today';
        this.loadAdminUserUsage(tf);
        this.loadServiceUsage('admin');
        this.loadAdminUserProcesses();
    },

    adminHourlyUsageRecords: [],
    adminRollupCurrentPage: 1,
    adminRollupPageSize: 12,

    loadAdminUserUsage: function(timeframe) {
        timeframe = timeframe || document.getElementById('admin-usage-timeframe')?.value || 'today';
        const targetUser = this.selectedAdminUser || document.getElementById('admin-user-selector')?.value || '';
        if (!targetUser) return;

        const totalTbody = document.getElementById('admin-account-total-tbody');
        const gridEl = document.getElementById('admin-usage-8charts-grid');
        const rollupTbody = document.getElementById('admin-usage-rollup-tbody');
        this.adminHourlyUsageRecords = [];
        document.getElementById('admin-usage-rollup-pagination')?.replaceChildren();

        if (totalTbody) totalTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Loading account totals for ' + this.escapeHtml(targetUser) + '...</td></tr>';
        if (gridEl) gridEl.innerHTML = '<div style="grid-column: 1 / -1; text-align:center; color: var(--uniselv-text-muted); padding:40px; background: var(--uniselv-bg-card); border:1px solid var(--uniselv-border); border-radius:8px;">Loading 8 resource telemetry charts...</div>';
        if (rollupTbody) rollupTbody.innerHTML = '<tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">Loading hourly usage records...</td></tr>';

        this.latestRead('admin-usage', 'history', { range: timeframe, username: targetUser }, (err, res) => {
            if (err || !res || res.error) {
                const message = String(err?.message || res?.error || this.translate('telemetry_offline', 'Telemetry offline'));
                this.showUsageError(gridEl, [[totalTbody, 4], [rollupTbody, 20]], message, () => this.loadAdminUserUsage(timeframe));
                return;
            }

            // 1. Render Account Total Card
            if (totalTbody) {
                const totals = res.account_total || [];
                if (totals.length === 0) {
                    totalTbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:16px;">No account totals recorded.</td></tr>';
                } else {
                    let html = '';
                    totals.forEach(r => {
                        const faultHtml = (r.fault > 0) ? `<span class="uniselv-fault-badge">${r.fault}</span>` : '0';
                        let usageStr = r.usage;
                        if (typeof usageStr === 'string' && usageStr.includes('B/s')) {
                            const parts = usageStr.split(' ');
                            const num = parseFloat(parts[0]);
                            if (!isNaN(num)) {
                                usageStr = (num >= 100 ? num.toFixed(1) : num.toFixed(2)) + ' ' + (parts.slice(1).join(' ') || 'B/s');
                            }
                        }
                        html += `
                            <tr>
                                <td style="font-weight:600; color: var(--uniselv-text-main);">${this.escapeHtml(r.desc)}</td>
                                <td style="font-weight:600;">${this.escapeHtml(usageStr)}</td>
                                <td style="color: var(--uniselv-text-muted);">${this.escapeHtml(r.limit)}</td>
                                <td>${faultHtml}</td>
                            </tr>
                        `;
                    });
                    totalTbody.innerHTML = html;
                }
            }

            // 2. Render 8 Interactive Charts Grid
            if (gridEl) {
                gridEl.innerHTML = '';
                const pts = res.points || [];
                if (pts.length < 2) {
                    gridEl.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; color: var(--uniselv-text-muted); padding:40px; background: var(--uniselv-bg-card); border:1px solid var(--uniselv-border); border-radius:8px;">Not enough telemetry points collected for <strong>${this.escapeHtml(targetUser)}</strong> in this timeframe yet. Telemetry daemon is actively sampling.</div>`;
                } else {
                    // Chart 1: CPU (SPEED)
                    const cpuData = pts.map(p => ({ x: p.t, y: p.speed, limit: p.limit_speed }));
                    const cpuAvg = (cpuData.reduce((s, p) => s + p.y, 0) / cpuData.length).toFixed(1);
                    const cpuMax = Math.max(...cpuData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_cpu', 'CPU usage') + ' (100% = 1 vCPU)', cpuData, '%', '#2563eb', `Plotted avg: ${cpuAvg}% | max: ${cpuMax}%`));

                    // Chart 2: Virtual memory (RAM + Swap)
                    const vmemData = pts.map(p => ({ x: p.t, y: p.vmem, limit: p.limit_vmem }));
                    const vmemMax = Math.max(...vmemData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_vmem', 'Virtual memory (RAM + Swap)'), vmemData, 'MiB', '#6366f1', `Plotted max: ${vmemMax} MiB; historical limit unavailable`));

                    // Chart 3: Physical memory
                    const pmemData = pts.map(p => ({ x: p.t, y: p.pmem, limit: p.limit_pmem }));
                    const pmemMax = Math.max(...pmemData.map(p => p.y)).toFixed(1);
                    const pmemAvg = (pmemData.reduce((s, p) => s + p.y, 0) / pmemData.length).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_mem', 'Memory usage'), pmemData, 'MiB', '#059669', `Plotted avg: ${pmemAvg} MiB | max: ${pmemMax} MiB`));

                    // Chart 4: IO
                    const ioData = pts.map(p => ({ x: p.t, y: p.io, limit: p.limit_io }));
                    const ioMax = Math.max(...ioData.map(p => p.y)).toFixed(1);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_io', 'Disk throughput'), ioData, 'KiB/s', '#d97706', `Plotted max: ${ioMax} KiB/s`));

                    // Chart 5: IOPS
                    const iopsData = pts.map(p => ({ x: p.t, y: p.iops, limit: p.limit_iops }));
                    const iopsMax = Math.max(...iopsData.map(p => p.y)).toFixed(0);
                    gridEl.appendChild(this.renderUsage8Chart('IOPS', iopsData, 'iops', '#0891b2', `Max: ${iopsMax} iops`));

                    // Chart 6: Entry processes
                    const epData = pts.map(p => ({ x: p.t, y: p.ep, limit: p.limit_ep }));
                    const hasEp = pts.some(p => p.ep !== null && p.ep !== undefined);
                    const epStat = hasEp ? `Max: ${Math.max(...epData.filter(p => p.y !== null).map(p => p.y)).toFixed(1)} EP` : 'N/A (Governed via NPROC)';
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_ep', 'Entry processes'), epData, 'EP', '#7c3aed', epStat));

                    // Chart 7: Processes
                    const nprocData = pts.map(p => ({ x: p.t, y: p.nproc, limit: p.limit_nproc }));
                    const nprocMax = Math.max(...nprocData.map(p => p.y));
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_tasks', 'Active tasks and threads'), nprocData, 'procs', '#4f46e5', `Max: ${nprocMax}`));

                    // Chart 8: Faults
                    const faultData = pts.map(p => ({ x: p.t, y: p.faults, limit: 0 }));
                    const faultTot = faultData.reduce((s, p) => s + p.y, 0);
                    gridEl.appendChild(this.renderUsage8Chart(this.translate('chart_faults', 'Faults'), faultData, 'events', '#dc2626', `Total: ${faultTot} events`));
                }
            }

            // 3. Hourly Rollup Table
            this.adminHourlyUsageRecords = res.hourly_usage || [];
            this.adminRollupCurrentPage = 1;
            this.renderAdminRollupPage();
        });
    },

    renderAdminRollupPage: function() {
        const rollupTbody = document.getElementById('admin-usage-rollup-tbody');
        if (!rollupTbody) return;

        const hourly = this.adminHourlyUsageRecords || [];
        if (hourly.length === 0) {
            rollupTbody.innerHTML = '<tr><td colspan="20" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No historical telemetry records logged yet for this period.</td></tr>';
            const pag = document.getElementById('admin-usage-rollup-pagination');
            if (pag) pag.innerHTML = '';
            return;
        }

        const startIdx = (this.adminRollupCurrentPage - 1) * this.adminRollupPageSize;
        const pageItems = hourly.slice(startIdx, startIdx + this.adminRollupPageSize);

        let html = '';
        pageItems.forEach(h => {
            const sf = (h.speed && h.speed.f > 0) ? `<span class="uniselv-fault-badge">${h.speed.f}</span>` : '0';
            const mf = (h.pmem && h.pmem.f > 0) ? `<span class="uniselv-fault-badge">${h.pmem.f}</span>` : '0';
            const nf = (h.nproc && h.nproc.f > 0) ? `<span class="uniselv-fault-badge">${h.nproc.f}</span>` : '0';

            let ioAvg = (h.io && h.io.a) ? String(h.io.a) : '0 B/s';
            if (ioAvg.includes('B/s')) {
                const parts = ioAvg.split(' ');
                const num = parseFloat(parts[0]);
                if (!isNaN(num)) {
                    ioAvg = (num >= 100 ? num.toFixed(1) : num.toFixed(2)) + ' ' + (parts.slice(1).join(' ') || 'B/s');
                }
            }

            html += `
                <tr>
                    <td>${this.escapeHtml(h.from_time)}</td>
                    <td>${this.escapeHtml(h.to_time)}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.speed.a}</td><td>${h.speed.l}</td><td>${sf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.pmem.a}</td><td>${h.pmem.l}</td><td>${mf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${ioAvg}</td><td>${h.io.l}</td><td>${h.io.f}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.ep.a}</td><td>${h.ep.l}</td><td>${h.ep.f}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.nproc.a}</td><td>${h.nproc.l}</td><td>${nf}</td>
                    <td style="border-left: 1px solid var(--uniselv-border);">${h.iops.a}</td><td>${h.iops.l}</td><td>${h.iops.f}</td>
                </tr>
            `;
        });
        rollupTbody.innerHTML = html;

        UniselvPagination.render({
            containerId: 'admin-usage-rollup-pagination',
            totalItems: hourly.length,
            currentPage: this.adminRollupCurrentPage,
            pageSize: this.adminRollupPageSize,
            onPageChange: (newPage) => {
                this.adminRollupCurrentPage = newPage;
                this.renderAdminRollupPage();
            },
            onPageSizeChange: (newSize) => {
                this.adminRollupPageSize = newSize;
                this.adminRollupCurrentPage = 1;
                this.renderAdminRollupPage();
            }
        });
    },

    loadAdminUserProcesses: function() {
        const tbody = document.getElementById('admin-live-processes-tbody');
        if (!tbody) return;
        const targetUser = this.selectedAdminUser || document.getElementById('admin-user-selector')?.value || '';
        if (!targetUser) return;

        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Refreshing live process table for ' + this.escapeHtml(targetUser) + '...</td></tr>';

        this.latestRead('admin-processes', 'processes', { username: targetUser }, (err, res) => {
            if (err || res.error || !res.processes) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#b91c1c; padding:20px;">Failed to load processes: ${err || res.error}</td></tr>`;
                return;
            }

            const procs = res.processes;
            if (procs.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--uniselv-text-muted); padding:24px;">No active background processes currently running for <strong>${this.escapeHtml(targetUser)}</strong>.</td></tr>`;
                return;
            }

            let html = '';
            procs.forEach(p => {
                const cpuVal = (typeof p.cpu_percent === 'number') ? p.cpu_percent : 0;
                const cpuColor = (cpuVal > 50) ? '#dc2626' : ((cpuVal > 15) ? '#d97706' : 'var(--uniselv-text-main)');
                const memVal = p.mem_formatted || p.mem_mb || 0;
                const cmdEsc = this.escapeHtml(p.cmdline || p.comm || 'unknown');
                const tooltipEsc = this.escapeHtml(p.tooltip || p.cmdline || cmdEsc);

                html += `
                    <tr>
                        <td><strong>${p.pid}</strong></td>
                        <td>
                            <span class="uniselv-cmd-text" title="${tooltipEsc}">${cmdEsc}</span>
                        </td>
                        <td style="text-align:right; font-weight:700; color:${cpuColor};">${p.cpu_formatted || cpuVal + '%'}</td>
                        <td style="text-align:right; font-weight:600; color:#059669;" title="${p.rss_formatted || memVal + ' MB'}">${memVal}</td>
                        <td style="text-align:right;">
                            <button class="uniselv-btn btn-danger btn-sm uniselv-stop-proc-btn" onclick="UniselvResMan.stopProcess(${p.pid}, ${p.start_time}, '${targetUser}')">Stop</button>
                        </td>
                    </tr>
                `;
            });
            tbody.innerHTML = html;
        });
    },

    renderSvgChart: function(title, points, unit, strokeColor) {
        const card = document.createElement('div');
        card.className = 'uniselv-card';
        card.style.marginBottom = '20px';

        const header = document.createElement('div');
        header.style.display = 'flex';
        header.style.justifyContent = 'space-between';
        header.style.alignItems = 'center';
        header.style.marginBottom = '12px';
        header.innerHTML = `<h5 style="font-weight: 700; margin: 0; font-size: 0.95rem; text-transform: uppercase; color: var(--uniselv-text-main);">${title}</h5>
                            <span style="font-size: 0.8rem; color: var(--uniselv-text-muted); font-weight: 500;">${points.length} points</span>`;
        card.appendChild(header);

        if (points.length < 2) {
            const empty = document.createElement('div');
            empty.innerText = 'Not enough samples to construct vector curve.';
            empty.style.padding = '30px';
            empty.style.color = '#94a3b8';
            card.appendChild(empty);
            return card;
        }

        const width = 800;
        const height = 180;
        const padX = 45;
        const padY = 25;

        // Clean and sanitize numbers
        const cleanPoints = points.map(p => ({
            x: Number(p.x) || 0,
            y: (typeof p.y === 'number' && !isNaN(p.y)) ? p.y : 0,
            limit: (typeof p.limit === 'number' && !isNaN(p.limit)) ? p.limit : 0
        }));

        let maxY = 0;
        let limitY = 0;
        cleanPoints.forEach(p => {
            if (p.y > maxY) maxY = p.y;
            if (p.limit > limitY) limitY = p.limit;
        });
        maxY = Math.max(maxY, limitY, 1);
        maxY = Math.ceil(maxY * 1.15); // headroom

        const minX = cleanPoints[0].x;
        const maxX = cleanPoints[cleanPoints.length - 1].x;
        const rangeX = Math.max(1, maxX - minX);

        const scaleX = (x) => {
            const val = Number(x) || 0;
            return padX + ((val - minX) / rangeX) * (width - 2 * padX);
        };
        const scaleY = (y) => {
            const val = Number(y) || 0;
            return height - padY - (val / maxY) * (height - 2 * padY);
        };

        let pathD = `M ${scaleX(cleanPoints[0].x)} ${scaleY(cleanPoints[0].y)}`;
        cleanPoints.forEach((p, idx) => {
            if (idx > 0) {
                pathD += ` L ${scaleX(p.x)} ${scaleY(p.y)}`;
            }
        });

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.style.width = '100%';
        svg.style.height = 'auto';

        // Draw horizontal grid lines
        for (let i = 0; i <= 3; i++) {
            const gridVal = Math.round((maxY / 3) * i);
            const yPos = scaleY(gridVal);
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', padX);
            line.setAttribute('x2', width - padX);
            line.setAttribute('y1', yPos);
            line.setAttribute('y2', yPos);
            line.setAttribute('stroke', '#f1f5f9');
            line.setAttribute('stroke-width', '1');
            svg.appendChild(line);

            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', padX - 8);
            text.setAttribute('y', yPos + 4);
            text.setAttribute('text-anchor', 'end');
            text.setAttribute('font-size', '10');
            text.setAttribute('fill', '#475569');
            text.textContent = gridVal;
            svg.appendChild(text);
        }

        // Time ticks use the same scale as the samples, including gaps in collection.
        const tickFormat = new Intl.DateTimeFormat(undefined, rangeX >= 86400
            ? {month: 'short', day: 'numeric'}
            : {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
        for (let i = 0; i < 4; i++) {
            const epoch = minX + rangeX * i / 3;
            const tick = document.createElementNS(svg.namespaceURI, 'text');
            tick.setAttribute('x', scaleX(epoch));
            tick.setAttribute('y', height - 7);
            tick.setAttribute('text-anchor', i === 0 ? 'start' : i === 3 ? 'end' : 'middle');
            tick.setAttribute('font-size', '12');
            tick.setAttribute('fill', '#475569');
            tick.textContent = tickFormat.format(epoch * 1000);
            svg.appendChild(tick);
        }

        // Draw Limit Line if present
        if (limitY > 0) {
            const limitYPos = scaleY(limitY);
            const limLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            limLine.setAttribute('x1', padX);
            limLine.setAttribute('x2', width - padX);
            limLine.setAttribute('y1', limitYPos);
            limLine.setAttribute('y2', limitYPos);
            limLine.setAttribute('stroke', '#dc2626');
            limLine.setAttribute('stroke-width', '1.5');
            limLine.setAttribute('stroke-dasharray', '4 4');
            svg.appendChild(limLine);

            const limText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            limText.setAttribute('x', width - padX);
            limText.setAttribute('y', limitYPos - 6);
            limText.setAttribute('text-anchor', 'end');
            limText.setAttribute('font-size', '10');
            limText.setAttribute('fill', '#dc2626');
            limText.setAttribute('font-weight', '600');
            limText.textContent = `Limit: ${limitY} ${unit}`;
            svg.appendChild(limText);
        }

        // Draw Telemetry Line
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathD);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', strokeColor);
        path.setAttribute('stroke-width', '2.5');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);

        card.appendChild(svg);
        const detail = document.createElement('label');
        detail.className = 'uniselv-chart-inspector';
        const output = document.createElement('output');
        output.setAttribute('aria-live', 'off');
        const range = document.createElement('input');
        range.type = 'range';
        range.min = '0';
        range.max = String(cleanPoints.length - 1);
        range.value = range.max;
        range.setAttribute('aria-label', title + ' · ' + this.translate('chart_sample', 'Inspect sample'));
        const dateFormat = new Intl.DateTimeFormat(undefined, {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit',
            minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short'
        });
        const formatSample = point => dateFormat.format(point.x * 1000) + ' · ' + point.y + ' ' + unit;
        const marker = document.createElementNS(svg.namespaceURI, 'circle');
        marker.setAttribute('r', '4');
        marker.setAttribute('fill', strokeColor);
        marker.setAttribute('stroke', 'white');
        marker.setAttribute('aria-hidden', 'true');
        svg.appendChild(marker);
        const showSample = () => {
            const point = cleanPoints[Number(range.value)];
            output.textContent = formatSample(point);
            range.setAttribute('aria-valuetext', output.textContent);
            marker.setAttribute('cx', scaleX(point.x));
            marker.setAttribute('cy', scaleY(point.y));
        };
        range.addEventListener('input', showSample);
        detail.append(this.translate('chart_sample', 'Inspect sample'), range, output);
        card.appendChild(detail);
        showSample();
        return card;
    },

    stopProcess: function(pid, startTime, targetUser) {
        const u = targetUser || (this.isAdmin ? (this.selectedAdminUser || document.getElementById('admin-user-selector')?.value) : this.currentUser);
        UniselvModal.confirm({
            title: `Terminate Process ${pid}?`,
            message: `Are you sure you want to stop this process? The system will verify process ownership and start-time identity to guard against PID reuse.`,
            icon: 'danger',
            confirmText: 'Stop Process',
            isDanger: true,
            onConfirm: () => {
                this.callApi('stop_process', { pid: pid, start_time: startTime, username: u }, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Error stopping process: ${err || res.error}`);
                    } else {
                        UniselvNotify.success(res.message || 'Process stopped successfully');
                        if (this.isAdmin) {
                            setTimeout(() => this.loadAdminUserProcesses(), 1000);
                        } else {
                            setTimeout(() => this.loadLiveProcesses(), 1000);
                        }
                    }
                });
            }
        });
    },

    // ==================== CPANEL SNAPSHOTS ENGINE ====================
    adminSnapshotsState: {
        username: '',
        available_dates: [],
        selected_date: '',
        snapshots: [],
        current_snapshot: null,
        active_subtab: 'procs'
    },

    enduserSnapshotsState: {
        username: '',
        available_dates: [],
        selected_date: '',
        snapshots: [],
        current_snapshot: null,
        active_subtab: 'procs'
    },

    loadAdminSnapshotsIndex: function(date, snapshotId) {
        const username = this.selectedAdminUser || document.getElementById('admin-user-selector')?.value || '';
        if (!username) return;
        this.adminSnapshotsState.username = username;
        this.fetchSnapshotsIndex(username, date, snapshotId, 'admin');
    },

    loadEnduserSnapshotsIndex: function(date, snapshotId) {
        this.fetchSnapshotsIndex(this.currentUser, date, snapshotId, 'enduser');
    },

    fetchSnapshotsIndex: function(username, date, snapshotId, role) {
        const params = { username: username };
        if (date) params.date = date;
        if (snapshotId) params.snapshot_id = snapshotId;

        const contentEl = document.getElementById(`${role}-snap-content`);
        if (contentEl) contentEl.innerHTML = '<div style="text-align:center; padding:30px; color: var(--uniselv-text-muted);">Loading snapshot records...</div>';

        this.latestRead(role + '-snapshots', 'snapshots_index', params, (err, res) => {
            const state = (role === 'admin') ? this.adminSnapshotsState : this.enduserSnapshotsState;
            if (err || res.error) {
                if (contentEl) contentEl.innerHTML = `<div style="color:#b91c1c; padding:20px;">Failed to load snapshots: ${err || res.error}</div>`;
                return;
            }

            state.available_dates = res.available_dates || [];
            state.selected_date = res.selected_date || '';
            state.snapshots = res.snapshots || [];
            state.current_snapshot = res.current_snapshot || null;

            this.updateSnapshotToolbar(role);
            this.renderSnapshotContent(role);
        });
    },

    updateSnapshotToolbar: function(role) {
        const state = (role === 'admin') ? this.adminSnapshotsState : this.enduserSnapshotsState;
        const dateSel = document.getElementById(`${role}-snap-date-select`);
        const timeSel = document.getElementById(`${role}-snap-time-select`);
        const badgeEl = document.getElementById(`${role}-snap-trigger-badge`);
        const prevBtn = document.getElementById(`${role}-snap-prev-btn`);
        const nextBtn = document.getElementById(`${role}-snap-next-btn`);

        if (dateSel) {
            if (!state.available_dates || state.available_dates.length === 0) {
                dateSel.innerHTML = '<option value="">No snapshots recorded</option>';
            } else {
                let html = '';
                state.available_dates.forEach(d => {
                    const sel = (d.date === state.selected_date) ? 'selected' : '';
                    html += `<option value="${d.date}" ${sel}>${d.label} (${d.count})</option>`;
                });
                dateSel.innerHTML = html;
            }
        }

        if (timeSel) {
            if (!state.snapshots || state.snapshots.length === 0) {
                timeSel.innerHTML = '<option value="">No snapshots</option>';
            } else {
                let html = '';
                const curId = state.current_snapshot ? state.current_snapshot.id : null;
                state.snapshots.forEach(s => {
                    const sel = (s.id === curId) ? 'selected' : '';
                    html += `<option value="${s.id}" ${sel}>${s.time_str} - [${(s.trigger_type || 'snap').toUpperCase()}]</option>`;
                });
                timeSel.innerHTML = html;
            }
        }

        if (badgeEl && state.current_snapshot) {
            const t = state.current_snapshot.trigger_type || 'INCIDENT';
            const isCrit = (t === 'oom_kill' || t === 'cpu_throttle');
            badgeEl.className = 'uniselv-badge ' + (isCrit ? 'badge-critical' : 'badge-normal');
            badgeEl.innerText = t.toUpperCase();
        }

        // Prev / Next button state
        if (state.snapshots && state.snapshots.length > 0 && state.current_snapshot) {
            const curIdx = state.snapshots.findIndex(s => s.id === state.current_snapshot.id);
            if (prevBtn) prevBtn.disabled = (curIdx <= 0);
            if (nextBtn) nextBtn.disabled = (curIdx >= state.snapshots.length - 1);
        } else {
            if (prevBtn) prevBtn.disabled = true;
            if (nextBtn) nextBtn.disabled = true;
        }
    },

    onAdminSnapshotDateChange: function(date) {
        this.loadAdminSnapshotsIndex(date);
    },

    onEnduserSnapshotDateChange: function(date) {
        this.loadEnduserSnapshotsIndex(date);
    },

    onAdminSnapshotTimeChange: function(snapId) {
        this.fetchSnapshotDetail(this.adminSnapshotsState.username, snapId, 'admin');
    },

    onEnduserSnapshotTimeChange: function(snapId) {
        this.fetchSnapshotDetail(this.currentUser, snapId, 'enduser');
    },

    adminPrevSnapshot: function() {
        this.navigateSnapshot('admin', -1);
    },

    adminNextSnapshot: function() {
        this.navigateSnapshot('admin', 1);
    },

    enduserPrevSnapshot: function() {
        this.navigateSnapshot('enduser', -1);
    },

    enduserNextSnapshot: function() {
        this.navigateSnapshot('enduser', 1);
    },

    navigateSnapshot: function(role, delta) {
        const state = (role === 'admin') ? this.adminSnapshotsState : this.enduserSnapshotsState;
        if (!state.current_snapshot || !state.snapshots || state.snapshots.length === 0) return;
        const curIdx = state.snapshots.findIndex(s => s.id === state.current_snapshot.id);
        const nextIdx = curIdx + delta;
        if (nextIdx >= 0 && nextIdx < state.snapshots.length) {
            const nextSnap = state.snapshots[nextIdx];
            const username = (role === 'admin') ? state.username : this.currentUser;
            this.fetchSnapshotDetail(username, nextSnap.id, role);
        }
    },

    fetchSnapshotDetail: function(username, snapId, role) {
        const contentEl = document.getElementById(`${role}-snap-content`);
        if (contentEl) contentEl.innerHTML = '<div style="text-align:center; padding:30px; color: var(--uniselv-text-muted);">Loading snapshot details...</div>';

        this.latestRead(role + '-snapshots', 'snapshot_detail', { username: username, snapshot_id: snapId }, (err, res) => {
            const state = (role === 'admin') ? this.adminSnapshotsState : this.enduserSnapshotsState;
            if (err || res.error || !res.snapshot) {
                if (contentEl) contentEl.innerHTML = `<div style="color:#b91c1c; padding:20px;">Failed to load snapshot details: ${err || res.error}</div>`;
                return;
            }
            state.current_snapshot = res.snapshot;
            this.updateSnapshotToolbar(role);
            this.renderSnapshotContent(role);
        });
    },

    setAdminSnapshotSubtab: function(subtab) {
        this.adminSnapshotsState.active_subtab = subtab;
        document.querySelectorAll('#admin-snapshots-section .uniselv-cpanel-subtab').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-subtab') === subtab);
        });
        this.renderSnapshotContent('admin');
    },

    setEnduserSnapshotSubtab: function(subtab) {
        this.enduserSnapshotsState.active_subtab = subtab;
        document.querySelectorAll('#tab-snapshots .uniselv-cpanel-subtab').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-subtab') === subtab);
        });
        this.renderSnapshotContent('enduser');
    },

    renderSnapshotContent: function(role) {
        const state = (role === 'admin') ? this.adminSnapshotsState : this.enduserSnapshotsState;
        const container = document.getElementById(`${role}-snap-content`);
        if (!container) return;

        const snap = state.current_snapshot;
        if (!snap) {
            container.innerHTML = `
                <div class="uniselv-empty-box">
                    <div class="uniselv-empty-icon">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                    </div>
                    <div class="uniselv-empty-title">No Diagnostic Snapshots Recorded</div>
                    <div class="uniselv-empty-desc">No threshold breaches, CPU throttling, or memory limits were exceeded on this date. Automated incident snapshots trigger only when an account exhausts allocated resources.</div>
                </div>
            `;
            return;
        }

        const subtab = state.active_subtab || 'procs';

        if (subtab === 'procs') {
            const procs = snap.processes || [];
            if (procs.length === 0) {
                container.innerHTML = `
                    <div class="uniselv-empty-box">
                        <div class="uniselv-empty-title">Zero Active Tenant Processes</div>
                        <div class="uniselv-empty-desc">No customer worker processes were executing in this cgroup at the moment of snapshot capture.</div>
                    </div>
                `;
                return;
            }

            let html = `
                <div class="uniselv-table-wrap">
                    <table class="uniselv-table" style="margin-bottom:0;">
                        <thead>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                                <th style="width:90px;">PID</th>
                                <th>CMD</th>
                                <th style="width:110px; text-align:right;">CPU</th>
                                <th style="width:110px; text-align:right;">MEM</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            procs.forEach(p => {
                const cpuVal = (typeof p.cpu_percent === 'number') ? p.cpu_percent : 0;
                const cpuColor = (cpuVal > 50) ? '#dc2626' : ((cpuVal > 15) ? '#d97706' : 'var(--uniselv-text-main)');
                const memVal = p.mem_formatted || p.mem_mb || 0;
                const cmdEsc = this.escapeHtml(p.cmdline || p.comm || 'unknown');
                const tooltipEsc = this.escapeHtml(p.tooltip || p.cmdline || cmdEsc);

                html += `
                    <tr>
                        <td><strong>${p.pid}</strong></td>
                        <td>
                            <span class="uniselv-cmd-text" title="${tooltipEsc}">${cmdEsc}</span>
                        </td>
                        <td style="text-align:right; font-weight:700; color:${cpuColor};">${p.cpu_formatted || cpuVal + '%'}</td>
                        <td style="text-align:right; font-weight:600; color:#059669;" title="${p.rss_formatted || memVal + ' MB'}">${memVal}</td>
                    </tr>
                `;
            });

            html += `
                        </tbody>
                    </table>
                </div>
            `;
            container.innerHTML = html;

        } else if (subtab === 'db') {
            const dbList = snap.db_diagnostics || [];
            if (dbList.length === 0) {
                container.innerHTML = `
                    <div class="uniselv-empty-box">
                        <div class="uniselv-empty-title">No Active Database Queries Detected</div>
                        <div class="uniselv-empty-desc">No slow or active MySQL/MariaDB database queries were executing during this snapshot timestamp.</div>
                    </div>
                `;
                return;
            }

            let html = `
                <div class="uniselv-table-wrap">
                    <table class="uniselv-table" style="margin-bottom:0;">
                        <thead>
                            <tr style="background: var(--uniselv-bg-subtle); font-size:0.8rem; text-transform:uppercase; color: var(--uniselv-text-muted);">
                                <th style="width:70px;">ID</th>
                                <th>User</th>
                                <th>Database</th>
                                <th>Command</th>
                                <th style="width:80px;">Time</th>
                                <th style="width:90px;">State</th>
                                <th>Sanitized Query</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            dbList.forEach(q => {
                html += `
                    <tr>
                        <td><strong>${q.id}</strong></td>
                        <td><span class="uniselv-badge badge-normal">${this.escapeHtml(q.user || '')}</span></td>
                        <td>${this.escapeHtml(q.db || 'none')}</td>
                        <td>${this.escapeHtml(q.command || '')}</td>
                        <td>${q.time_seconds || 0}s</td>
                        <td>${this.escapeHtml(q.state || '')}</td>
                        <td><code style="font-size:0.8rem; background: var(--uniselv-bg-subtle); padding:2px 6px; border-radius:4px; max-width:400px; display:inline-block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${this.escapeHtml(q.query || '')}</code></td>
                    </tr>
                `;
            });

            html += `
                        </tbody>
                    </table>
                </div>
            `;
            container.innerHTML = html;

        } else if (subtab === 'http') {
            const webList = snap.web_diagnostics || [];
            if (webList.length === 0) {
                container.innerHTML = `
                    <div class="uniselv-empty-box">
                        <div class="uniselv-empty-title">No Concurrent Inbound HTTP Traces</div>
                        <div class="uniselv-empty-desc">Web server access logs showed no active or hung inbound HTTP connections at this snapshot capture point.</div>
                    </div>
                `;
                return;
            }

            let html = '<div class="uniselv-code-block" style="max-height:360px; overflow-y:auto; overflow-x:auto; word-break:break-all; white-space:pre-wrap; line-height:1.6; margin:0; padding:14px;">';
            webList.forEach(w => {
                const rawEsc = this.escapeHtml(w.raw || JSON.stringify(w));
                html += `<div style="margin-bottom:3px; word-break:break-all; overflow-wrap:anywhere;">${rawEsc}</div>`;
            });
            html += '</div>';
            container.innerHTML = html;
        }
    },

    escapeHtml: function(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    activeEnduserRange: '24h',

    exportReport: function() {
        const range = this.activeEnduserRange || '24h';
        this.callApi('export_report', { range: range }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to export report: ${err || res.error}`);
                return;
            }
            const blob = new Blob([JSON.stringify(res.report, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `uniselv-resource-report-${this.currentUser}-${range}-${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            UniselvNotify.success(`Resource audit report (${range}) downloaded successfully.`, 'Export Complete');
        });
    },

    // ==================== ENDUSER NOTIFICATIONS & INCIDENTS ====================
    notifEvents: [],
    notifFilter: 'all',
    notifCurrentPage: 1,
    notifPageSize: 10,

    loadEnduserNotifications: function() {
        const tbody = document.getElementById('uniselv-notifs-tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color: var(--uniselv-text-muted); padding:20px;">Refreshing incident events...</td></tr>';

        this.callApi('notifications', {}, (err, res) => {
            if (err || res.error) {
                tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#b91c1c; padding:20px;">Failed to load events: ${err || res.error}</td></tr>`;
                return;
            }

            this.notifEvents = res.events || [];
            const badge = document.getElementById('uniselv-notif-count-badge');
            if (badge) {
                badge.innerText = this.notifEvents.length;
            }
            this.notifCurrentPage = 1;
            this.renderNotificationsPage();
        });
    },

    filterNotifications: function(val) {
        this.notifFilter = val || 'all';
        this.notifCurrentPage = 1;
        this.renderNotificationsPage();
    },

    renderNotificationsPage: function() {
        const tbody = document.getElementById('uniselv-notifs-tbody');
        if (!tbody) return;

        const all = this.notifEvents || [];
        const filtered = all.filter(e => {
            const st = (e.status || 'unread').toLowerCase();
            if (this.notifFilter === 'unread') return st === 'unread';
            if (this.notifFilter === 'read') return st === 'read';
            if (this.notifFilter === 'dismissed') return st === 'dismissed';
            return true;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding:0; border:none;">
                        <div class="uniselv-empty-box">
                            <div class="uniselv-empty-icon">
                                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                            </div>
                            <div class="uniselv-empty-title">No Incident Events</div>
                            <div class="uniselv-empty-desc">No resource threshold warnings or throttling events match this filter. All hosting limits are currently respected.</div>
                        </div>
                    </td>
                </tr>
            `;
            const pag = document.getElementById('uniselv-notif-pagination');
            if (pag) pag.innerHTML = '';
            return;
        }

        const totalItems = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / this.notifPageSize));
        this.notifCurrentPage = Math.min(Math.max(1, this.notifCurrentPage), totalPages);

        const startIdx = (this.notifCurrentPage - 1) * this.notifPageSize;
        const pageItems = filtered.slice(startIdx, startIdx + this.notifPageSize);

        let html = '';
        const eventTime = new Intl.DateTimeFormat('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short'
        });
        pageItems.forEach(e => {
            const badge = (e.severity === 'critical') ? 'badge-critical' : ((e.severity === 'warning') ? 'badge-warning' : 'badge-normal');
            const st = (e.status || 'unread').toLowerCase();
            const statusBadge = (st === 'unread')
                ? '<span class="uniselv-badge badge-unread">UNREAD</span>'
                : ((st === 'dismissed') ? '<span class="uniselv-badge badge-outline">DISMISSED</span>' : '<span class="uniselv-badge badge-outline">READ</span>');

            let actionsHtml = '';
            if (st === 'unread') {
                actionsHtml = `<button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.markNotification(${e.id}, 'read')">Mark Read</button> ` +
                              `<button class="uniselv-btn btn-outline btn-sm" style="color:#ef4444;" onclick="UniselvResMan.markNotification(${e.id}, 'dismissed')">Dismiss</button>`;
            } else if (st === 'read') {
                actionsHtml = `<button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.markNotification(${e.id}, 'unread')">Mark Unread</button> ` +
                              `<button class="uniselv-btn btn-outline btn-sm" style="color:#ef4444;" onclick="UniselvResMan.markNotification(${e.id}, 'dismissed')">Dismiss</button>`;
            } else {
                actionsHtml = '<span style="color: var(--uniselv-text-subtle); font-size:0.8rem;">Dismissed</span>';
            }

            const dt = eventTime.format(e.timestamp * 1000);
            html += `
                <tr class="uniselv-notif-row" data-status="${st}">
                    <td>${this.escapeHtml(dt)}</td>
                    <td>${this.escapeHtml(e.event_type || 'throttle')}</td>
                    <td><span class="uniselv-badge ${badge}">${(e.severity || 'info').toUpperCase()}</span></td>
                    <td>${statusBadge}</td>
                    <td>${this.escapeHtml(e.message || '')}</td>
                    <td>${actionsHtml}</td>
                </tr>
            `;
        });
        tbody.innerHTML = html;

        UniselvPagination.render({
            containerId: 'uniselv-notif-pagination',
            totalItems: totalItems,
            currentPage: this.notifCurrentPage,
            pageSize: this.notifPageSize,
            onPageChange: (newPage) => {
                this.notifCurrentPage = newPage;
                this.renderNotificationsPage();
            },
            onPageSizeChange: (newSize) => {
                this.notifPageSize = newSize;
                this.notifCurrentPage = 1;
                this.renderNotificationsPage();
            }
        });
    },

    markNotification: function(eventId, status) {
        this.callApi('mark_notification', { event_id: eventId, status: status }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to update notification: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || `Notification marked as ${status}.`);
                this.loadEnduserNotifications();
            }
        });
    },

    markAllNotifications: function(status) {
        this.callApi('mark_notification', { all: 1, status: status }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to update all notifications: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || `All notifications marked as ${status}.`);
                this.loadEnduserNotifications();
            }
        });
    },

    clearAllNotifications: function() {
        UniselvModal.confirm({
            title: 'Clear All Incident Notifications?',
            message: 'Are you sure you want to dismiss all recorded incident notifications? All events will be marked as dismissed.',
            icon: 'warning',
            confirmText: 'Dismiss All',
            isDanger: true,
            onConfirm: () => {
                this.markAllNotifications('dismissed');
            }
        });
    },

    openOverrideModal: function(user, currentPlan) {
        const quickUser = document.getElementById('quick-override-username');
        const quickPlan = document.getElementById('quick-override-plan');
        const card = document.getElementById('card-temporary-boost');
        if (quickUser && card) {
            this.switchTab('accounts');
            if (user && !Array.from(quickUser.options).some(opt => opt.value === user)) {
                quickUser.add(new Option(user, user));
            }
            quickUser.value = user || '';
            Array.from(quickUser.options).forEach(opt => {
                opt.selected = (opt.value === (user || ''));
            });
            quickUser.dispatchEvent(new Event('change', { bubbles: true }));
            if (quickPlan && currentPlan) {
                const curNorm = String(currentPlan).toLowerCase();
                if (String(quickPlan.value || '').toLowerCase() === curNorm) {
                    const alt = Array.from(quickPlan.options).find(opt => opt.value && String(opt.value).toLowerCase() !== curNorm);
                    if (alt) quickPlan.value = alt.value;
                }
            }
            requestAnimationFrame(() => {
                card.scrollIntoView({ behavior: 'auto', block: 'center' });
                card.classList.add('uniselv-card-highlight');
                if (quickPlan) quickPlan.focus({ preventScroll: true });
                setTimeout(() => card.classList.remove('uniselv-card-highlight'), 1800);
            });
            return;
        }
        const modal = document.getElementById('uniselv-override-modal');
        if (modal) {
            document.getElementById('override-username').value = user;
            document.getElementById('override-target-display').innerText = user;
            modal.style.display = 'flex';
        }
    },

    submitQuickOverride: function(btnEl) {
        const btn = btnEl || document.getElementById('btn-apply-quick-boost');
        const username = document.getElementById('quick-override-username') ? document.getElementById('quick-override-username').value : '';
        if (!username) {
            UniselvNotify.warning('Please select a target account to boost.');
            return;
        }
        const plan = document.getElementById('quick-override-plan') ? document.getElementById('quick-override-plan').value : 'turbo';
        const duration = document.getElementById('quick-override-duration') ? document.getElementById('quick-override-duration').value : 60;
        const reason = document.getElementById('quick-override-reason') ? document.getElementById('quick-override-reason').value : 'Temporary high-traffic event';

        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Applying Boost...';
        }
        this.callApi('set_override', {
            username: username,
            override_plan: plan,
            duration_minutes: duration,
            reason: reason
        }, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
            if (err || res.error) {
                UniselvNotify.error(`Failed to set temporary override: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || 'Temporary override granted successfully');
                setTimeout(() => location.reload(), 1200);
            }
        });
    },


    closeModal: function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.style.display = 'none';
    },

    submitOverride: function() {
        const username = document.getElementById('override-username').value;
        const plan = document.getElementById('override-plan').value;
        const duration = document.getElementById('override-duration').value;
        const reason = document.getElementById('override-reason').value;

        this.callApi('set_override', {
            username: username,
            override_plan: plan,
            duration_minutes: duration,
            reason: reason
        }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to set temporary override: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || 'Temporary override granted');
                setTimeout(() => location.reload(), 1200);
            }
        });
    },

    syncNativePlans: function() {
        UniselvModal.confirm({
            title: 'Bulk Synchronize Resource Limits?',
            message: 'This will reapply native resource limits across all hosting accounts and reconcile systemd slices with zero policy drift.',
            icon: 'warning',
            confirmText: 'Sync All Plans',
            isDanger: false,
            onConfirm: () => {
                this.callApi('sync_plans', {}, (err, res) => {
                    const runtimeErrors = res?.runtime_errors || [];
                    if (err || !res || res.error || res.success === false || runtimeErrors.length || Number(res.failed_count || 0) > 0) {
                        const reason = err || res?.error || (runtimeErrors.length ? 'PHP runtime reload failed: ' + runtimeErrors.map(x => x.version).join(', ') : 'Some accounts could not be synchronized.');
                        UniselvNotify.error(`Sync failed: ${reason}`);
                        return;
                    }
                    const accounts = Number.isFinite(res.synced_count) ? res.synced_count : null;
                    const plans = Array.isArray(res.synced_plans) ? res.synced_plans.length : null;
                    if (accounts === null && plans === null) { UniselvNotify.error('Sync result could not be verified. Check the audit log.'); return; }
                    UniselvNotify.success(`Successfully synchronized ${accounts ?? plans} ${accounts !== null ? 'accounts' : 'resource plans'}.`);
                    setTimeout(() => location.reload(), 1200);
                });
            }
        });
    },

    toggleMaintenanceMode: function(enable) {
        const isEnabling = (enable === true || enable === 1 || enable === '1' || enable === 'true');
        const title = isEnabling ? 'Enable Maintenance Mode?' : 'Disable Maintenance Mode?';
        const msg = isEnabling
            ? 'Are you sure you want to enable Maintenance Mode? This will pause automated background telemetry sampling while keeping temporary boost expirations active.'
            : 'Are you sure you want to disable Maintenance Mode? This will resume continuous background telemetry sampling and incident monitoring across all accounts.';
        const confirmText = isEnabling ? 'Enable Maintenance' : 'Disable Maintenance';
        const iconType = isEnabling ? 'warning' : 'info';

        UniselvModal.confirm({
            title: title,
            message: msg,
            icon: iconType,
            confirmText: confirmText,
            isDanger: false,
            onConfirm: () => {
                this.callApi('set_maintenance', { enabled: isEnabling ? 1 : 0 }, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Failed to change maintenance mode: ${err || res.error}`);
                    } else {
                        const stateStr = res.maintenance_mode ? 'ENABLED' : 'DISABLED';
                        UniselvNotify.success(`Maintenance mode is now ${stateStr}`);
                        setTimeout(() => location.reload(), 1000);
                    }
                });
            }
        });
    },

    openGoldenModal: function() {
        const card = document.getElementById('card-golden-reconfigure');
        if (card) {
            this.switchTab('goldenshield');
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.classList.add('uniselv-card-highlight');
            setTimeout(() => card.classList.remove('uniselv-card-highlight'), 1800);
            return;
        }
        const modal = document.getElementById('uniselv-golden-modal');
        if (modal) modal.style.display = 'flex';
    },

    onGoldenModeChange: function(val) {
        const mode = val || (document.getElementById('golden-mode-select') ? document.getElementById('golden-mode-select').value : 'AUTO');
        ['golden-manual-fields', 'golden-manual-fields-modal'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = (mode.toUpperCase() === 'MANUAL') ? 'block' : 'none';
        });
    },

    submitGoldenReconfigure: function() {
        const modeEl = document.getElementById('golden-mode-select') || document.getElementById('golden-mode');
        const mode = modeEl ? modeEl.value : 'AUTO';
        const cpuEl = document.getElementById('golden-cpu-pct') || document.getElementById('golden-cpu-pct-modal');
        const memEl = document.getElementById('golden-mem-mib') || document.getElementById('golden-mem-mib-modal');
        const params = { mode: mode };
        if (mode.toUpperCase() === 'MANUAL') {
            const cpu = Number(cpuEl?.value), mem = Number(memEl?.value);
            if (!Number.isInteger(cpu) || !Number.isInteger(mem) || cpu <= 0 || mem <= 0) {
                UniselvNotify.error('Enter valid positive CPU and memory values for Manual mode.');
                return;
            }
            params.customer_cpu_pct = cpu;
            params.hosting_mem_mib = mem;
        }
        this.callApi('golden_reconfigure', params, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Reconfiguration failed: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || 'Golden Shield reconfigured and applied successfully.');
                setTimeout(() => location.reload(), 1200);
            }
        });
    },

    verifyGoldenShield: function() {
        this.callApi('golden_verify', {}, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Verification check failed: ${err || res.error}`);
            } else {
                const r = res.results || res.report || {};
                const verified = res.verified || res.success;
                const outsideCount = (res.outside_processes || []).length || r.outside_processes_count || 0;
                const drift = res.hardware_drift || r.hardware_drift;

                if (verified && outsideCount === 0 && !drift) {
                    UniselvNotify.success(`All kernel limits verified: CPU, Memory, and Swap limits match governor policy. 0 Escaped Processes.`, 'Verification Passed');
                } else {
                    let warnMsg = `Verification Notice: `;
                    if (!verified) warnMsg += `Checks failed. `;
                    if (outsideCount > 0) warnMsg += `${outsideCount} outside processes. `;
                    if (drift) warnMsg += `Hardware drift detected. `;
                    UniselvNotify.warning(warnMsg, 'Verification Findings');
                }
            }
        });
    },

    disableGoldenShield: function() {
        UniselvModal.confirm({
            title: 'Disable Golden Shield Governor?',
            message: 'Disabling Golden Shield removes hosting pool CPU quota and aggregate memory protection from the kernel. Customer slices will fall back to uncoordinated individual limits.',
            icon: 'danger',
            confirmText: 'Disable Golden Shield',
            isDanger: true,
            onConfirm: () => {
                this.callApi('golden_disable', {}, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Failed to disable: ${err || res.error}`);
                    } else {
                        UniselvNotify.success(res.message || 'Golden Shield disabled successfully.');
                        setTimeout(() => location.reload(), 1200);
                    }
                });
            }
        });
    },

});
