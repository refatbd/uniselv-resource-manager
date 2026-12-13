/**
 * UNISELV Resource Manager Frontend Application
 * Lightweight, accessible, dependency-free interactive UI, real-time telemetry animation,
 * modern toast/modal notification system, and native SVG chart renderer.
 */

// ==================== DYNAMIC I18N SYSTEM ====================
const UniselvI18n = {
    locale: (typeof window !== 'undefined' && window.UNISELV_LOCALE) ? window.UNISELV_LOCALE : 'en',
    translations: (typeof window !== 'undefined' && window.UNISELV_TRANSLATIONS) ? window.UNISELV_TRANSLATIONS : {},
    t: function(key, fallback) {
        if (this.translations && this.translations[key]) {
            return this.translations[key];
        }
        return fallback !== undefined ? fallback : key;
    }
};

// ==================== MODERN TOAST NOTIFICATION SYSTEM ====================
const UniselvNotify = {
    container: null,

    init: function() {
        if (!this.container) {
            this.container = document.getElementById('uniselv-toast-container');
            if (!this.container) {
                this.container = document.createElement('div');
                this.container.id = 'uniselv-toast-container';
                this.container.className = 'uniselv-toast-container';
                document.body.appendChild(this.container);
            }
        }
    },

    show: function(type, title, message, duration = 4500) {
        this.init();

        const activeTheme = document.querySelector('.uniselv-container')?.getAttribute('data-theme') || 
                            document.body.getAttribute('data-uniselv-theme') || 
                            document.documentElement.getAttribute('data-uniselv-theme') || 
                            localStorage.getItem('uniselv_theme') || 'dark';
        if (this.container) {
            this.container.setAttribute('data-theme', activeTheme);
            this.container.setAttribute('data-uniselv-theme', activeTheme);
        }

        const safe = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        const toast = document.createElement('div');
        toast.className = `uniselv-toast uniselv-toast-${type}`;
        toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

        const icons = {
            success: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>`,
            error: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>`,
            warning: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`,
            info: `<svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`
        };

        toast.innerHTML = `
            <div class="uniselv-toast-icon">${icons[type] || icons.info}</div>
            <div class="uniselv-toast-body">
                <div class="uniselv-toast-title">${safe(title)}</div>
                <div class="uniselv-toast-msg">${safe(message)}</div>
            </div>
            <button class="uniselv-toast-close" title="Dismiss">&times;</button>
            <div class="uniselv-toast-progress">
                <div class="uniselv-toast-progress-fill" style="animation-duration: ${duration}ms;"></div>
            </div>
        `;

        this.container.appendChild(toast);

        // Close on click
        const closeBtn = toast.querySelector('.uniselv-toast-close');
        let timer = null;

        const dismiss = () => {
            if (timer) clearTimeout(timer);
            toast.classList.add('uniselv-toast-dismissing');
            setTimeout(() => {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 300);
        };

        closeBtn.addEventListener('click', dismiss);
        timer = setTimeout(dismiss, duration);
    },

    success: function(msg, title = 'Operation Successful') {
        this.show('success', title, msg, 4500);
    },

    error: function(msg, title = 'Error Encountered') {
        this.show('error', title, msg, 6500);
    },

    warning: function(msg, title = 'Attention Required') {
        this.show('warning', title, msg, 5500);
    },

    info: function(msg, title = 'System Notification') {
        this.show('info', title, msg, 4500);
    }
};

// Notifications remain scoped to this plugin; Webuzo owns window.alert.

// ==================== MODERN MODAL DIALOG SYSTEM ====================
const UniselvModal = {
    _esc: function(text) {
        const d = document.createElement('div');
        d.textContent = String(text ?? '');
        return d.innerHTML.replace(/\n/g, '<br>');
    },
    // Promise-based replacement for window.confirm(): resolves true on confirm, false otherwise.
    ask: function(message, opts = {}) {
        const text = String(message ?? '');
        const danger = opts.danger ?? /\b(remove|purge|uninstall|revoke|disable|delete|stop|kill|disconnect)\b/i.test(text);
        return new Promise(resolve => {
            this.confirm({
                title: opts.title || (danger ? 'Please confirm' : 'Are you sure?'),
                message: this._esc(text),
                icon: danger ? 'danger' : (opts.icon || 'info'),
                confirmText: opts.confirmText || (danger ? 'Yes, continue' : 'Continue'),
                cancelText: opts.cancelText || 'Cancel',
                isDanger: danger,
                onConfirm: () => resolve(true),
                onCancel: () => resolve(false),
            });
        });
    },
    // Replacement for window.alert(): one OK button.
    alert: function(message, opts = {}) {
        return new Promise(resolve => {
            this.confirm({
                title: opts.title || 'Notice',
                message: opts.html ? String(message ?? '') : this._esc(message),
                icon: opts.icon || 'info',
                confirmText: opts.okText || 'OK',
                cancelText: '',
                onConfirm: () => resolve(),
                onCancel: () => resolve(),
            });
        });
    },
    confirm: function({ title, message, icon = 'warning', confirmText = 'Confirm', cancelText = 'Cancel', isDanger = false, onConfirm, onCancel }) {
        const backdrop = document.createElement('div');
        backdrop.className = 'uniselv-modal-backdrop';

        const icons = {
            warning: `<div class="uniselv-modal-icon icon-modal-warning"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg></div>`,
            danger: `<div class="uniselv-modal-icon icon-modal-danger"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></div>`,
            info: `<div class="uniselv-modal-icon icon-modal-info"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg></div>`
        };

        backdrop.innerHTML = `
            <div class="uniselv-modal">
                ${icons[icon] || icons.warning}
                <div class="uniselv-modal-title">${title}</div>
                <div class="uniselv-modal-msg">${message}</div>
                <div class="uniselv-modal-actions">
                    <button class="uniselv-modal-btn uniselv-modal-cancel"${cancelText ? '' : ' hidden'}>${cancelText}</button>
                    <button class="uniselv-modal-btn uniselv-modal-confirm ${isDanger ? 'danger' : ''}">${confirmText}</button>
                </div>
            </div>
        `;

        const previousFocus = document.activeElement;
        const dialog = backdrop.querySelector('.uniselv-modal');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', title);
        const currentTheme = document.querySelector('.uniselv-container')?.getAttribute('data-theme') || localStorage.getItem('uniselv_theme') || 'light';
        backdrop.setAttribute('data-theme', currentTheme);
        const targetParent = document.querySelector('.uniselv-container') || document.body;
        targetParent.appendChild(backdrop);
        setTimeout(() => backdrop.classList.add('show'), 20);

        const close = () => {
            backdrop.removeEventListener('keydown', onKey);
            previousFocus?.focus();
            backdrop.classList.remove('show');
            setTimeout(() => {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            }, 250);
        };

        const cancelBtn = backdrop.querySelector('.uniselv-modal-cancel');
        const confirmBtn = backdrop.querySelector('.uniselv-modal-confirm');

        cancelBtn.addEventListener('click', () => {
            close();
            if (typeof onCancel === 'function') onCancel();
        });

        confirmBtn.addEventListener('click', () => {
            close();
            if (typeof onConfirm === 'function') onConfirm();
        });

        const onKey = e => {
            if (e.key === 'Escape') { e.preventDefault(); cancelBtn.click(); }
            if (e.key === 'Tab') {
                e.preventDefault();
                (document.activeElement === cancelBtn ? confirmBtn : cancelBtn).focus();
            }
        };
        backdrop.addEventListener('keydown', onKey);
        (cancelText ? cancelBtn : confirmBtn).focus();

        // Close on clicking backdrop
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) {
                close();
                if (typeof onCancel === 'function') onCancel();
            }
        });
    }
};

// ==================== REUSABLE CLIENT-SIDE PAGINATION ====================
const UniselvPagination = {
    render: function({ containerId, totalItems, currentPage, pageSize, onPageChange, onPageSizeChange }) {
        const container = document.getElementById(containerId);
        if (!container) return;
        if (totalItems <= 0) {
            container.innerHTML = '';
            return;
        }
        const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
        currentPage = Math.min(Math.max(1, currentPage), totalPages);
        const startIdx = (currentPage - 1) * pageSize + 1;
        const endIdx = Math.min(currentPage * pageSize, totalItems);

        let html = `
            <div class="uniselv-pagination-info">
                Showing <strong>${startIdx}</strong> to <strong>${endIdx}</strong> of <strong>${totalItems}</strong> entries
            </div>
            <div class="uniselv-pagination-controls">
                <select class="uniselv-page-size-select" title="Rows per page">
                    <option value="10" ${pageSize === 10 ? 'selected' : ''}>10 / page</option>
                    <option value="15" ${pageSize === 15 ? 'selected' : ''}>15 / page</option>
                    <option value="25" ${pageSize === 25 ? 'selected' : ''}>25 / page</option>
                    <option value="50" ${pageSize === 50 ? 'selected' : ''}>50 / page</option>
                </select>
                <button class="uniselv-page-btn prev-btn" ${currentPage <= 1 ? 'disabled' : ''}>&laquo; Prev</button>
        `;

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + 4);
        if (endPage - startPage < 4) {
            startPage = Math.max(1, endPage - 4);
        }
        for (let p = startPage; p <= endPage; p++) {
            html += `<button class="uniselv-page-btn page-num-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
        }

        html += `
                <button class="uniselv-page-btn next-btn" ${currentPage >= totalPages ? 'disabled' : ''}>Next &raquo;</button>
            </div>
        `;
        container.innerHTML = html;

        const sel = container.querySelector('.uniselv-page-size-select');
        if (sel) {
            sel.addEventListener('change', (e) => {
                if (typeof onPageSizeChange === 'function') onPageSizeChange(parseInt(e.target.value, 10));
            });
        }
        const prevBtn = container.querySelector('.prev-btn');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentPage > 1 && typeof onPageChange === 'function') onPageChange(currentPage - 1);
            });
        }
        const nextBtn = container.querySelector('.next-btn');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                if (currentPage < totalPages && typeof onPageChange === 'function') onPageChange(currentPage + 1);
            });
        }
        container.querySelectorAll('.page-num-btn').forEach(b => {
            b.addEventListener('click', (e) => {
                const p = parseInt(e.target.getAttribute('data-page'), 10);
                if (p !== currentPage && typeof onPageChange === 'function') onPageChange(p);
            });
        });
    }
};

// Session-scoped, memory-only sharing of read-only telemetry. Never share mutations,
// CSRF tokens, other accounts, or data through persistent browser storage.
class UniselvLiveTelemetry {
    constructor(app) {
        this.app = app;
        this.action = app.isAdmin ? 'overview' : 'dashboard';
        this.interval = 10000;
        this.reuseMs = 5000;
        this.cached = null;
        this.receivedAt = 0;
        this.pending = false;
        this.waiters = [];
        this.subscriber = null;
        this.retryAt = 0;
        this.failures = 0;
        this.closed = false;
        this.channel = null;
        this.lockName = null;
        this.cancelRequest = null;
        this.ready = this.connect();
    }
    async connect() {
        try {
            if (!this.app.csrfToken || typeof BroadcastChannel === 'undefined' ||
                !window.crypto?.subtle || typeof TextEncoder === 'undefined') return;
            const identity = JSON.stringify([new URL(this.app.apiEndpoint, window.location.origin).toString(),
                this.app.currentUser, this.app.isAdmin, this.app.csrfToken]);
            const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
            if (this.closed) return;
            const key = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
            this.lockName = 'uniselv-live-v1-' + key;
            this.channel = new BroadcastChannel(this.lockName);
            this.channel.onmessage = event => this.receive(event.data);
            this.post({kind: 'hello'});
        } catch (_) { this.lockName = null; }
    }
    sampleEpoch(data) {
        const row = this.action === 'overview' ? (data?.host || data?.server) : data?.current;
        return Number(row?.last_sample_epoch) || 0;
    }
    fresh() {
        const age = Date.now() - this.receivedAt;
        return this.cached !== null && age >= 0 && age < this.reuseMs;
    }
    post(message) {
        try { this.channel?.postMessage({...message, action: this.action}); } catch (_) {}
    }
    receive(message) {
        if (this.closed || !message || message.action !== this.action) return;
        if (message.kind === 'hello') {
            if (this.fresh()) this.post({kind: 'sample', at: this.receivedAt, data: this.cached});
            return;
        }
        const now = Date.now();
        if (message.kind === 'failure' && Number.isFinite(message.until) &&
            message.until > now && message.until <= now + 60000 && !this.fresh()) {
            this.retryAt = Math.max(this.retryAt, message.until);
            this.failures = Math.max(this.failures, Math.min(6, Number(message.failures) || 1));
            const callbacks = this.waiters.splice(0);
            if (!callbacks.length && this.subscriber && this.app.isLiveTelemetryVisible()) callbacks.push(this.subscriber);
            this.notify(callbacks, new Error('Telemetry connection unavailable'), null);
            return;
        }
        if (message.kind !== 'sample' || !Number.isFinite(message.at) || message.at <= this.receivedAt ||
            message.at > now + 1000 || now - message.at >= this.reuseMs ||
            !message.data || typeof message.data !== 'object' || message.data.error ||
            this.sampleEpoch(message.data) < this.sampleEpoch(this.cached)) return;
        this.cached = message.data;
        this.receivedAt = Math.min(now, message.at);
        this.failures = 0;
        this.retryAt = 0;
        const callbacks = this.waiters.splice(0);
        if (!callbacks.length && this.subscriber && this.app.isLiveTelemetryVisible()) callbacks.push(this.subscriber);
        this.notify(callbacks, null, this.cached);
    }
    notify(callbacks, error, data) {
        for (const callback of callbacks) {
            try { callback(error, data); } catch (error) { console.error('Telemetry render failed', error); }
        }
    }
    read(action, callback) {
        if (action !== this.action) throw new Error('Telemetry scope mismatch');
        if (this.closed) return;
        this.subscriber = callback;
        if (this.fresh()) { callback(null, this.cached); return; }
        if (Date.now() < this.retryAt) { callback(new Error('Telemetry reconnect pending'), null); return; }
        this.waiters.push(callback);
        if (this.pending) return;
        this.pending = true;
        const run = async () => {
            // Process any queued cross-tab sample before issuing another request.
            await new Promise(resolve => setTimeout(resolve, 0));
            if (this.closed) return;
            if (this.fresh()) { this.finish(null, this.cached, false); return; }
            if (Date.now() < this.retryAt) { this.finish(new Error('Telemetry reconnect pending'), null, false); return; }
            await new Promise(resolve => {
                this.cancelRequest = this.app.callApi(action, action === 'dashboard' ? {view: 'live'} : {}, (error, data) => {
                    this.finish(error || (data?.error ? new Error('Telemetry request failed') : null), data, true);
                    resolve();
                }, {timeoutMs: 15000});
            });
        };
        this.ready.then(() => {
            if (this.closed) return;
            const locks = typeof navigator !== 'undefined' ? navigator.locks : null;
            if (this.channel && this.lockName && locks?.request) {
                return locks.request(this.lockName, run);
            }
            return run();
        }).catch(error => { if (!this.closed) this.finish(error, null, true); });
    }
    finish(error, data, network) {
        this.pending = false;
        this.cancelRequest = null;
        if (this.closed) return;
        if (error && this.fresh()) { error = null; data = this.cached; network = false; }
        if (!error && this.cached && this.sampleEpoch(data) < this.sampleEpoch(this.cached)) { data = this.cached; network = false; }
        if (!error && (!data || typeof data !== 'object')) error = new Error('Telemetry unavailable');
        if (error) {
            if (network) {
                this.failures++;
                this.retryAt = Date.now() + Math.min(60000, this.interval * Math.pow(2, this.failures - 1));
                this.post({kind: 'failure', until: this.retryAt, failures: this.failures});
            }
        } else {
            this.cached = data;
            if (network) this.receivedAt = Date.now();
            this.failures = 0;
            this.retryAt = 0;
            if (network) this.post({kind: 'sample', at: this.receivedAt, data});
        }
        this.notify(this.waiters.splice(0), error, error ? null : data);
    }
    close() {
        this.closed = true;
        if (this.cancelRequest) this.cancelRequest();
        this.channel?.close();
        this.waiters = [];
        this.subscriber = null;
    }
}

// ==================== MAIN APPLICATION CONTROLLER ====================
const UniselvResMan = {
    apiEndpoint: '',
    isAdmin: false,
    currentUser: '',
    csrfToken: '',
    pollTimer: null,

    initTheme: function() {
        let theme = 'light';
        try {
            theme = localStorage.getItem('uniselv_theme') || 'light';
        } catch(e) {}
        this.applyTheme(theme);
    },

    toggleTheme: function() {
        const container = document.getElementById('uniselv-main-container') || document.querySelector('.uniselv-container');
        const current = container?.getAttribute('data-theme') || 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        this.applyTheme(next);
        try {
            localStorage.setItem('uniselv_theme', next);
        } catch(e) {}
        if (typeof UniselvToast !== 'undefined' && UniselvToast.show) {
            UniselvToast.show(next === 'dark' ? 'Dark theme enabled' : 'Light theme enabled', 'info', 1600);
        }
    },

    applyTheme: function(theme) {
        const container = document.getElementById('uniselv-main-container') || document.querySelector('.uniselv-container');
        if (container) {
            container.setAttribute('data-theme', theme);
        }
        document.documentElement.setAttribute('data-uniselv-theme', theme);
        document.body.setAttribute('data-uniselv-theme', theme);
        document.querySelectorAll('.uniselv-modal-overlay, .uniselv-modal, [id*="modal"]').forEach(m => m.setAttribute('data-theme', theme));
        const toggleBtn = document.getElementById('uniselv-theme-toggle');
        if (toggleBtn) {
            toggleBtn.setAttribute('data-current-theme', theme);
            toggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme');
            const labelEl = toggleBtn.querySelector('.uniselv-theme-label');
            if (labelEl) {
                labelEl.textContent = theme === 'dark' ? 'Dark' : 'Light';
            }
        }
    },

    init: function(endpoint, isAdmin, user, csrfToken) {
        this.apiEndpoint = endpoint;
        this.isAdmin = isAdmin;
        this.currentUser = user;
        this.csrfToken = csrfToken || '';
        this.initTheme();
        this.bindTabs();
        this.bindEvents();

        this.startLivePolling();
        if (this.isAdmin) {
            this.loadFeatureSettings();
            this.loadStorageSettings();
            const sel = document.getElementById('admin-user-selector');
            if (sel && sel.value) {
                this.selectedAdminUser = sel.value;
            }
        }

        const defaultTab = this.isAdmin ? 'overview' : 'dashboard';
        const initialTab = this.resolveTabAlias(window.location.hash);
        const initialExists = initialTab && document.querySelector(`.uniselv-tab-btn[data-tab="${initialTab}"]`);
        this.switchTab(initialExists ? initialTab : defaultTab, !window.location.hash);
        if (!this.isAdmin) {
            this.loadEnduserStackSuite();
            if (initialTab && initialTab !== 'dashboard') this.refreshLiveTelemetry(true);
        }
    },

    resolveTabAlias: function(hash) {
        if (!hash) return null;
        let clean = String(hash).replace(/^#+/, '').trim().toLowerCase();
        clean = clean.replace(/^tab-/, '');
        if (!/^[a-z][a-z0-9-]*$/.test(clean)) return null;
        const aliasMap = {
            'current-usage': 'processes',
            'usage': 'processes',
            'server-overview': 'overview',
            'events': 'notifications',
            'notifs': 'notifications',
            'charts': 'history',
            'shield': 'goldenshield',
            'storage': 'settings'
        };
        return aliasMap[clean] || clean;
    },

    handleHashChange: function() {
        const target = this.resolveTabAlias(window.location.hash);
        if (!target) return;
        const btn = document.querySelector(`.uniselv-tab-btn[data-tab="${target}"]`);
        if (btn && !btn.classList.contains('active')) {
            this.switchTab(target, false);
        }
    },

    translate: function(key, fallback) {
        return window.UNISELV_TRANSLATIONS?.[key] || fallback;
    },

    bindTabs: function() {
        const tabs = document.querySelector('.uniselv-tabs');
        if (tabs && !document.getElementById('uniselv-mobile-section')) {
            const label = document.createElement('label');
            label.className = 'uniselv-mobile-navigation';
            label.textContent = this.translate('section', 'Section');
            const select = document.createElement('select');
            select.id = 'uniselv-mobile-section';
            select.className = 'uniselv-select';
            tabs.querySelectorAll('.uniselv-tab-btn').forEach(button => {
                const option = document.createElement('option');
                option.value = button.dataset.tab;
                option.textContent = button.textContent.trim();
                select.appendChild(option);
            });
            select.addEventListener('change', () => this.switchTab(select.value));
            label.appendChild(select);
            tabs.before(label);
        }
        if (tabs && this.isAdmin && !document.getElementById('uniselv-more-sections')) {
            const label = this.translate('more_sections', 'More sections');
            const select = document.createElement('select');
            select.id = 'uniselv-more-sections';
            select.className = 'uniselv-section-overflow uniselv-cpanel-select';
            select.setAttribute('aria-label', label);
            select.add(new Option(label, ''));
            const primary = new Set(['overview', 'accounts', 'analytics', 'openswoole', 'platform', 'health', 'settings']);
            tabs.querySelectorAll('.uniselv-tab-btn').forEach(button => {
                if (primary.has(button.dataset.tab)) return;
                button.classList.add('uniselv-secondary-tab');
                select.add(new Option(button.textContent.trim(), button.dataset.tab));
            });
            select.addEventListener('change', () => {
                if (select.value) this.switchTab(select.value);
            });
            tabs.appendChild(select);
        }
        if (tabs && !tabs.dataset.uniselvDelegated) {
            tabs.dataset.uniselvDelegated = '1';
            tabs.addEventListener('click', (e) => {
                const targetBtn = e.target.closest('.uniselv-tab-btn');
                if (!targetBtn || !tabs.contains(targetBtn)) return;
                e.preventDefault();
                const targetTab = targetBtn.getAttribute('data-tab');
                if (targetTab) this.switchTab(targetTab, true);
            });
        }
        document.querySelectorAll('.uniselv-tab-btn').forEach(btn => {
            btn.setAttribute('aria-controls', 'tab-' + btn.dataset.tab);
            btn.setAttribute('role', 'tab');
            if (!btn.type) btn.type = 'button';
            if (!btn.id) btn.id = 'uniselv-tab-' + btn.dataset.tab;
            const panel = document.getElementById('tab-' + btn.dataset.tab);
            if (panel) {
                panel.setAttribute('role', 'tabpanel');
                panel.setAttribute('aria-labelledby', btn.id);
            }
            btn.addEventListener('keydown', event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                const allTabs = [...btn.closest('.uniselv-tabs').querySelectorAll('.uniselv-tab-btn')]
                    .filter(tab => tab.getClientRects().length);
                const index = allTabs.indexOf(btn);
                if (index < 0) return;
                event.preventDefault();
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? allTabs.length - 1 :
                    (index + (event.key === 'ArrowRight' ? 1 : -1) + allTabs.length) % allTabs.length;
                allTabs[next].focus();
            });
        });

        // Browser back/forward navigation support
        window.addEventListener('hashchange', () => {
            this.handleHashChange();
        });
    },

    switchTab: function(targetTab, updateHash = true) {
        const resolved = this.resolveTabAlias(targetTab) || targetTab;
        const btn = document.querySelector(`.uniselv-tab-btn[data-tab="${resolved}"]`);
        const content = document.getElementById('tab-' + resolved);

        if (!btn || !content) return;

        document.querySelectorAll('.uniselv-tab-btn').forEach(b => {
            b.classList.toggle('active', b === btn);
            b.setAttribute('aria-selected', String(b === btn));
            b.tabIndex = b === btn ? 0 : -1;
        });
        document.querySelectorAll('.uniselv-tab-content').forEach(c => c.classList.remove('active'));

        content.classList.add('active');
        const mobileSelect = document.getElementById('uniselv-mobile-section');
        if (mobileSelect) mobileSelect.value = resolved;
        const moreSections = document.getElementById('uniselv-more-sections');
        if (moreSections) moreSections.value = btn.classList.contains('uniselv-secondary-tab') ? resolved : '';

        if (updateHash) {
            if (window.history && window.history.replaceState) {
                window.history.replaceState(null, null, '#' + resolved);
            } else {
                window.location.hash = resolved;
            }
        }

        // Trigger tab-specific data loading
        if (this.isAdmin) {
            if (resolved === 'overview') {
                this.loadAdminOverview();
            } else if (resolved === 'openswoole') {
                this.loadOpenSwooleGovernance();
            } else if (resolved === 'platform') {
                this.loadPlatformAdmin();
                if (this.loadAdminExtras) this.loadAdminExtras();
            } else if (resolved === 'health') {
                this.loadPhpLifecycle();
                this.loadRuntimeGovernance();
            } else if (resolved === 'settings') {
                this.loadFeatureSettings();
                this.loadStorageSettings();
            } else if (resolved === 'goldenshield') {
                this.refreshBackupsList();
            } else if (resolved === 'capacity') {
                this.loadCapacityPlanning();
            } else if (resolved === 'reports') {
                this.loadScheduledReports();
                this.loadReportSchedule();
            } else if (resolved === 'integrations') {
                this.loadPackageMappings();
                this.loadPermissions();
                this.loadFeatureMatrix();
            } else if (resolved === 'auditlog') {
                this.loadAuditLogs();
            } else if (resolved === 'analytics') {
                const sel = document.getElementById('admin-user-selector');
                const targetU = this.selectedAdminUser || (sel ? sel.value : '');
                if (sel && targetU) {
                    sel.value = targetU;
                    this.onAdminUserSelected(targetU);
                }
            } else if (resolved === 'accounts') {
                this.initAccountsPagination();
            }
        } else {
            if (resolved === 'dashboard') {
                this.refreshLiveTelemetry(true);
                this.loadEnduserStackSuite();
                if (this.loadEnduserExtras) this.loadEnduserExtras();
            } else if (resolved === 'processes') {
                const tf = document.getElementById('uniselv-usage-timeframe')?.value || 'today';
                this.loadCurrentUsage(tf);
                this.loadServiceUsage('enduser');
                this.loadLiveProcesses();
                this.loadEnduserOpenSwoole();
            } else if (resolved === 'snapshots') {
                this.loadEnduserSnapshotsIndex();
            } else if (resolved === 'notifications') {
                this.loadEnduserNotifications();
            } else if (resolved === 'services') {
                this.loadEnduserServices();
                if (this.loadEnduserExtras) this.loadEnduserExtras();
            } else if (resolved === 'features') {
                this.loadEnduserFeatures();
            } else if (resolved === 'history') {
                const range = this.activeEnduserRange || '1h';
                this.loadHistory(range);
            }
        }
    },

    bindEvents: function() {
        document.querySelectorAll('.uniselv-container input, .uniselv-container select, .uniselv-container textarea').forEach(el => {
            if (el.labels?.length || el.getAttribute('aria-label')) return;
            const group = el.closest('.uniselv-form-group');
            const label = group?.querySelector('label');
            el.setAttribute('aria-label', label?.textContent.trim() || el.placeholder || el.id.replace(/[-_]/g, ' ') || 'Setting');
        });
        // Range buttons for history
        document.querySelectorAll('.uniselv-range-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.uniselv-range-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                const range = e.target.getAttribute('data-range');
                this.activeEnduserRange = range;
                this.loadHistory(range);
            });
        });

        // Search in admin table with pagination integration
        const searchInput = document.getElementById('uniselv-account-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.adminAccountsQuery = e.target.value;
                this.adminAccountsPage = 1;
                this.renderAccountsPage();
            });
        }
    },

    adminAccountsPage: 1,
    adminAccountsPageSize: 15,
    adminAccountsQuery: '',

    initAccountsPagination: function() {
        this.renderAccountsPage();
    },

    renderAccountsPage: function() {
        const rows = Array.from(document.querySelectorAll('.uniselv-account-row'));
        if (rows.length === 0) return;

        const q = (this.adminAccountsQuery || '').toLowerCase();
        const matchedRows = rows.filter(row => {
            const uname = (row.getAttribute('data-user') || '').toLowerCase();
            const domain = (row.getAttribute('data-domain') || '').toLowerCase();
            return !q || uname.includes(q) || domain.includes(q);
        });

        // Hide all rows initially
        rows.forEach(r => r.style.display = 'none');

        const totalItems = matchedRows.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / this.adminAccountsPageSize));
        this.adminAccountsPage = Math.min(Math.max(1, this.adminAccountsPage), totalPages);

        const startIdx = (this.adminAccountsPage - 1) * this.adminAccountsPageSize;
        const pageRows = matchedRows.slice(startIdx, startIdx + this.adminAccountsPageSize);
        pageRows.forEach(r => r.style.display = '');

        UniselvPagination.render({
            containerId: 'uniselv-accounts-pagination',
            totalItems: totalItems,
            currentPage: this.adminAccountsPage,
            pageSize: this.adminAccountsPageSize,
            onPageChange: (newPage) => {
                this.adminAccountsPage = newPage;
                this.renderAccountsPage();
            },
            onPageSizeChange: (newSize) => {
                this.adminAccountsPageSize = newSize;
                this.adminAccountsPage = 1;
                this.renderAccountsPage();
            }
        });
    },

    isLiveTelemetryVisible: function() {
        if (document.hidden) return false;
        const tab = document.getElementById(this.isAdmin ? 'tab-overview' : 'tab-dashboard');
        return !!tab && tab.classList.contains('active');
    },

    requestLiveTelemetry: function(action, callback) {
        if (this.liveTelemetry) return this.liveTelemetry.read(action, callback);
        return this.callApi(action, action === 'dashboard' ? {view: 'live'} : {}, callback);
    },

    refreshLiveTelemetry: function(initial = false) {
        if (!initial && !this.isLiveTelemetryVisible()) return;
        if (this.isAdmin) { this.loadAdminOverview(); return; }
        this.requestLiveTelemetry('dashboard', (error, data) => {
            if (error || !data || data.error) { this.showTelemetryFreshness(null, true); return; }
            this.updateDashboardMetrics(data);
        });
    },

    startLivePolling: function() {
        if (this.pollTimer) clearInterval(this.pollTimer);
        if (!this.liveTelemetry || this.liveTelemetry.closed) this.liveTelemetry = new UniselvLiveTelemetry(this);
        this.pollTimer = setInterval(() => this.refreshLiveTelemetry(), 10000);
        if (this.freshnessTimer) clearInterval(this.freshnessTimer);
        this.freshnessTimer = setInterval(() => {
            if (!document.hidden && this.telemetryAgeInitialized) this.renderTelemetryFreshness();
        }, 1000);
        if (!this.telemetryLifecycleBound) {
            this.telemetryLifecycleBound = true;
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && this.pollTimer) this.refreshLiveTelemetry();
            });
            window.addEventListener('pagehide', () => {
                clearInterval(this.pollTimer);
                clearInterval(this.freshnessTimer);
                this.pollTimer = null;
                this.freshnessTimer = null;
                this.liveTelemetry?.close();
            });
            window.addEventListener('pageshow', event => {
                if (event.persisted) { this.startLivePolling(); this.refreshLiveTelemetry(); }
            });
        }
    },

    showTelemetryFreshness: function(epoch, failed = false) {
        this.telemetryAgeInitialized = true;
        this.telemetryLastEpoch = epoch;
        this.telemetryConnectionFailed = failed;
        this.renderTelemetryFreshness();
    },

        renderTelemetryFreshness: function() {
        const epoch = this.telemetryLastEpoch;
        const failed = this.telemetryConnectionFailed;
        const el = document.getElementById(this.isAdmin ? 'admin-telemetry-freshness' : 'uniselv-telemetry-freshness');
        if (!el) return;
        const age = epoch ? Math.max(0, Math.floor(Date.now() / 1000 - epoch)) : null;
        const stale = failed || age === null || age > 180;
        const lastSample = !stale && !this.isAdmin && (!this.isLiveTelemetryVisible() || age > 30);
        el.classList.toggle('badge-last-sample', lastSample);
        const dotClass = stale ? 'dot-danger' : lastSample ? 'dot-neutral' : 'dot-normal';
        if (stale) el.classList.add('badge-stale');
        else el.classList.remove('badge-stale');
        const msg = failed ? this.translate('telemetry_offline', 'Telemetry offline') :
            (age === null ? this.translate('telemetry_waiting', 'Waiting for telemetry') :
                this.translate(stale ? 'telemetry_stale' : lastSample ? 'telemetry_last_sample' : 'telemetry_live', stale ? 'Stale telemetry' : lastSample ? 'Last sample' : 'Live telemetry'));
        if (el.dataset.status !== msg) {
            el.dataset.status = msg;
            el.innerHTML = '<span aria-hidden="true" class="uniselv-live-dot"></span> <span></span><span aria-hidden="true"></span>';
            el.children[1].textContent = msg;
        }
        el.firstElementChild.className = 'uniselv-live-dot ' + dotClass;
        el.lastElementChild.textContent = !failed && age !== null ? '· ' + age + 's' : '';
    },

    sparklineSamples: [],
    updateMeasuredSparklines: function(cur) {
        const epoch = Number(cur.last_sample_epoch);
        if (!Number.isFinite(epoch) || epoch <= 0) return;
        let samples = this.sparklineSamples;
        if (!samples.length || samples[samples.length - 1].t < epoch) {
            samples.push({t: epoch, cpu: Number(cur.cpu_percent), mem: Number(cur.mem_current_bytes),
                          io: Number(cur.read_bytes_sec) + Number(cur.write_bytes_sec), tasks: Number(cur.tasks_current)});
        }
        samples = this.sparklineSamples = samples.filter(p => p.t >= epoch - 300);
        if (samples.length < 2) {
            document.querySelectorAll('.uniselv-sparkline-wrap').forEach(w => delete w.dataset.measured);
            return;
        }
        for (const metric of ['cpu', 'mem', 'io', 'tasks']) {
            const wrap = document.querySelector(`#uniselv-card-${metric} .uniselv-sparkline-wrap`);
            if (!wrap || samples.some(p => !Number.isFinite(p[metric]))) continue;
            const max = Math.max(1, ...samples.map(p => p[metric]));
            const span = Math.max(1, samples[samples.length-1].t - samples[0].t);
            const coords = samples.map(p => `${((p.t-samples[0].t)/span*100).toFixed(2)} ${(38-p[metric]/max*36).toFixed(2)}`);
            const line = 'M' + coords.join(' L');
            const paths = wrap.querySelectorAll('path');
            if (paths.length < 2) continue;
            paths[0].setAttribute('d', line + ' L100 40 L0 40 Z');
            paths[1].setAttribute('d', line);
            wrap.dataset.measured = 'true';
            wrap.title = `Measured trend: ${samples.length} samples since this page opened, up to 5 minutes. Each card uses its own vertical scale.`;
        }
    },

    metricNumber: function(value) {
        if (!['number','string'].includes(typeof value) || (typeof value==='string' && value.trim()==='')) return null;
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
    },

    adminGaugePercentages: function(host, shield) {
        const calc = shield.configured_policy || {};
        const cores = this.metricNumber(host.cpu_cores ?? host.cpu_count);
        const quota = this.metricNumber(shield.customer_cpu_percent ?? calc.customerCpuPercent);
        const load = host.telemetry_available === false ? null : this.metricNumber(host.load1);
        const used = this.metricNumber(shield.golden_mem_current_bytes);
        const maxBytes = this.metricNumber(shield.golden_mem_max_bytes);
        const percent = this.metricNumber(shield.golden_mem_percent);
        return {hardware:null, cpu:cores>0 && quota!==null ? quota/(cores*100)*100 : null,
            ram:used!==null && maxBytes>0 ? used/maxBytes*100 : percent,
            load:cores>0 && load!==null ? load/cores*100 : null};
    },

    updateGaugeCard: function(cardType, percent) {
        const number = this.metricNumber(percent);
        const known = number !== null;
        const validPct = known ? Math.max(0, Math.min(100, number)) : 0;
        const arc = document.getElementById('uniselv-arc-' + cardType);
        if (arc) {
            // SVG pathLength normalizes circle circumference to 100 units.
            arc.setAttribute('pathLength','100');
            arc.setAttribute('stroke-dasharray','100');
            arc.style.strokeDashoffset = String(100-validPct);
            arc.style.opacity = known && validPct>0 ? '1' : '0';
            arc.dataset.percent = known ? String(validPct) : '';
        }
        const thumb = document.getElementById('uniselv-thumb-rot-' + cardType);
        if (thumb) {
            thumb.style.transform = `rotate(${validPct*3.6}deg)`;
            thumb.style.opacity = known && validPct>0 ? '1':'0';
        }
        const wave = document.getElementById('uniselv-wave-' + cardType);
        if (wave) wave.style.height = `${validPct}%`;
        const wrap = arc?.closest('.uniselv-gauge-wrap');
        if (wrap) {
            wrap.dataset.metricState = known ? 'measured':'unavailable';
            wrap.title = known ? `${number.toFixed(1)}% of this metric boundary${number>100 ? ' (visual fill capped at 100%)':''}` : 'No usage percentage is represented.';
        }
    },

    updateEqualizer: function(eqId, percent, active) {
        const wrap = document.getElementById(eqId);
        if (!wrap) return;
        const bars = wrap.querySelectorAll('.eq-bar');
        if (!bars.length) return;
        const p = Math.max(10, Math.min(100, parseFloat(percent) || 0));
        const factors = [0.65, 1.15, 0.8, 1.25, 0.7, 1.05, 0.9];
        bars.forEach((bar, idx) => {
            const factor = factors[idx % factors.length];
            const h = active ? Math.min(100, Math.max(15, Math.round(p * factor))) : 15;
            bar.style.height = h + '%';
            if (active) bar.classList.add('eq-active');
            else bar.classList.remove('eq-active');
        });
    },

    updateAdminSparkline: function(wrapId, val, epoch) {
        const wrap=document.getElementById(wrapId);
        if(!wrap)return;
        const value=this.metricNumber(val), timestamp=this.metricNumber(epoch);
        if(value===null || timestamp===null || timestamp<=0){delete wrap.dataset.measured;return;}
        if(!this.adminSparkSamples)this.adminSparkSamples={};
        const arr=this.adminSparkSamples[wrapId] ||= [];
        if(!arr.length || arr[arr.length-1].t<timestamp)arr.push({t:timestamp,v:value});
        if(arr.length>20)arr.shift();
        if(arr.length<2){delete wrap.dataset.measured;return;}
        wrap.dataset.measured='true';
        wrap.title='Measured samples since this page opened; independently scaled trend, not an absolute percentage gauge.';
        const minVal = Math.min(...arr.map(p => p.v));
        const maxVal = Math.max(1, ...arr.map(p => p.v));
        const range = (maxVal - minVal) || 1;
        const coords = arr.map((p, idx) => {
            const x = (idx / (arr.length - 1) * 100).toFixed(1);
            const y = (36 - ((p.v - minVal) / range) * 28).toFixed(1);
            return `${x} ${y}`;
        });
        const line = 'M' + coords.join(' L');
        const paths = wrap.querySelectorAll('path');
        if (paths.length >= 2) {
            paths[0].setAttribute('d', line + ' L100 40 L0 40 Z');
            paths[1].setAttribute('d', line);
        }
    },

    updateDashboardMetrics: function(dash) {
        const cur = dash.current || {};
        this.showTelemetryFreshness(dash.telemetry_available === false ? null : cur.last_sample_epoch);
        if (dash.telemetry_available === false) return;
        this.updateMeasuredSparklines(cur);
        const limits = dash.limits || {};

        const permissions = dash.permissions || {};
        const thresholds = dash.thresholds || {};

        const warnCpu = thresholds.alert_threshold_cpu || 75;
        const warnMem = thresholds.alert_threshold_mem || 80;
        const warnTasks = thresholds.alert_threshold_tasks || 80;

        // 1. CPU Metrics
        const cpuVal = (typeof cur.cpu_used_percent_core !== 'undefined') ? cur.cpu_used_percent_core : (typeof cur.cpu_percent !== 'undefined' ? cur.cpu_percent : 0);
        const cpuAllowance = (typeof cur.cpu_allowance_percent !== 'undefined') ? cur.cpu_allowance_percent : 0;
        const cpuQuota = limits.cpu_quota_percent || limits.cpuquota || 100;
        const cpuBadge = (cpuAllowance > 90) ? 'badge-critical' : ((cpuAllowance >= warnCpu) ? 'badge-warning' : 'badge-normal');
        const cpuStatus = (cpuAllowance > 90) ? 'LIMIT EXCEEDED' : ((cpuAllowance >= warnCpu) ? 'ELEVATED' : 'NORMAL');

        const cpuValEl = document.getElementById('uniselv-val-cpu');
        if (cpuValEl) cpuValEl.innerText = `${cpuVal}%`;
        const cpuCoreEl = document.getElementById('uniselv-core-cpu');
        if (cpuCoreEl) cpuCoreEl.innerText = `(${Math.round(cpuVal / 100 * 100) / 100} Core)`;

        const cpuBarEl = document.getElementById('uniselv-bar-cpu');
        if (cpuBarEl) {
            cpuBarEl.style.width = Math.min(100, Math.max(0, cpuAllowance)) + '%';
            cpuBarEl.className = 'uniselv-progress-bar bar-cpu ' + ((cpuAllowance > 90) ? 'bg-danger' : ((cpuAllowance >= warnCpu) ? 'bg-warning' : ''));
        }
        const cpuBadgeEl = document.getElementById('uniselv-badge-cpu');
        if (cpuBadgeEl) {
            cpuBadgeEl.className = 'uniselv-badge ' + cpuBadge;
            cpuBadgeEl.innerText = cpuStatus;
        }
        const cpuSubEl = document.getElementById('uniselv-sub-cpu');
        if (cpuSubEl) cpuSubEl.innerHTML = `Allowance: <strong>${cpuAllowance}%</strong> used of ${cpuQuota}% limit (100% = 1 CPU Core)`;

        // 2. Memory Metrics
        const memFormatted = cur.mem_current_formatted || '0 B';
        const memPct = cur.mem_percent || 0;
        const memLimit = limits.mem_max_formatted || '1.0 GiB';
        const memBadge = (memPct > 90) ? 'badge-critical' : ((memPct >= warnMem) ? 'badge-warning' : 'badge-normal');
        const memStatus = (memPct > 90) ? 'HIGH PRESSURE' : ((memPct >= warnMem) ? 'MODERATE' : 'NORMAL');

        const memValEl = document.getElementById('uniselv-val-mem');
        if (memValEl) memValEl.innerText = memFormatted;
        const memBarEl = document.getElementById('uniselv-bar-mem');
        if (memBarEl) {
            memBarEl.style.width = Math.min(100, Math.max(0, memPct)) + '%';
            memBarEl.className = 'uniselv-progress-bar bar-mem ' + ((memPct > 90) ? 'bg-danger' : ((memPct >= warnMem) ? 'bg-warning' : ''));
        }
        const memBadgeEl = document.getElementById('uniselv-badge-mem');
        if (memBadgeEl) {
            memBadgeEl.className = 'uniselv-badge ' + memBadge;
            memBadgeEl.innerText = memStatus;
        }
        const memSubEl = document.getElementById('uniselv-sub-mem');
        if (memSubEl) memSubEl.innerHTML = `Limit: <strong>${memLimit}</strong> (App: ${cur.mem_anon_formatted ?? 'Unavailable'} | Cache: ${cur.mem_file_cache_formatted ?? 'Unavailable'})`;

        // 3. I/O Metrics
        const ioRead = cur.read_bw_formatted || '0.0 MiB/s';
        const ioWrite = cur.write_bw_formatted || '0.0 MiB/s';
        const ioTotal = cur.total_bw_formatted || `${(parseFloat(ioRead) + parseFloat(ioWrite)).toFixed(2)} MiB/s`;
        const iopsRead = cur.read_iops || 0;
        const iopsWrite = cur.write_iops || 0;
        const ioValEl = document.getElementById('uniselv-val-io');
        if (ioValEl) ioValEl.innerText = cur.total_bw_formatted || ioTotal;
        const ioSubEl = document.getElementById('uniselv-sub-io');
        const ioLimitText = (limits.read_bw_formatted && limits.write_bw_formatted) ? ` | Limit: ${limits.read_bw_formatted} R / ${limits.write_bw_formatted} W` : '';
        if (ioSubEl) ioSubEl.innerText = `Read: ${ioRead} | Write: ${ioWrite} | IOPS: ${iopsRead} R / ${iopsWrite} W${ioLimitText}`;

        let ioPct = 0;
        if (typeof cur.io_percent !== 'undefined') {
            ioPct = parseFloat(cur.io_percent);
        } else {
            const limitReadBytes = limits.read_bw_bytes || 230686720;
            const limitWriteBytes = limits.write_bw_bytes || 138412032;
            const curR = parseFloat(cur.read_bytes_sec || 0);
            const curW = parseFloat(cur.write_bytes_sec || 0);
            const rRatio = limitReadBytes > 0 ? (curR / limitReadBytes) : 0;
            const wRatio = limitWriteBytes > 0 ? (curW / limitWriteBytes) : 0;
            ioPct = Math.round(Math.max(rRatio, wRatio) * 1000) / 10;
        }

        const ioBarEl = document.getElementById('uniselv-bar-io');
        if (ioBarEl) {
            ioBarEl.style.width = Math.min(100, Math.max(0, ioPct)) + '%';
            ioBarEl.className = 'uniselv-progress-bar bar-io ' + ((ioPct > 90) ? 'bg-danger' : ((ioPct >= 65) ? 'bg-warning' : ''));
        }
        const ioBadgeEl = document.getElementById('uniselv-badge-io');
        if (ioBadgeEl) {
            const ioStatus = (ioPct > 90) ? 'THROTTLED' : ((ioPct >= 65) ? 'ELEVATED' : 'NORMAL');
            const ioBadge = (ioPct > 90) ? 'badge-critical' : ((ioPct >= 65) ? 'badge-warning' : 'badge-normal');
            ioBadgeEl.className = 'uniselv-badge ' + ioBadge;
            ioBadgeEl.innerText = ioStatus;
        }

        // 4. Tasks Metrics
        const tasksCur = cur.tasks_current || 0;
        const tasksMax = limits.tasks_max || limits.maxtask || 64;
        const tasksPct = cur.tasks_percent || 0;
        const tasksBadge = (tasksPct > 90) ? 'badge-critical' : ((tasksPct >= warnTasks) ? 'badge-warning' : 'badge-normal');
        const tasksStatus = (tasksPct > 90) ? 'TASK LIMIT NEAR' : ((tasksPct >= warnTasks) ? 'ELEVATED' : 'NORMAL');

        const tasksValEl = document.getElementById('uniselv-val-tasks');
        if (tasksValEl) tasksValEl.innerText = tasksCur;
        const tasksMaxEl = document.getElementById('uniselv-max-tasks');
        if (tasksMaxEl) tasksMaxEl.innerText = `/ ${tasksMax}`;
        const tasksSubEl = document.getElementById('uniselv-sub-tasks');
        if (tasksSubEl) tasksSubEl.innerHTML = `Includes Linux process threads. Limit: <strong>${tasksMax}</strong> max`;

        const tasksBarEl = document.getElementById('uniselv-bar-tasks');
        if (tasksBarEl) {
            tasksBarEl.style.width = Math.min(100, Math.max(0, tasksPct)) + '%';
            tasksBarEl.className = 'uniselv-progress-bar bar-tasks ' + ((tasksPct > 90) ? 'bg-danger' : ((tasksPct >= warnTasks) ? 'bg-warning' : ''));
        }
        const tasksBadgeEl = document.getElementById('uniselv-badge-tasks');
        if (tasksBadgeEl) {
            tasksBadgeEl.className = 'uniselv-badge ' + tasksBadge;
            tasksBadgeEl.innerText = tasksStatus;
        }

                this.updateGaugeCard('cpu', cpuAllowance);
        this.updateGaugeCard('mem', memPct);
        this.updateGaugeCard('io', ioPct);
        this.updateGaugeCard('tasks', tasksPct);
        const ioActive = ((Number(cur.read_bytes_sec) || 0) + (Number(cur.write_bytes_sec) || 0)) > 0;
        this.updateEqualizer('uniselv-eq-io', ioPct, ioActive);
        this.updateEqualizer('uniselv-eq-tasks', tasksPct, (Number(cur.tasks_current) || 0) > 0);

        // Apply Enduser Permissions
        if (permissions.allow_kill === false) {
            document.querySelectorAll('.uniselv-stop-proc-btn').forEach(btn => {
                btn.disabled = true;
                btn.style.opacity = '0.4';
                btn.title = 'Process termination disabled by administrator';
            });
        }
        if (permissions.allow_export === false) {
            const expBtn = document.getElementById('uniselv-export-btn');
            if (expBtn) {
                expBtn.disabled = true;
                expBtn.style.opacity = '0.4';
                expBtn.title = 'Support report export disabled by administrator';
            }
        }

        // Animated pulse highlight on cards
        ['uniselv-card-cpu', 'uniselv-card-mem', 'uniselv-card-io', 'uniselv-card-tasks'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.classList.remove('uniselv-card-pulse');
                void el.offsetWidth;
                el.classList.add('uniselv-card-pulse');
            }
        });
    },

    loadFeatureSettings: function() {
        this.callApi('get_feature_settings', {}, (err, res) => {
            if (err || res.error) {
                console.error("Failed to load feature settings:", err || res.error);
                return;
            }
            const s = res.settings || {};

            const setCheck = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.checked = (val !== false && val !== '0' && val !== 0);
            };
            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el && typeof val !== 'undefined') el.value = val;
            };

            setCheck('setting-telemetry-enabled', s.telemetry_enabled);
            setVal('setting-telemetry-interval', s.telemetry_interval || 5);
            setCheck('setting-auto-prune', s.auto_prune_hourly);

            setCheck('setting-snap-throttle', s.snapshot_on_throttle);
            setCheck('setting-snap-oom', s.snapshot_on_oom);
            setCheck('setting-snap-task', s.snapshot_on_task_limit);
            setVal('setting-snap-cooldown', s.snapshot_cooldown_sec || 60);

            setVal('setting-thresh-cpu', s.alert_threshold_cpu || 75);
            setVal('setting-thresh-mem', s.alert_threshold_mem || 80);
            setVal('setting-thresh-tasks', s.alert_threshold_tasks || 80);
            setCheck('setting-queue-load-note-enabled', s.queue_load_note_enabled);
            setVal('setting-queue-load-min-load1', typeof s.queue_load_min_load1 !== 'undefined' ? s.queue_load_min_load1 : 4.0);
            setVal('setting-queue-load-max-cpu', typeof s.queue_load_max_cpu_percent !== 'undefined' ? s.queue_load_max_cpu_percent : 80);

            setCheck('setting-allow-kill', s.enduser_allow_kill);
            setCheck('setting-allow-export', s.enduser_allow_export);
            setCheck('setting-allow-db-trace', s.enduser_allow_db_trace);
            this.renderTuning(res.tuning || []);
        });
    },

    renderTuning: function(rows) {
        const box = document.getElementById('uniselv-advanced-tuning');
        if (!box) return;
        if (!Array.isArray(rows) || !rows.length) {
            box.textContent = 'Tuning metadata is not available from the agent.';
            return;
        }
        const esc = (v) => String(v === null || typeof v === 'undefined' ? '' : v)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const groups = {};
        rows.forEach((r) => { (groups[r.group] = groups[r.group] || []).push(r); });
        let html = '';
        Object.keys(groups).forEach((g) => {
            const allExpert = groups[g].every((r) => r.level === 'expert');
            html += '<div' + (allExpert ? ' data-ux-advanced="1"' : '') + '><h6 style="margin:16px 0 8px 0;font-weight:700;">' + esc(g) + '</h6>';
            html += '<table class="uniselv-table"><thead><tr><th>Setting</th><th style="width:180px">Value</th><th>Default</th><th>Range</th></tr></thead><tbody>';
            groups[g].forEach((r) => {
                let input;
                if (Array.isArray(r.choices) && r.choices.length) {
                    input = '<select class="uniselv-input" data-tune-key="' + esc(r.key) + '" data-tune-type="str">' +
                        r.choices.map((c) => '<option value="' + esc(c) + '"' + (c === r.value ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>';
                } else if (r.type === 'str') {
                    input = '<input class="uniselv-input" type="text" data-tune-key="' + esc(r.key) +
                        '" data-tune-type="str" value="' + esc(r.value) + '">';
                } else {
                    const step = r.type === 'float' ? 'any' : '1';
                    input = '<input class="uniselv-input" type="number" step="' + step + '" data-tune-key="' + esc(r.key) +
                        '" data-tune-type="' + esc(r.type) + '" value="' + esc(r.value) + '"' +
                        (r.min !== null ? ' min="' + esc(r.min) + '"' : '') + (r.max !== null ? ' max="' + esc(r.max) + '"' : '') + '>';
                }
                const badges = (r.live ? ' <span class="uniselv-badge">LIVE</span>' : '') + (r.restart ? ' <span class="uniselv-badge">AGENT RESTART</span>' : '');
                const expert = r.level === 'expert';
                html += '<tr' + (expert ? ' data-ux-advanced="1"' : '') + '><td><strong>' + esc(r.label || r.key) + '</strong>' + badges +
                    '<br><small style="color:var(--uniselv-text-muted)">' + esc(r.description) + '</small>' +
                    '<br><code style="font-size:0.7rem;opacity:0.6">' + esc(r.key) + '</code></td>' +
                    '<td>' + input + '</td><td>' + esc(r.default) + '</td><td>' +
                    (r.min !== null && r.max !== null ? esc(r.min) + ' - ' + esc(r.max) : (Array.isArray(r.choices) ? esc(r.choices.join(' / ')) : '')) + '</td></tr>';
            });
            html += '</tbody></table></div>';
        });
        box.innerHTML = html;
    },

    collectTuning: function() {
        const out = {};
        document.querySelectorAll('[data-tune-key]').forEach((el) => {
            const key = el.getAttribute('data-tune-key');
            const type = el.getAttribute('data-tune-type');
            if (type === 'str') { out[key] = el.value; return; }
            const v = type === 'float' ? parseFloat(el.value) : parseInt(el.value, 10);
            if (Number.isFinite(v)) out[key] = v;
        });
        return out;
    },

    saveFeatureSettings: function() {
        const getCheck = (id) => {
            const el = document.getElementById(id);
            return el ? (el.checked ? 1 : 0) : 1;
        };
        const getVal = (id, def) => {
            const el = document.getElementById(id);
            const v = el ? parseInt(el.value, 10) : NaN;
            return Number.isFinite(v) ? v : def;
        };
        const getFloatVal = (id, def) => {
            const el = document.getElementById(id);
            const v = el ? parseFloat(el.value) : NaN;
            return Number.isFinite(v) ? v : def;
        };

        const payload = {
            telemetry_enabled: getCheck('setting-telemetry-enabled'),
            telemetry_interval: getVal('setting-telemetry-interval', 5),
            auto_prune_hourly: getCheck('setting-auto-prune'),
            snapshot_on_throttle: getCheck('setting-snap-throttle'),
            snapshot_on_oom: getCheck('setting-snap-oom'),
            snapshot_on_task_limit: getCheck('setting-snap-task'),
            snapshot_cooldown_sec: getVal('setting-snap-cooldown', 60),
            alert_threshold_cpu: getVal('setting-thresh-cpu', 75),
            alert_threshold_mem: getVal('setting-thresh-mem', 80),
            alert_threshold_tasks: getVal('setting-thresh-tasks', 80),
            queue_load_note_enabled: getCheck('setting-queue-load-note-enabled'),
            queue_load_min_load1: getFloatVal('setting-queue-load-min-load1', 4.0),
            queue_load_max_cpu_percent: getVal('setting-queue-load-max-cpu', 80),
            enduser_allow_kill: getCheck('setting-allow-kill'),
            enduser_allow_export: getCheck('setting-allow-export'),
            enduser_allow_db_trace: getCheck('setting-allow-db-trace')
        };
        Object.assign(payload, this.collectTuning());

        const btn = document.getElementById('btn-save-features');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="uniselv-live-dot" style="background: var(--uniselv-bg-card); margin-right:6px;"></span> Saving...';
        }

        this.callApi('save_feature_settings', payload, (err, res) => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg> Save Feature Settings';
            }
            if (err || res.error) {
                UniselvNotify.error(`Failed to save settings: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || 'System settings and feature policies saved successfully.');
                this.loadFeatureSettings();
            }
        });
    },

    enableGoldenShield: function() {
        UniselvModal.confirm({
            title: 'Enable Golden Shield Governor?',
            message: 'This will dynamically calculate CPU headroom and memory safety caps based on detected hardware, create golden.slice kernel limits, and update persistent systemd drop-ins.',
            icon: 'success',
            confirmText: 'Enable Governor',
            isDanger: false,
            onConfirm: () => {
                this.callApi('golden_enable', {}, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Failed to enable Golden Shield: ${err || res.error}`);
                    } else {
                        UniselvNotify.success(res.message || 'Golden Shield enabled and verified successfully.');
                        setTimeout(() => location.reload(), 1200);
                    }
                });
            }
        });
    },

    loadStorageSettings: function() {
        this.callApi('get_storage_settings', {}, (err, res) => {
            if (err || res.error) {
                console.error("Failed to load storage settings:", err || res.error);
                return;
            }
            const s = res.settings || {};
            const st = res.storage || {};

            if (document.getElementById('retention-samples')) document.getElementById('retention-samples').value = s.samples_days || 30;
            if (document.getElementById('retention-snapshots')) document.getElementById('retention-snapshots').value = s.snapshots_days || 14;
            if (document.getElementById('retention-events')) document.getElementById('retention-events').value = s.events_days || 30;
            if (document.getElementById('retention-audit')) document.getElementById('retention-audit').value = s.audit_days || 90;
            if (document.getElementById('retention-max-storage')) document.getElementById('retention-max-storage').value = s.max_storage_mib || 100;

            if (document.getElementById('storage-total-display')) document.getElementById('storage-total-display').innerText = st.total_formatted ?? 'Unavailable';
            if (document.getElementById('storage-limit-display')) document.getElementById('storage-limit-display').innerText = (s.max_storage_mib || 100) + ' MiB';
            const storagePct = Number(st.used_percent);
            const storageKnown = st.used_percent != null && Number.isFinite(storagePct) && storagePct >= 0;
            const storageWarning = storageKnown && storagePct >= 100;
            const storageFill = document.getElementById('storage-bar-fill');
            if (storageFill) {
                storageFill.style.width = (storageKnown ? Math.min(100, storagePct) : 0) + '%';
                storageFill.style.background = storageWarning ? '#f59e0b' : '';
            }
            const storageBadge = document.getElementById('storage-used-pct');
            if (storageBadge) {
                storageBadge.textContent = storageKnown ? storagePct + '%' : 'Unavailable';
                storageBadge.className = 'uniselv-badge ' + (storageWarning ? 'badge-warning' : 'badge-normal');
            }
            if (document.getElementById('storage-samples-count')) document.getElementById('storage-samples-count').innerText = st.samples_count || 0;
            if (document.getElementById('storage-snapshots-count')) document.getElementById('storage-snapshots-count').innerText = st.snapshots_count || 0;
            if (document.getElementById('storage-events-count')) document.getElementById('storage-events-count').innerText = st.events_count || 0;
            if (document.getElementById('storage-audit-count')) document.getElementById('storage-audit-count').innerText = st.audit_count || 0;
        });
    },

    saveStorageSettings: function() {
        const sDays = document.getElementById('retention-samples').value;
        const snDays = document.getElementById('retention-snapshots').value;
        const eDays = document.getElementById('retention-events').value;
        const aDays = document.getElementById('retention-audit').value;
        const maxMib = document.getElementById('retention-max-storage').value;

        const btn = document.getElementById('btn-save-retention');
        if (btn) btn.disabled = true;

        this.callApi('save_storage_settings', {
            samples_days: sDays,
            snapshots_days: snDays,
            events_days: eDays,
            audit_days: aDays,
            max_storage_mib: maxMib
        }, (err, res) => {
            if (btn) btn.disabled = false;
            if (err || res.error) {
                UniselvNotify.error(`Error saving retention settings: ${err || res.error}`);
            } else {
                UniselvNotify.success(res.message || 'Retention settings saved successfully.');
                this.loadStorageSettings();
            }
        });
    },

    pruneDatabaseNow: function() {
        UniselvModal.confirm({
            title: 'Optimize Telemetry Database?',
            message: 'This will purge data older than your retention thresholds, truncate Write-Ahead Logs, and reclaim disk space using SQLite VACUUM.',
            icon: 'warning',
            confirmText: 'Prune & Optimize',
            isDanger: false,
            onConfirm: () => {
                const btn = document.getElementById('btn-prune-db');
                if (btn) {
                    btn.disabled = true;
                    btn.innerText = 'Optimizing & Reclaiming...';
                }

                this.callApi('prune_database', { vacuum: 1 }, (err, res) => {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerText = 'Prune & Optimize Database Now';
                    }
                    if (err || res.error) {
                        UniselvNotify.error(`Optimization failed: ${err || res.error}`);
                    } else {
                        const det = res.prune_details || res.prune_results || {};
                        const delSamples = (typeof det.deleted_samples !== 'undefined') ? det.deleted_samples : (res.deleted_samples || 0);
                        const delSnaps = (typeof det.deleted_snapshots !== 'undefined') ? det.deleted_snapshots : (res.deleted_snapshots || 0);
                        const freed = det.freed_formatted || res.freed_formatted || '0 B';
                        const footprint = det.current_size_formatted || res.current_size_formatted || 'Bounded';
                        if (det.over_budget) {
                            UniselvNotify.warning('Database remains above the target size. The newest hour of telemetry is protected.');
                        }
                        UniselvNotify.success(
                            `Deleted ${delSamples} samples, ${delSnaps} snapshots. Reclaimed ${freed} space. Footprint: ${footprint}.`,
                            'Database Optimized'
                        );
                        this.loadStorageSettings();
                    }
                });
            }
        });
    },

    openPurgeSnapshotsModal: function() {
        UniselvModal.confirm({
            title: 'Purge Diagnostic Snapshots?',
            message: 'Purge forensic incident snapshots older than 7 days to reclaim disk space? (Live limits and metrics are preserved).',
            icon: 'warning',
            confirmText: 'Purge Snapshots Now',
            isDanger: true,
            onConfirm: () => {
                this.callApi('purge_snapshots', { older_than_days: 7 }, (err, res) => {
                    if (err || res.error) {
                        UniselvNotify.error(`Snapshot purge failed: ${err || res.error}`);
                    } else {
                        UniselvNotify.success(res.message || `Deleted ${res.deleted_snapshots || 0} snapshots.`);
                        this.loadStorageSettings();
                    }
                });
            }
        });
    },

    loadRuntimeGovernance: function() {
        const host = document.getElementById('uniselv-runtime-governance');
        if (!this.isAdmin || !host) return;
        const bind = (id, fn) => {const b=document.getElementById(id);if(b)b.onclick=fn;};
        bind('governance-refresh',()=>this.loadRuntimeGovernance());
        bind('governance-scan',()=>this.runGovernance('scan'));
        bind('governance-recover',()=>this.confirmGovernance('recover'));
        bind('governance-export',()=>this.runGovernance('export'));
        this.callApi('runtime_governance',{},(err,response)=>{
            const data=response?.data || response;
            if(err || !data?.success){host.textContent='Evidence unavailable. Check agent health and retry.';return;}
            const job=document.getElementById('governance-job');
            if(job && !this.governancePolling)job.textContent=data.job ? `Last operation: ${data.job.operation} — ${data.job.state}${data.job.error ? ': '+data.job.error : ''}` : '';
            const value=data.snapshot;host.replaceChildren();
            if(!value){host.textContent='No scan has completed yet. Choose Check PHP Now.';return;}
            const note=(text)=>{const p=document.createElement('p');p.textContent=text;host.append(p);};
            note(`Observed: ${new Date(value.at*1000).toLocaleString()}${data.stale ? ' — STALE' : ''}. Global setting differences: ${(value.drift || []).length}. ${value.readiness?.scope || ''}`);
            const table=(title,labels,rows)=>{
                const details=document.createElement('details');details.className='uniselv-governance-detail';
                const summary=document.createElement('summary');summary.textContent=title;details.append(summary);
                const wrap=document.createElement('div');wrap.className='uniselv-table-wrap';
                const element=document.createElement('table');element.className='uniselv-table';
                const head=element.createTHead().insertRow();labels.forEach(label=>{const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);});
                const body=element.createTBody();rows.forEach(cells=>{const row=body.insertRow();cells.forEach(value=>{const cell=row.insertCell();if(value instanceof Node)cell.append(value);else cell.textContent=String(value ?? 'Unavailable');});});
                if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=labels.length;cell.textContent='No entries in this observation.';}
                wrap.append(element);details.append(wrap);host.append(details);return details;
            };
            table('PHP Lifecycle Automation',['Version','State','Last action','Explanation','Maintenance'],Object.entries(value.versions || {}).map(([version,state])=>{
                const b=document.createElement('button');b.className='uniselv-btn btn-outline';b.textContent=state.state==='retired'?'Enable Runtime':'Retire Runtime';b.disabled=!state.managed && state.state!=='retired';b.onclick=()=>state.state==='retired'?this.runGovernance('activate',version):this.confirmGovernance('retire',version);
                return [version,state.state,state.action,state.reason,b];
            })).open=true;
            table('Global Settings Drift — Expected vs Actual',['PHP','Section','Directive','Expected','Actual'],(value.drift || []).map(r=>[r.version,r.section,r.key,r.expected,r.actual]));
            table('Server Configuration Drift — All Reviewed Sections',['Section','Directive','Expected','Actual'],(value.configurationComparison?.mismatches || []).map(r=>[r.section,r.key,r.expected,r.actual]));
            note(value.configurationComparison?.error || `Server comparison: ${value.configurationComparison?.checks ?? 0} configured-value checks; observed ${value.configurationComparison?.at ? new Date(value.configurationComparison.at*1000).toLocaleString() : 'unavailable'}. Workload tests are separate.`);
            table('Configuration Audit Coverage — All Generator Sections',['Section','Checks','Evidence'],(value.configurationComparison?.sectionCoverage || []).map(r=>[r.section,r.checks,r.status]));
            table('Account Inheritance Exceptions',['File','Directive','Override'],(value.inheritance?.rows || []).map(r=>[r.path,r.key,r.value]));
            note(`Override coverage: ${value.inheritance?.scope || 'Unavailable'} Complete within scope: ${value.inheritance?.completeWithinScope ? 'Yes':'No'}. ${value.inheritance?.boundedStopReason || ''}`);
            table('Capacity Events — Last Hour, Bounded Journal Sample',['Reason','Observed events'],Object.entries(value.diagnostics?.counts || {}));
            note(value.diagnostics?.scope || 'Journal diagnostics unavailable.');
            table('Recent Capacity Event Timeline',['Time','Unit','Reason'],(value.diagnostics?.recent || []).map(r=>[r.at ? new Date(r.at*1000).toLocaleString():'Before timestamp instrumentation',r.unit,r.reason]));
            table('Lifecycle Recovery History',['PHP','Operation','Status','Started'],(value.lifecycle?.history || []).map(r=>[r.version,r.operation,r.status,r.startedAt ? new Date(r.startedAt*1000).toLocaleString():'Unavailable']));
            note(value.lifecycle?.pending ? `PENDING: ${value.lifecycle.pending.operation} ${value.lifecycle.pending.version}. ${value.lifecycle.guidance}` : 'No pending lifecycle journal.');
            (value.errors || []).forEach(note);
        },{timeoutMs:15000});
    },

    confirmGovernance: function(operation,version='') {
        UniselvModal.confirm({title:operation==='retire'?'Retire PHP Runtime':'Recover Pending Operation',
            message:operation==='retire'?`Retire ${version} before vendor uninstall. Move all sites first. Native launcher restoration requires valid installation files.`:'Restore the recorded pre-operation state. Conflicting files stop recovery for administrator review.',
            onConfirm:()=>this.runGovernance(operation,version)});
    },

    runGovernance: function(operation,version='') {
        if(this.governancePolling){UniselvNotify.error('Wait for the current operation to finish.');return;}
        this.callApi('run_governance',{operation,version},(err,response)=>{
            const result=response?.data || response;
            if(err || !result?.success || !result.jobId){UniselvNotify.error(result?.error || 'Could not queue operation.');return;}
            this.governancePolling=true;let remaining=100;
            const poll=()=>this.callApi('runtime_governance',{},(error,reply)=>{
                const data=reply?.data || reply;const job=data?.job;const status=document.getElementById('governance-job');
                if(status)status.textContent=`${operation}: ${job?.id===result.jobId ? job.state:'waiting for status'}...`;
                if(!error && job?.id===result.jobId && job.state!=='running'){
                    this.governancePolling=false;
                    if(job.state!=='completed')UniselvNotify.error(job.error || 'Operation failed.');
                    else if(operation==='export')this.downloadGovernanceExport();
                    this.loadRuntimeGovernance();this.loadPhpLifecycle();return;
                }
                if(--remaining>0){setTimeout(poll,3000);return;}
                this.governancePolling=false;if(status)status.textContent='Still running or unavailable. Refresh Evidence later; the server operation continues.';
            },{timeoutMs:10000});poll();
        });
    },

    downloadGovernanceExport: function() {
        this.callApi('export_governance',{},(err,response)=>{
            const data=response?.data || response;
            if(err || !data?.export){UniselvNotify.error('Comparison export unavailable.');return;}
            const url=URL.createObjectURL(new Blob([JSON.stringify(data.export,null,2)],{type:'application/json'}));
            const link=document.createElement('a');link.href=url;link.download='runtime-configuration-comparison.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
        });
    },

    loadPhpLifecycle: function() {
        const host = document.getElementById('uniselv-php-lifecycle');
        if (!this.isAdmin || !host) return;
        host.textContent = 'Loading PHP runtime status...';
        this.callApi('php_lifecycle', {}, (err, res) => {
            const versions = res?.versions || res?.data?.versions;
            if (err || !versions) { host.textContent = 'PHP runtime status unavailable. Check agent health and retry.'; return; }
            const table = document.createElement('table'); table.className = 'uniselv-table';
            const head = table.createTHead().insertRow();
            ['PHP version','Installed','Registered','Coordinator','Health master','Pools'].forEach(label => {
                const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th);
            });
            const body = table.createTBody();
            Object.entries(versions).forEach(([version, state]) => {
                const row = body.insertRow();
                [version,state.installed?'Yes':'Missing',state.managed?'Yes':'No',state.coordinator_active?'Active':'Stopped',state.health_master_active?'Active':'Stopped',String(state.pool_count)].forEach(value => { row.insertCell().textContent = value; });
            });
            host.replaceChildren(table);
            if (!Object.keys(versions).length) host.textContent = 'No PHP runtime registrations found.';
        }, {timeoutMs:20000});
    },

};

if (typeof window !== 'undefined') {
    window.UniselvResMan = UniselvResMan;
}

