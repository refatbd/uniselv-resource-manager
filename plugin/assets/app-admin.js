/* UNISELV Resource Manager: Admin tools: backups, help, overview polling, capacity, reports, branding, audit log, permissions. Loaded after app.js; adds methods to UniselvResMan. */
Object.assign(UniselvResMan, {
    // ==================== GOLDEN SHIELD BACKUP RESTORE ====================
    selectedBackupId: null,

    refreshBackupsList: function() {
        const containers = ['uniselv-backups-container', 'uniselv-backups-container-modal'];
        containers.forEach(cid => {
            const container = document.getElementById(cid);
            if (!container) return;
            container.innerHTML = '<div style="text-align:center; padding:15px; color: var(--uniselv-text-muted);">Loading configuration backups...</div>';
            this.callApi('golden_list_backups', {}, (err, res) => {
                if (err || res.error) {
                    container.innerHTML = `<div style="color:#b91c1c; padding:12px;">Failed to load backups: ${err || res.error}</div>`;
                    return;
                }
                const backups = res.backups || [];
                if (backups.length === 0) {
                    container.innerHTML = '<div style="text-align:center; padding:15px; color: var(--uniselv-text-muted); font-size:0.86rem;">No configuration backup checkpoints found. Backups are automatically created before any policy reconfiguration.</div>';
                    return;
                }
                let html = '';
                backups.forEach(b => {
                    const dateStr = new Date(b.created_at * 1000).toLocaleString();
                    const p = b.policy || {};
                    html += `
                        <div class="uniselv-backup-item ${UniselvResMan.selectedBackupId === b.id ? 'selected' : ''}" id="backup-item-${b.id}" onclick="UniselvResMan.selectBackup('${b.id}')">
                            <div>
                                <div style="font-weight:700; color: var(--uniselv-text-main); font-size:0.88rem;">${b.id} <span class="uniselv-badge badge-outline" style="margin-left:6px; font-size:0.75rem;">MODE: ${b.mode || 'AUTO'}</span></div>
                                <div style="font-size:0.78rem; color: var(--uniselv-text-muted); margin-top:2px;">Created: ${dateStr}</div>
                                <div style="font-size:0.8rem; color: var(--uniselv-text-muted); margin-top:4px;">
                                    CPU: <strong>${p.customerCpuPercent || 'n/a'}%</strong> | RAM Cap: <strong>${p.hostingMemoryMaxMiB || 'n/a'} MiB</strong> | Headroom: <strong>${p.headroomMiB || 'n/a'} MiB</strong>
                                </div>
                            </div>
                            <div>
                                <span class="uniselv-badge ${UniselvResMan.selectedBackupId === b.id ? 'badge-success' : 'badge-normal'}" id="backup-badge-${b.id}">${UniselvResMan.selectedBackupId === b.id ? 'Selected' : 'Select'}</span>
                            </div>
                        </div>
                    `;
                });
                container.innerHTML = html;
            });
        });
    },

    openRestoreBackupModal: function() {
        const card = document.getElementById('card-golden-restore');
        if (card) {
            this.switchTab('goldenshield');
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            card.classList.add('uniselv-card-highlight');
            setTimeout(() => card.classList.remove('uniselv-card-highlight'), 1800);
            this.refreshBackupsList();
            return;
        }
        const modal = document.getElementById('uniselv-restore-modal');
        if (modal) modal.style.display = 'flex';
        this.refreshBackupsList();
    },

    selectBackup: function(backupId) {
        this.selectedBackupId = backupId;
        document.querySelectorAll('.uniselv-backup-item').forEach(el => el.classList.remove('selected'));
        document.querySelectorAll('[id^="backup-badge-"]').forEach(el => {
            el.className = 'uniselv-badge badge-normal';
            el.innerText = 'Select';
        });

        const activeItems = document.querySelectorAll(`[id="backup-item-${backupId}"]`);
        const activeBadges = document.querySelectorAll(`[id="backup-badge-${backupId}"]`);
        activeItems.forEach(el => el.classList.add('selected'));
        activeBadges.forEach(el => {
            el.className = 'uniselv-badge badge-success';
            el.innerText = 'Selected';
        });
    },

    submitRestoreBackup: function() {
        if (!this.selectedBackupId) {
            UniselvNotify.warning('Please select a backup checkpoint to restore.');
            return;
        }

        UniselvModal.confirm({
            title: `Restore Backup ${this.selectedBackupId}?`,
            message: 'This will atomically restore policy settings, apply memory/CPU limits to the kernel, and update persistent systemd slice drop-ins. A rollback checkpoint is created automatically in case verification fails.',
            icon: 'warning',
            confirmText: 'Restore & Apply',
            isDanger: false,
            onConfirm: () => {
                this.callApi('golden_restore', { backup_id: this.selectedBackupId }, (err, res) => {
                    if (err || res.error || !res.success) {
                        UniselvNotify.error(`Restoration failed: ${err || res.error || 'Verification rejected'}`);
                    } else {
                        UniselvNotify.success(res.message || 'Backup successfully restored and verified.');
                        this.closeModal('uniselv-restore-modal');
                        setTimeout(() => location.reload(), 1200);
                    }
                });
            }
        });
    },

    // ==================== MODERN HELP & ABOUT SYSTEM ====================
    activeHelpCategory: 'all',

    setHelpCategory: function(cat) {
        this.activeHelpCategory = cat;
        document.querySelectorAll('.uniselv-cat-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-cat') === cat);
        });
        this.filterHelp();
    },

    filterHelp: function() {
        const query = (document.getElementById('help-search-input')?.value || '').toLowerCase().trim();
        const cat = this.activeHelpCategory;

        document.querySelectorAll('.uniselv-help-card').forEach(card => {
            const cardCat = card.getAttribute('data-cat') || '';
            const text = card.innerText.toLowerCase();

            const matchesCat = (cat === 'all' || cardCat === cat);
            const matchesQuery = (!query || text.includes(query));

            card.style.display = (matchesCat && matchesQuery) ? 'block' : 'none';
        });
    },

    openHelpTopic: function(topicKey) {
        // Switch to the 'help' tab
        const helpBtn = document.querySelector('.uniselv-tab-btn[data-tab="help"]');
        if (helpBtn) {
            helpBtn.click();
        }

        setTimeout(() => {
            // Reset filters to show all
            this.setHelpCategory('all');
            const searchInput = document.getElementById('help-search-input');
            if (searchInput) searchInput.value = '';

            const target = document.getElementById(`help-topic-${topicKey}`);
            if (target) {
                target.style.display = 'block';
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
                target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.4)';
                target.style.borderColor = 'var(--uniselv-primary)';
                setTimeout(() => {
                    target.style.boxShadow = '';
                    target.style.borderColor = '';
                }, 2500);
            }
        }, 150);
    },

    copyToClipboard: function(text, btn) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                this.indicateCopied(btn);
            }).catch(() => {
                this.fallbackCopy(text, btn);
            });
        } else {
            this.fallbackCopy(text, btn);
        }
    },

    fallbackCopy: function(text, btn) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            this.indicateCopied(btn);
        } catch (e) {
            UniselvNotify.error('Failed to copy to clipboard.');
        }
        document.body.removeChild(textArea);
    },

    indicateCopied: function(btn) {
        if (!btn) return;
        const origText = btn.innerHTML;
        btn.innerHTML = '&#10003; Copied!';
        btn.style.background = 'rgba(5, 150, 105, 0.8)';
        btn.style.color = '#ffffff';
        setTimeout(() => {
            btn.innerHTML = origText;
            btn.style.background = '';
            btn.style.color = '';
        }, 2000);
    },

    getQueueLoadNoteState: function(host) {
        const noteText = this.translate('load_queue_throttled_note', 'Queue load from CPU-throttled accounts; cores not saturated');
        const data = host && typeof host === 'object' ? host : {};
        if (typeof data.throttled_queue_load_active === 'boolean') {
            const active = data.throttled_queue_load_active;
            return {
                active,
                note: active ? (data.throttled_queue_load_note || noteText) : '',
            };
        }
        const telemetryAvailable = data.telemetry_available !== false;
        const enabled = data.queue_load_note_enabled !== false && data.queue_load_note_enabled !== 0 && data.queue_load_note_enabled !== '0';
        const minLoad = this.metricNumber(data.queue_load_min_load1) ?? 4;
        const maxCpu = this.metricNumber(data.queue_load_max_cpu_percent) ?? 80;
        const load1 = telemetryAvailable ? this.metricNumber(data.load1) : null;
        const cpu = telemetryAvailable ? this.metricNumber(data.cpu_percent) : null;
        const active = Boolean(telemetryAvailable && enabled && load1 !== null && cpu !== null && load1 > minLoad && cpu >= 0 && cpu < maxCpu);
        return { active, note: active ? noteText : '' };
    },

    updateAdminLoadNotes: function(host) {
        const data = host && typeof host === 'object' ? host : {};
        const fmt = (key) => {
            const val = data.telemetry_available === false ? null : this.metricNumber(data[key]);
            return val === null ? '—' : val.toFixed(2);
        };
        const bannerValsEl = document.getElementById('admin-banner-load-values');
        if (bannerValsEl) bannerValsEl.textContent = `${fmt('load1')}, ${fmt('load5')}, ${fmt('load15')}`;

        const state = this.getQueueLoadNoteState(data);
        const bannerNoteEl = document.getElementById('admin-banner-load-note');
        if (bannerNoteEl) {
            bannerNoteEl.hidden = !state.active;
            bannerNoteEl.textContent = state.active ? state.note : '';
            bannerNoteEl.title = state.active ? state.note : '';
            bannerNoteEl.classList.toggle('is-active', state.active);
        }

        const cardNoteEl = document.getElementById('admin-card-load-note');
        if (cardNoteEl) {
            cardNoteEl.textContent = state.active ? state.note : 'Runnable tasks and uninterruptible waits';
            cardNoteEl.classList.toggle('uniselv-queue-load-note', state.active);
            cardNoteEl.classList.toggle('is-active', state.active);
            cardNoteEl.classList.toggle('sub-muted', !state.active);
        }
    },

    // ==================== ADMIN OVERVIEW LIVE POLLING ====================
    loadAdminOverview: function() {
        this.requestLiveTelemetry('overview', (err, res) => {
            if (err || !res || res.error) { this.showTelemetryFreshness(null, true); return; }
            const host = res.host || res.server || {};
            this.showTelemetryFreshness(host.last_sample_epoch);
            const shield = res.golden_shield || {};
            const calc = shield.configured_policy || {};

            // 1. Hardware Detection
            const cores = this.metricNumber(host.cpu_cores ?? host.cpu_count);
            const hwCpuEl = document.getElementById('admin-card-hw-cpu');
            if (hwCpuEl && cores > 0) hwCpuEl.textContent = cores + ' vCPUs';
            const hostCpu = host.telemetry_available === false ? null : this.metricNumber(host.cpu_percent);
            const hostCpuEl = document.getElementById('admin-host-cpu-usage');
            if (hostCpuEl) hostCpuEl.textContent = hostCpu === null ? '—' : hostCpu.toFixed(1) + '%';
            const hwRamEl = document.getElementById('admin-host-ram-value');
            if (hwRamEl && (host.total_ram_formatted || host.mem_total_formatted)) {
                hwRamEl.textContent = host.total_ram_formatted || host.mem_total_formatted;
            }

            // 2. Shared CPU Headroom
            const cpuHeadroomEl = document.getElementById('admin-card-cpu-headroom');
            if (cpuHeadroomEl) {
                const quota = this.metricNumber(shield.customer_cpu_percent ?? calc.customerCpuPercent);
                cpuHeadroomEl.textContent = quota === null || !(cores > 0) ? '—' :
                    (quota / 100).toFixed(2).replace(/\.?0+$/, '') + ' / ' + cores;
            }
            const cpuSubEl = document.getElementById('admin-card-cpu-sub');
            if (cpuSubEl) {
                const reserve = this.metricNumber(shield.reserved_cpu_percent ?? calc.reservedCpuPercent);
                cpuSubEl.textContent = reserve === null ? 'System reserve unavailable' :
                    'System reserve: ' + (reserve / 100).toFixed(2).replace(/\.?0+$/, '') + ' vCPU equivalent';
            }

            // 3. RAM Safety Budget
            const ramCurrEl = document.getElementById('admin-card-ram-curr');
            if (ramCurrEl) {
                ramCurrEl.textContent = shield.golden_mem_current_formatted ?? 'Unavailable';
            }
            const ramCapEl = document.getElementById('admin-card-ram-cap');
            if (ramCapEl) {
                const maxFmt = shield.golden_mem_max_formatted || (calc.hostingMemoryMaxMiB ? (Math.round(calc.hostingMemoryMaxMiB / 1024 * 100) / 100) + ' GiB' : 'Unavailable');
                const hMib = shield.headroom_mib ?? calc.headroomMiB ?? 'Unavailable';
                ramCapEl.textContent = 'Hosting Cap: ' + maxFmt + ' (Reserve: ' + hMib + ' MiB)';
            }

            // 4. System Load
            const loadValue = key => {
                const value = host.telemetry_available === false ? null : this.metricNumber(host[key]);
                return value === null ? '—' : value.toFixed(2);
            };
            const load1El = document.getElementById('admin-card-load-1');
            if (load1El) load1El.textContent = loadValue('load1');
            const loadSubEl = document.getElementById('admin-card-load-sub-values');
            if (loadSubEl) loadSubEl.textContent = '5m: ' + loadValue('load5') + ' | 15m: ' + loadValue('load15');
            if (typeof this.updateAdminLoadNotes === 'function') this.updateAdminLoadNotes(host);
            const loadStatus = document.getElementById('admin-load-status');
            if (loadStatus) {
                const {load} = this.adminGaugePercentages(host, shield);
                loadStatus.classList.toggle('badge-warning', load !== null && load >= 100);
                loadStatus.classList.toggle('badge-normal', load !== null && load < 100);
                loadStatus.textContent = load === null ? this.translate('unavailable', 'Unavailable') :
                    (load >= 100 ? this.translate('load_elevated', 'Elevated') : this.translate('load_below', 'Below capacity'));
            }
            // Update Admin Gauges & Dynamic Live Footers
            if (typeof this.updateGaugeCard === 'function') {
                const metrics = this.adminGaugePercentages(host,shield);
                const loadPct=metrics.load, cCpuPct=metrics.cpu, ramPct=metrics.ram;
                this.updateGaugeCard('admin-hw', hostCpu);
                this.updateGaugeCard('admin-cpu',cCpuPct);
                this.updateGaugeCard('admin-ram',ramPct);
                this.updateGaugeCard('admin-load',loadPct);
                const cpuGauge=document.getElementById('uniselv-arc-admin-cpu')?.closest('.uniselv-gauge-wrap');
                if(cpuGauge && cCpuPct!==null)cpuGauge.title=`Configured hosting allocation: ${cCpuPct.toFixed(1)}% of total visible CPU capacity. This is a policy share, not live CPU usage.`;
                const loadGauge=document.getElementById('uniselv-arc-admin-load')?.closest('.uniselv-gauge-wrap');
                if(loadGauge && loadPct!==null)loadGauge.title=`One-minute load divided by vCPU count: ${loadPct.toFixed(1)}%. Load is not CPU utilization; visual fill is capped at 100%.`;
                // Update Dynamic Footers (Sparklines & Equalizers)
                if (typeof this.updateAdminSparkline === 'function') {
                    this.updateAdminSparkline('admin-sparkline-hw', hostCpu, host.last_sample_epoch);
                    this.updateAdminSparkline('admin-sparkline-cpu', cCpuPct,host.last_sample_epoch);
                }
                if (typeof this.updateEqualizer === 'function') {
                    this.updateEqualizer('admin-eq-ram', ramPct, true);
                    this.updateEqualizer('admin-eq-load', loadPct, true);
                }
            }

            // Real-time Top Consumers Table Update
            if (Array.isArray(res.top_consumers)) {
                this.renderTopConsumers(res.top_consumers);
            }

            // Real-time Active Resource Boosts Countdown Banner Update
            if (res.active_boosts) {
                this.renderActiveBoostsBanner(res.active_boosts);
            }
        });
    },

    renderTopConsumers: function(consumers) {
        const tbody = document.getElementById('uniselv-top-consumers-tbody');
        if (!tbody) return;
        if (!consumers || !consumers.length) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color: var(--uniselv-text-muted);padding:16px;">No account telemetry recorded yet.</td></tr>';
            return;
        }
        tbody.innerHTML = '';
        consumers.forEach(acc => {
            const tr = document.createElement('tr');
            const pct = Number(acc.cpu_allowance_percent) || 0;
            const badge = pct > 90 ? 'badge-critical' : (pct > 60 ? 'badge-warning' : 'badge-normal');
            const statusTxt = pct > 90 ? 'CRITICAL' : (pct > 60 ? 'ELEVATED' : 'NORMAL');
            const sampleTime = acc.last_sample_epoch ? new Date(acc.last_sample_epoch * 1000).toLocaleTimeString() : 'Unavailable';
            
            tr.innerHTML = `
                <td><strong>${this.escapeHtml(acc.username)}</strong><br><small style="color: var(--uniselv-text-muted);">${this.escapeHtml(acc.domain || '')}</small></td>
                <td><span class="uniselv-badge badge-normal">${this.escapeHtml(String(acc.plan_name || 'default').toUpperCase())}</span></td>
                <td>${Number(acc.cpu_percent || 0).toFixed(1)}%</td>
                <td><span class="uniselv-badge ${badge}">${pct.toFixed(1)}% (${statusTxt})</span></td>
                <td>${this.escapeHtml(acc.mem_formatted || '0 B')}</td>
                <td>${acc.tasks_current || 0} / ${acc.tasks_max || '-'}</td>
                <td>${acc.throttled_events || 0}</td>
                <td>${sampleTime}</td>
                <td>
                    <button class="uniselv-btn btn-outline btn-sm" onclick="UniselvResMan.openOverrideModal('${this.escapeHtml(acc.username)}', '${this.escapeHtml(acc.plan_name || '')}')">Grant Boost</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    renderActiveBoostsBanner: function(boostsData) {
        const banner = document.getElementById('uniselv-active-boosts-banner');
        const list = boostsData?.boosts || [];
        const qCount = document.getElementById('quick-overrides-count');
        if (qCount) qCount.textContent = String(boostsData?.count ?? list.length);
        if (!banner) return;
        if (this._revokingBoostId) return;
        if (!list.length) {
            this._lastBoostsBannerSig = '';
            banner.innerHTML = '';
            banner.style.display = 'none';
            return;
        }
        const sig = JSON.stringify(list.map(b => [b.id, b.remaining_minutes, b.target_plan, b.reason]));
        if (this._lastBoostsBannerSig === sig && banner.childElementCount > 0) {
            return;
        }
        this._lastBoostsBannerSig = sig;
        banner.style.display = 'block';
        let itemsHtml = list.map(b => `
            <div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.7);padding:6px 12px;border-radius:6px;margin-top:6px;font-size:0.83rem;">
                <div>
                    <strong>${this.escapeHtml(b.username)}</strong>: Plan boosted from <code>${this.escapeHtml(b.original_plan || 'base')}</code> &rarr; <span class="uniselv-badge badge-warning" style="font-weight:700;">${this.escapeHtml(String(b.target_plan).toUpperCase())}</span>
                    <span style="color: var(--uniselv-text-muted);margin-left:8px;">(${this.escapeHtml(b.reason || 'Manual boost')})</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                    <span style="color:#b45309;font-weight:700;">⏳ ${b.remaining_minutes} min remaining</span>
                    <button type="button" class="uniselv-btn btn-danger btn-sm" style="padding:2px 8px;font-size:0.75rem;" onclick="UniselvResMan.revokePlanOverride(${b.id}, '${this.escapeHtml(b.username)}', this)">Revoke Now</button>
                </div>
            </div>
        `).join('');

        banner.innerHTML = `
            <div style="background:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;padding:10px 14px;border-radius:8px;margin-bottom:16px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span style="font-weight:700;color:#92400e;font-size:0.88rem;">🚀 Active Temporary Resource Boosts (${list.length})</span>
                    <span style="font-size:0.78rem;color:#b45309;">Auto-reverts to original plan when countdown expires</span>
                </div>
                ${itemsHtml}
            </div>
        `;
    },

    revokePlanOverride: async function(id, username, btnEl) {
        if (!await UniselvModal.ask(`Are you sure you want to revoke the temporary resource boost for ${username}? This will immediately restore their original plan limits.`)) return;
        this._revokingBoostId = id;
        const origText = btnEl ? btnEl.textContent : '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = '⏳ Revoking...';
        }
        this.callApi('cancel_temporary_override', { id: id, username: username }, (err, res) => {
            this._revokingBoostId = null;
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = origText;
            }
            const d = res?.data || res;
            if (err || !d?.success) {
                UniselvNotify.error(err || d?.error || 'Failed to revoke temporary override');
            } else {
                this._lastBoostsBannerSig = null;
                UniselvNotify.success(`Resource boost revoked for ${username}. Original plan restored.`);
                this.loadAdminOverview();
                setTimeout(() => location.reload(), 1200);
            }
        });
    },

    // ==================== CAPACITY PLANNING & OVERSELL ====================
    loadCapacityPlanning: function() {
        const loading = document.getElementById('capacity-loading');
        const content = document.getElementById('capacity-content');
        if (loading) loading.style.display = 'block';
        if (content) content.style.display = 'none';

        this.callApi('capacity', {}, (err, res) => {
            if (loading) loading.style.display = 'none';
            if (err || res.error) {
                if (loading) {
                    loading.style.display = 'block';
                    loading.innerHTML = `<span style="color: #b91c1c;">Failed to load capacity planning: ${err || res.error}</span>`;
                }
                return;
            }

            if (content) content.style.display = 'block';
            const sum = res.summary || {};
            const hw = res.physical_hardware || {};
            const pool = res.golden_shield_pool || {};
            const sold = res.sold_allocations || {};
            const peaks = res.observed_24h_peaks || {};

            // Risk badge
            const riskBadge = document.getElementById('cap-risk-badge');
            if (riskBadge) {
                const risk = (sum.capacity_risk || 'LOW').toUpperCase();
                riskBadge.textContent = risk;
                riskBadge.className = 'uniselv-badge ' + (risk === 'CRITICAL' ? 'badge-critical' : (risk === 'MODERATE' ? 'badge-warning' : 'badge-normal'));
            }

            // Commit ratios
            const cpuCommit = document.getElementById('cap-cpu-commit');
            if (cpuCommit) cpuCommit.textContent = (sum.cpu_commit_ratio ?? 'Unavailable') + ' : 1';
            const cpuSoldSub = document.getElementById('cap-cpu-sold-sub');
            const acctCount = sum.total_accounts ?? res.capacity?.total_accounts ?? res.total_accounts ?? 0;
            if (cpuSoldSub) cpuSoldSub.textContent = `Sold: ${sold.total_sold_cpu_pct || 0}% across ${acctCount} accounts`;

            const memCommit = document.getElementById('cap-mem-commit');
            if (memCommit) memCommit.textContent = (sum.mem_commit_ratio ?? 'Unavailable') + ' : 1';
            const memSoldSub = document.getElementById('cap-mem-sold-sub');
            if (memSoldSub) memSoldSub.textContent = `Sold: ${sold.total_sold_mem_mib || 0} MiB (${Math.round((sold.total_sold_mem_mib || 0)/1024)} GiB)`;

            // Physical boundary
            const physDesc = document.getElementById('cap-physical-desc');
            if (physDesc) physDesc.textContent = `${hw.cpu_cores ?? 'Unavailable'} vCPUs / ${hw.ram_total_mib != null ? Math.round(hw.ram_total_mib/1024*100)/100 : 'Unavailable'} GiB RAM`;
            const poolDesc = document.getElementById('cap-golden-pool-desc');
            if (poolDesc) poolDesc.textContent = `Pool: ${pool.hosting_cpu_quota_pct ?? 'Unavailable'}% Quota / ${pool.system_headroom_cpu_pct ?? 'Unavailable'}% Headroom`;

            // Decoupled independent 24h peaks
            const peakCpu = document.getElementById('cap-peak-cpu-val');
            if (peakCpu) peakCpu.textContent = (peaks.peak_concurrent_cpu_pct || 0) + ' %';
            const peakCpuTime = document.getElementById('cap-peak-cpu-time');
            if (peakCpuTime) {
                const ts = peaks.peak_concurrent_cpu_timestamp;
                peakCpuTime.textContent = ts ? 'Peak Recorded: ' + new Date(ts * 1000).toUTCString() : 'Continuous evaluation';
            }

            const peakMem = document.getElementById('cap-peak-mem-val');
            if (peakMem) peakMem.textContent = (peaks.peak_concurrent_mem_mib || 0) + ' MiB';
            const peakMemTime = document.getElementById('cap-peak-mem-time');
            if (peakMemTime) {
                const ts = peaks.peak_concurrent_mem_timestamp;
                peakMemTime.textContent = ts ? 'Peak Recorded: ' + new Date(ts * 1000).toUTCString() : 'Continuous evaluation';
            }
        });
    },

    // ==================== SCHEDULED REPORTS ====================
    loadScheduledReports: function() {
        const body = document.getElementById('reports-table-body');
        if (!body) return;
        body.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--uniselv-text-muted); padding: 25px;">Loading scheduled reports...</td></tr>';

        this.callApi('scheduled_reports', {}, (err, res) => {
            if (err || res.error) {
                body.innerHTML = `<tr><td colspan="7" style="color: #b91c1c; text-align: center; padding: 20px;">Failed to load reports: ${err || res.error}</td></tr>`;
                return;
            }

            const reports = res.reports || [];
            if (reports.length === 0) {
                body.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--uniselv-text-muted); padding: 30px;">No scheduled reports stored yet. Click "Generate Report Now" to trigger immediate evaluation.</td></tr>';
                return;
            }

            body.innerHTML = '';
            reports.forEach(r => {
                const tr = document.createElement('tr');
                const dt = new Date(r.timestamp * 1000).toUTCString();
                const sum = r.summary || {};
                tr.innerHTML = `
                    <td><strong>#${r.id}</strong></td>
                    <td>${dt}</td>
                    <td><span class="uniselv-badge badge-normal">${(r.report_type || 'daily').toUpperCase()}</span></td>
                    <td>${sum.total_accounts || 0}</td>
                    <td><code>load: ${sum.system_load || '0.00'}</code></td>
                    <td><span class="uniselv-badge badge-normal">${r.status === 'generated' ? 'Generated' : this.escapeHtml(r.status || 'Stored')}</span></td>
                    <td>
                        <button class="uniselv-btn btn-outline btn-sm" data-report-detail>
                            View Summary
                        </button>
                    </td>
                `;
                tr.querySelector('[data-report-detail]').addEventListener('click', () => this.showReportDetail(sum));
                body.appendChild(tr);
            });
        });
    },

    dispatchReportNow: function() {
        const typeSel = document.getElementById('scheduled-report-type');
        const reportType = typeSel ? typeSel.value : 'daily';
        UniselvNotify.info(`Generating ${reportType} report...`);

        this.callApi('dispatch_report', { report_type: reportType }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Report generation failed: ${err || res.error}`);
                return;
            }
            UniselvNotify.success(`Report #${res.report_id} generated and stored.`);
            this.loadScheduledReports();
        });
    },

    showReportDetail: function(summaryJsonStr) {
        try {
            const summary = typeof summaryJsonStr === 'string' ? JSON.parse(summaryJsonStr) : summaryJsonStr;
            const formatted = JSON.stringify(summary, null, 2);
            UniselvModal.confirm({
                title: 'Report / Audit Details JSON',
                message: `<pre style="max-height: 350px; overflow-y: auto; background: #0f172a; color: #f8fafc; padding: 14px; border-radius: 8px; font-size: 0.78rem; text-align: left;">${this.escapeHtml(formatted)}</pre>`,
                confirmText: 'Close',
                cancelText: 'Copy JSON',
                onCancel: () => {
                    navigator.clipboard.writeText(formatted);
                    UniselvNotify.success('JSON copied to clipboard.');
                }
            });
        } catch (e) {
            UniselvNotify.error('Failed to parse details.');
        }
    },

    loadReportSchedule: function() {
        this.callApi('get_report_schedule', {}, (err, res) => {
            if (err || res.error) {
                console.error('Failed to load report schedule:', err || res?.error);
                return;
            }
            const cadenceSel = document.getElementById('report-schedule-cadence');
            if (cadenceSel && res.schedule) {
                cadenceSel.value = res.schedule;
            }
            const dueDiv = document.getElementById('report-schedule-next-due');
            if (dueDiv) {
                if (res.schedule === 'disabled' || !res.next_due_timestamp) {
                    dueDiv.textContent = 'Disabled';
                } else {
                    dueDiv.textContent = res.next_due_formatted || res.due_date || (res.next_due ? new Date(res.next_due * 1000).toUTCString() : 'Active');
                }
            }
            const badge = document.getElementById('report-schedule-status-badge');
            if (badge) {
                const sched = (res.schedule || 'daily').toUpperCase();
                badge.textContent = `Schedule: ${sched} ${res.schedule === 'disabled' ? 'Inactive' : 'Active'}`;
                badge.className = `uniselv-badge ${res.schedule === 'disabled' ? 'badge-normal' : 'badge-good'}`;
            }
        });
    },

    saveReportSchedule: function() {
        const cadence = (document.getElementById('report-schedule-cadence') || {}).value || 'daily';
        this.callApi('save_report_schedule', { schedule: cadence }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Save failed: ${err || res.error}`);
                return;
            }
            UniselvNotify.success(`Report schedule updated to '${cadence}'.`);
            this.loadReportSchedule();
        });
    },

    // ==================== BRANDING & PACKAGE MAPPINGS ====================
    loadPackageMappings: function() {
        const body = document.getElementById('package-mappings-body');
        if (!body) return;
        body.innerHTML = '<tr><td colspan="3" style="text-align: center; color: var(--uniselv-text-muted); padding: 15px;">Loading mappings...</td></tr>';

        this.callApi('package_mappings', {}, (err, res) => {
            if (err || res.error) {
                body.innerHTML = `<tr><td colspan="3" style="color: #b91c1c; text-align: center;">Failed: ${this.escapeHtml(String(err || res.error))}</td></tr>`;
                return;
            }

            const maps = res.mappings || [];
            if (maps.length === 0) {
                body.innerHTML = '<tr><td colspan="3" style="text-align: center; color: var(--uniselv-text-muted); padding: 15px;">No package mappings configured yet.</td></tr>';
                return;
            }

            body.innerHTML = '';
            const availablePlans = new Set((res.native_plans || []).map(p => p.name));
            maps.forEach(m => {
                const tr = document.createElement('tr');
                tr.innerHTML = `<td><strong>${this.escapeHtml(m.billing_package)}</strong></td>
                    <td><code>${this.escapeHtml(m.resource_plan)}</code>${availablePlans.has(m.resource_plan) ? '' : ' <span class="uniselv-badge badge-warning">Missing native plan</span>'}</td>
                    <td><button class="uniselv-btn btn-danger btn-sm">Delete</button></td>`;
                tr.querySelector('button').addEventListener('click', () => this.deletePackageMapping(m.billing_package));
                body.appendChild(tr);
            });
        });
    },

    savePackageMapping: function() {
        const pkgInput = document.getElementById('map-billing-pkg');
        const planInput = document.getElementById('map-target-plan');
        const pkg = pkgInput ? pkgInput.value.trim() : '';
        const plan = planInput ? planInput.value.trim() : '';

        if (!pkg || !plan) {
            UniselvNotify.warning('Billing package name and target resource plan are required.');
            return;
        }

        this.callApi('save_package_mapping', { billing_package: pkg, resource_plan: plan }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Save failed: ${err || res.error}`);
                return;
            }
            UniselvNotify.success(`Package mapping saved: '${pkg}' -> '${plan}'`);
            if (pkgInput) pkgInput.value = '';
            this.loadPackageMappings();
        });
    },

    deletePackageMapping: function(pkg) {
        UniselvModal.confirm({
            title: 'Delete Package Mapping',
            message: `Are you sure you want to delete the mapping for billing package <strong>${this.escapeHtml(pkg)}</strong>?`,
            isDanger: true,
            confirmText: 'Delete Mapping',
            onConfirm: () => {
                this.callApi('delete_package_mapping', { billing_package: pkg }, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Delete failed: ${err || res.error}`);
                        return;
                    }
                    UniselvNotify.success(`Mapping for '${pkg}' deleted successfully.`);
                    this.loadPackageMappings();
                });
            }
        });
    },

    saveBrandingSettings: function() {
        const name = (document.getElementById('brand-name-input') || {}).value || 'UNISELV Resource Manager';
        const logo = (document.getElementById('brand-logo-input') || {}).value || '';
        const color = (document.getElementById('brand-color-input') || {}).value || '#176B5B';
        const support = (document.getElementById('brand-support-input') || {}).value || '';
        const docs = (document.getElementById('brand-docs-input') || {}).value || '';
        const locale = (document.getElementById('brand-locale-select') || {}).value || 'en';

        this.callApi('branding_save', {
            brand_name: name,
            brand_logo_url: logo,
            brand_primary_color: color,
            brand_support_url: support,
            brand_docs_url: docs,
            brand_locale: locale
        }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Save failed: ${err || res.error}`);
                return;
            }
            // Update active theme colors immediately
            document.documentElement.style.setProperty('--uniselv-primary', color);
            document.documentElement.style.setProperty('--primary-color', color);
            document.querySelectorAll('.uniselv-brand-title').forEach(el => el.textContent = name);
            UniselvNotify.success('Branding and theme settings persisted successfully.');
            const curLocale = document.getElementById('uniselv-locale-selector');
            if (curLocale && curLocale.value !== locale) {
                setTimeout(() => window.location.reload(), 600);
            }
        });
    },

    setLocale: function(newLocale) {
        if (!newLocale) return;
        this.callApi('branding_save', { brand_locale: newLocale }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to update locale: ${err || res.error}`);
                return;
            }
            window.location.reload();
        });
    },

    // ==================== ADMINISTRATIVE AUDIT LOG ====================
    auditLogEntries: [],
    auditCurrentPage: 1,
    auditPageSize: 20,

    loadAuditLogs: function() {
        const body = document.getElementById('audit-log-body');
        if (!body) return;
        body.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--uniselv-text-muted); padding: 25px;">Loading administrative audit logs...</td></tr>';

        const search = (document.getElementById('audit-search-input') || {}).value || '';
        const actionType = (document.getElementById('audit-action-filter') || {}).value || '';

        this.callApi('audit_log', { search: search, action_type: actionType, limit: 500 }, (err, res) => {
            if (err || res.error) {
                body.innerHTML = `<tr><td colspan="5" style="color: #b91c1c; text-align: center; padding: 20px;">Failed to load logs: ${err || res.error}</td></tr>`;
                return;
            }

            this.auditLogEntries = res.audit_logs || res.logs || [];
            this.auditCurrentPage = 1;
            this.renderAuditLogsPage();
        });
    },

    renderAuditLogsPage: function() {
        const body = document.getElementById('audit-log-body');
        if (!body) return;

        const logs = this.auditLogEntries || [];
        if (logs.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="5" style="padding:0; border:none;">
                        <div class="uniselv-empty-box">
                            <div class="uniselv-empty-icon">
                                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                            </div>
                            <div class="uniselv-empty-title">No Audit Log Records</div>
                            <div class="uniselv-empty-desc">No administrative plan mutations, overrides, or system activities match the current filter.</div>
                        </div>
                    </td>
                </tr>
            `;
            const pag = document.getElementById('uniselv-audit-pagination');
            if (pag) pag.innerHTML = '';
            return;
        }

        const totalItems = logs.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / this.auditPageSize));
        this.auditCurrentPage = Math.min(Math.max(1, this.auditCurrentPage), totalPages);

        const startIdx = (this.auditCurrentPage - 1) * this.auditPageSize;
        const pageItems = logs.slice(startIdx, startIdx + this.auditPageSize);

        body.innerHTML = '';
        pageItems.forEach(l => {
            const tr = document.createElement('tr');
            const dt = l.date_formatted || new Date(l.timestamp * 1000).toUTCString();
            const detailsStr = JSON.stringify(l.details || {});
            tr.innerHTML = `
                <td><small style="color: var(--uniselv-text-muted);">${dt}</small></td>
                <td><strong>${this.escapeHtml(l.actor)}</strong></td>
                <td><span class="uniselv-badge badge-normal">${this.escapeHtml(l.action)}</span></td>
                <td><code>${this.escapeHtml(l.target_account || 'all')}</code></td>
                <td>
                    <button class="uniselv-btn btn-outline btn-sm" data-audit-detail>
                        View Details
                    </button>
                </td>
            `;
            tr.querySelector('[data-audit-detail]').addEventListener('click', () => this.showReportDetail(detailsStr));
            body.appendChild(tr);
        });

        UniselvPagination.render({
            containerId: 'uniselv-audit-pagination',
            totalItems: totalItems,
            currentPage: this.auditCurrentPage,
            pageSize: this.auditPageSize,
            onPageChange: (newPage) => {
                this.auditCurrentPage = newPage;
                this.renderAuditLogsPage();
            },
            onPageSizeChange: (newSize) => {
                this.auditPageSize = newSize;
                this.auditCurrentPage = 1;
                this.renderAuditLogsPage();
            }
        });
    },

    clearAuditLogs: function() {
        UniselvModal.confirm({
            title: 'Clear Administrative Audit Log?',
            message: 'Are you sure you want to purge historical audit records? A record documenting this purge will be durably retained.',
            icon: 'danger',
            confirmText: 'Clear Audit Log',
            isDanger: true,
            onConfirm: () => {
                this.callApi('clear_audit_logs', {}, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Failed to clear audit log: ${err || res.error}`);
                    } else {
                        UniselvNotify.success(res.message || 'Audit log history purged successfully.');
                        this.loadAuditLogs();
                    }
                });
            }
        });
    },

    // ==================== ROLE & ACCOUNT FEATURE PERMISSIONS ====================
    loadPermissions: function() {
        const rBody = document.getElementById('role-permissions-body');
        const aBody = document.getElementById('account-permissions-body');
        if (!rBody || !aBody) return;

        rBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">Loading role baselines...</td></tr>';
        aBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">Loading account overrides...</td></tr>';

        this.callApi('get_permissions', {}, (err, res) => {
            if (err || res.error) {
                rBody.innerHTML = `<tr><td colspan="4" style="color:#b91c1c; text-align:center;">Failed: ${this.escapeHtml(String(err || res.error))}</td></tr>`;
                aBody.innerHTML = `<tr><td colspan="4" style="color:#b91c1c; text-align:center;">Failed: ${this.escapeHtml(String(err || res.error))}</td></tr>`;
                return;
            }

            const roles = res.role_permissions || [];
            if (roles.length === 0) {
                rBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">No role baselines found.</td></tr>';
            } else {
                let html = '';
                roles.forEach(r => {
                    const isGranted = Boolean(r.granted);
                    const badge = isGranted ? '<span class="uniselv-badge badge-normal">Allowed</span>' : '<span class="uniselv-badge badge-critical">Denied</span>';
                    const toggleAction = isGranted ? 0 : 1;
                    const btnLabel = isGranted ? 'Deny' : 'Allow';
                    const btnClass = isGranted ? 'btn-danger' : 'btn-primary';
                    html += `<tr>
                        <td style="vertical-align: middle;"><strong>${r.role}</strong></td>
                        <td style="vertical-align: middle;"><code class="uniselv-perm-code">${r.permission}</code></td>
                        <td style="text-align: center; vertical-align: middle;">${badge}</td>
                        <td style="text-align: right; vertical-align: middle;">
                            <button class="uniselv-btn ${btnClass} btn-sm" onclick="UniselvResMan.saveRolePermission('${r.role}', '${r.permission}', ${toggleAction})">${btnLabel}</button>
                        </td>
                    </tr>`;
                });
                rBody.innerHTML = html;
            }

            const accs = res.account_permissions || [];
            if (accs.length === 0) {
                aBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--uniselv-text-muted); padding:10px;">No custom overrides active (using role baselines).</td></tr>';
            } else {
                let html = '';
                accs.forEach(a => {
                    const isGranted = Boolean(a.granted);
                    const badge = isGranted ? '<span class="uniselv-badge badge-normal">Allowed</span>' : '<span class="uniselv-badge badge-critical">Denied</span>';
                    html += `<tr>
                        <td style="vertical-align: middle;"><strong>${a.username}</strong></td>
                        <td style="vertical-align: middle;"><code class="uniselv-perm-code">${a.permission}</code></td>
                        <td style="text-align: center; vertical-align: middle;">${badge}</td>
                        <td style="text-align: right; vertical-align: middle; font-size:0.78rem; color: var(--uniselv-text-muted);">${a.updated_by || 'admin'}</td>
                    </tr>`;
                });
                aBody.innerHTML = html;
            }
        });
    },

    saveRolePermission: function(role, permission, granted) {
        this.callApi('save_role_permission', { role: role, permission: permission, granted: granted }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to update role baseline: ${err || res.error}`);
                return;
            }
            UniselvNotify.success(`Role baseline for ${role}:${permission} updated.`);
            this.loadPermissions();
        });
    },

    saveAccountPermission: function() {
        const user = (document.getElementById('perm-user-input') || {}).value;
        const perm = (document.getElementById('perm-key-select') || {}).value;
        const grant = (document.getElementById('perm-grant-select') || {}).value;

        if (!user || !perm) {
            UniselvNotify.warning('Please enter both account username and permission key.');
            return;
        }

        this.callApi('save_account_permission', { username: user.trim(), permission: perm, granted: parseInt(grant) }, (err, res) => {
            if (err || res.error) {
                UniselvNotify.error(`Failed to save account override: ${err || res.error}`);
                return;
            }
            UniselvNotify.success(`Permission override applied to ${user}.`);
            const uInput = document.getElementById('perm-user-input');
            if (uInput) uInput.value = '';
            this.loadPermissions();
        });
    },

});
