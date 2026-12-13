/* Tenant-scoped Laravel site profiles. */
Object.assign(UniselvResMan, {
    mountLaravelSiteProfiles(host, username = '') {
        const mk = this._mkEl.bind(this);
        const section = mk('details', {class: 'uniselv-advanced-group'});
        section.append(mk('summary', {}, 'Laravel Site Profiles'));
        const content = mk('div', {style: 'padding:12px 0;'});
        section.append(content);
        host.append(section);
        let data;
        let domain;
        let previewToken;
        let busy = false;
        let lastResult = '';

        const request = (operation, fields, done) => {
            if (busy) return;
            busy = true;
            const notice = content.querySelector('[role="status"]');
            if (notice) notice.textContent = 'Working…';
            this.callApi('laravel_site_profile', {operation, ...(username ? {username} : {}), ...fields}, (error, response) => {
                busy = false;
                const result = response?.data || response;
                if (error || !result?.success) {
                    const message = String(error || result?.error || 'The site profile operation failed.');
                    const target = content.querySelector('[role="status"]');
                    if (target) target.textContent = message;
                    else content.replaceChildren(mk('p', {role: 'status'}, message));
                    return;
                }
                done(result);
            }, {timeoutMs: 65000});
        };

        const select = (choices, value) => {
            const control = mk('select', {class: 'uniselv-form-input'});
            for (const choice of choices) {
                const [key, text] = Array.isArray(choice) ? choice : [choice, choice];
                control.append(mk('option', {value: String(key)}, String(text)));
            }
            if (value !== undefined) control.value = String(value);
            return control;
        };
        const field = (group, label, control) => {
            group.append(mk('label', {style: 'display:flex;flex-direction:column;gap:4px;min-width:0;'}, label, control));
            return control;
        };
        const button = (group, label, handler) => {
            const btn = mk('button', {type: 'button', class: 'uniselv-btn btn-outline btn-sm'}, label);
            btn.onclick = handler;
            group.append(btn);
            return btn;
        };
        const date = value => value > 0 ? new Date(value * 1000).toLocaleString() : 'Never observed';
        const grid = () => mk('div', {style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;margin:10px 0;'});
        const actions = () => mk('div', {style: 'display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;'});
        const update = profile => {
            data.profiles = data.profiles.filter(p => p.domain !== profile.domain).concat(profile);
            render();
        };
        const render = () => {
            previewToken = undefined;
            content.replaceChildren();
            const status = mk('p', {role: 'status'}, lastResult);
            content.append(status);
            if (!data.domains?.length) {
                status.textContent = 'No domains are registered for this Webuzo account.';
                return;
            }
            domain = domain || data.profiles[0]?.domain || data.domains[0];
            const selector = field(content, 'Site domain', select(data.domains, domain));
            selector.onchange = () => { domain = selector.value; lastResult = ''; render(); };
            const profile = data.profiles.find(item => item.domain === domain);
            const config = {...data.defaults, ...profile?.config};
            const settings = grid();
            const app = field(settings, 'Laravel application', select(data.projects, config.app_path || data.projects[0]));
            const php = field(settings, 'PHP CLI branch', select(data.php_branches, config.php_branch || data.php_branches.at(-1)));
            const input = (label, value, type = 'text', parent = settings) => field(parent, label,
                mk('input', {type, value: String(value), class: 'uniselv-form-input'}));
            const connection = input('Monitored queue connection (blank uses project default)', config.queue_connection);
            const queue = input('Monitored queue', config.queue);
            const age = input('Queue age alert threshold (seconds)', config.queue_age, 'number');
            const heartbeat = input('Maximum heartbeat age (seconds)', config.heartbeat_age, 'number');
            const interval = input('Background health check interval (seconds)', config.check_interval, 'number');
            const cooldown = input('Repeat alert interval (seconds)', config.cooldown, 'number');
            const relays = [['0', 'No public WebSocket test'], ...data.relays.filter(r => r.domain === domain).map(r => [r.id, r.path])];
            const relay = field(settings, 'Public WebSocket relay', select(relays, config.relay_id || 0));
            const backupEngine = field(settings, 'Backup engine', select([['sqlite', 'SQLite'], ['mariadb', 'MySQL / MariaDB SQL dump']], config.backup_engine));
            const backup = input('Backup directory (relative to application)', config.backup_dir);
            const backupSchema = input('SQL database name in the temporary server', config.backup_schema);
            const tables = input('Required restore tables', config.required_tables.join(','));
            const syncBackupFields = () => { backupSchema.closest('label').style.display = backupEngine.value === 'mariadb' ? 'flex' : 'none'; };
            backupEngine.onchange = syncBackupFields;
            syncBackupFields();
            content.append(settings);
            const heartbeatSettings = mk('details');
            const heartbeatFields = grid();
            heartbeatSettings.append(mk('summary', {}, 'Heartbeat cache settings'),
                mk('p', {}, 'Leave the store blank to use Laravel’s default cache store. Enter a key to alert when its first heartbeat has not arrived.'),
                heartbeatFields);
            const workerStore = input('Worker cache store', config.worker_cache_store, 'text', heartbeatFields);
            const workerKey = input('Worker heartbeat key', config.worker_heartbeat_key, 'text', heartbeatFields);
            const schedulerStore = input('Scheduler cache store', config.scheduler_cache_store, 'text', heartbeatFields);
            const schedulerKey = input('Scheduler heartbeat key', config.scheduler_heartbeat_key, 'text', heartbeatFields);
            content.append(heartbeatSettings);
            const alertsBar = actions();
            const check = (label, on) => {
                const box = mk('input', {type: 'checkbox'});
                box.checked = on;
                alertsBar.append(mk('label', {}, box, ' ' + label));
                return box;
            };
            const monitor = check('Enable background health checks', config.monitor === true);
            const flags = {queue: 'Queue alerts', scheduler: 'Scheduler alerts', relay: 'WebSocket alerts', drift: 'Configuration drift alerts'};
            const alertBoxes = Object.fromEntries(Object.entries(flags).map(([key, label]) => [key, check(label, config.alerts?.includes(key) || false)]));
            content.append(alertsBar);
            const profileActions = actions();
            button(profileActions, 'Save site profile', () => request('save', {
                domain, app_path: app.value, php_branch: php.value, queue_connection: connection.value, queue: queue.value,
                queue_age: age.value, heartbeat_age: heartbeat.value, check_interval: interval.value, cooldown: cooldown.value, relay_id: relay.value,
                worker_cache_store: workerStore.value, worker_heartbeat_key: workerKey.value,
                scheduler_cache_store: schedulerStore.value, scheduler_heartbeat_key: schedulerKey.value,
                backup_dir: backup.value, backup_engine: backupEngine.value, backup_schema: backupSchema.value,
                required_tables: tables.value, monitor: monitor.checked ? 1 : 0,
                alerts: JSON.stringify(Object.entries(alertBoxes).filter(([, box]) => box.checked).map(([key]) => key))
            }, result => { lastResult = 'Site profile saved.'; update(result.profile); }));
            content.append(profileActions);
            if (!profile) return;

            button(profileActions, 'Run health checks', () => request('sample', {domain}, result => {
                lastResult = 'Health report loaded.'; update(result.profile);
            }));
            button(profileActions, 'Accept current configuration as baseline', async () => {
                if (!await UniselvModal.ask('Accept the displayed site configuration as the drift baseline?')) return;
                request('baseline', {domain}, () => {
                    lastResult = 'Baseline saved.';
                    request('sample', {domain}, result => update(result.profile));
                });
            });
            button(profileActions, 'Test backup restore', () => request('restore', {domain}, result => {
                lastResult = result.profile.restore.ok ? 'Backup restore verified in temporary storage.' : 'Backup restore check needs attention.';
                update(result.profile);
            }));
            button(profileActions, 'Remove site profile', async () => {
                if (!await UniselvModal.ask('Remove the site profile and its saved health history?')) return;
                request('remove', {domain}, () => { lastResult = 'Site profile removed.'; load(); });
            });

            const report = profile.report || {};
            const restore = profile.restore || {};
            const summary = mk('ul');
            const line = (label, value) => summary.append(mk('li', {}, mk('strong', {}, label + ' '), String(value)));
            line('Last health check', date(profile.sampled_at));
            if (profile.sampled_at) {
                const t = report.telemetry || {};
                line('Queue depth', t.pending ?? 'Unavailable');
                line('Oldest ready database job', t.oldest_seconds === undefined ? 'Unavailable' : t.oldest_seconds + ' seconds');
                line('Worker heartbeat', date(t.worker_heartbeat));
                line('Scheduler heartbeat', date(t.scheduler_heartbeat));
                line('Public WebSocket', (report.relay?.state || 'Unconfigured') + (report.relay?.status ? ' (HTTP ' + report.relay.status + ')' : ''));
                line('Configuration drift', report.baseline_set ? (report.drift?.map(item => item.item).join(', ') || 'No changes detected') : 'Baseline pending');
                for (const item of report.drift || []) {
                    line(item.item, 'Expected ' + JSON.stringify(item.expected) + ' · Observed ' + JSON.stringify(item.observed));
                }
                for (const item of report.services || []) line(item.type + ' · ' + item.name, item.state);
                for (const value of Object.values(report.attention || {})) line('Attention', value);
            }
            const engineLabel = engine => engine === 'mariadb' ? 'MySQL / MariaDB' : 'SQLite';
            line('Last successful backup restore', restore.last_success_at
                ? engineLabel(restore.last_success_engine || restore.engine) + ' · ' + date(restore.last_success_at)
                : date(null));
            if (restore.tested_at) line('Latest restore drill', restore.ok ? restore.backup + ' · ' + restore.tables + ' tables verified' : restore.error || 'Failed');
            content.append(summary);

            content.append(mk('h6', {}, 'Manage site service'));
            const setup = grid();
            const type = field(setup, 'Service type', select([
                ['queue', 'Queue worker'], ['scheduler', 'Laravel Scheduler'], ['horizon', 'Laravel Horizon'],
                ['reverb', 'Laravel Reverb'], ['voice_relay', 'Voice relay']
            ], 'queue'));
            const serviceConn = input('Worker connection', config.queue_connection, 'text', setup);
            const serviceQueue = input('Worker queue', config.queue, 'text', setup);
            const workers = input('Worker count', 1, 'number', setup);
            const wanted = field(setup, 'Desired state', select([['1', 'Enabled'], ['0', 'Disabled']], '1'));
            content.append(setup);
            const getService = () => ({domain, service_type: type.value, queue_connection: serviceConn.value,
                queue: serviceQueue.value, workers: workers.value, enabled: wanted.value});
            const serviceActions = actions();
            const planText = mk('pre', {style: 'white-space:pre-wrap;overflow-wrap:anywhere;'});
            button(serviceActions, 'Preview service change', () => request('preview', getService(), result => {
                previewToken = result.preview_token;
                planText.textContent = result.plan.unit_name + '\n' + result.plan.command + '\n'
                    + (result.plan.enabled ? 'Enable' : 'Disable') + ' · ' + result.plan.memory_mib + ' MiB/worker'
                    + (result.plan.port ? ' · Port ' + result.plan.port : '');
                status.textContent = 'Review the service preview before applying.';
                apply.disabled = false;
            }));
            const apply = button(serviceActions, 'Apply previewed change', () => {
                if (!previewToken) return;
                request('apply', {...getService(), preview_token: previewToken}, result => {
                    lastResult = 'Service applied: ' + result.active_state + '.';
                    load();
                });
            });
            apply.disabled = true;
            const invalidatePreview = () => { previewToken = undefined; apply.disabled = true; planText.textContent = ''; };
            setup.oninput = invalidatePreview;
            setup.onchange = invalidatePreview;
            content.append(serviceActions, planText);
        };
        const load = () => request('list', {}, result => { data = result; render(); });
        section.addEventListener('toggle', () => { if (section.open) load(); });
    }
});
