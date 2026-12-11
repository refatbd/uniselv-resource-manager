/*
 * UNISELV UX layer. Runs after app.js and never changes
 * what a button does. It adds:
 *   - Simple / Full view (Simple hides expert-only tabs, cards and tuning rows)
 *   - collapsible numbered sections in the OpenSwoole and Apps & Tools tabs
 *   - a filter box above long tables
 *   - a plain-language hint under known settings fields
 *   - card-style tables on phones (td data-label from the header)
 *   - Bangla text when the panel language is Bangla (English stays the default)
 */
(function () {
    'use strict';

    const LS_MODE = 'uniselv_ux_mode';
    const LS_OPEN = 'uniselv_ux_open_sections';
    const ADVANCED_TABS = ['audit', 'openswoole', 'platform'];
    const COLLAPSE_TABS = ['tab-openswoole', 'tab-platform'];
    const ENDUSER = window.UNISELV_PAGE === 'enduser';
    const BN = window.UNISELV_LOCALE === 'bn';
    const DICT = BN ? (window.UNISELV_BN || {}) : {};
    const PATTERNS = BN ? (window.UNISELV_BN_PATTERNS || []).map(([re, out]) => [new RegExp(re), out]) : [];
    const HINTS = window.UNISELV_HINTS || {};

    const store = {
        get(key, fallback) {
            try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
        },
        set(key, value) {
            try { localStorage.setItem(key, value); } catch (e) { /* private mode */ }
        },
    };

    const t = (text) => (BN && DICT[text]) || text;

    function container() { return document.getElementById('uniselv-main-container'); }

    /* ---------------- Simple / Full view ---------------- */

    function currentMode() { return store.get(LS_MODE, 'simple') === 'full' ? 'full' : 'simple'; }

    function markAdvancedTabs() {
        ADVANCED_TABS.forEach((tab) => {
            document.querySelectorAll(`.uniselv-tab-btn[data-tab="${tab}"]`).forEach((b) => b.setAttribute('data-ux-advanced', '1'));
            ['uniselv-more-sections', 'uniselv-mobile-section'].forEach((id) => {
                const sel = document.getElementById(id);
                if (!sel) return;
                [...sel.options].forEach((o) => { if (o.value === tab) o.setAttribute('data-ux-advanced', '1'); });
            });
        });
        // The OpenSwoole link card in System Health only points to an expert tab.
        document.querySelectorAll('#tab-health .uniselv-card').forEach((card) => {
            if (card.querySelector('[onclick*="openswoole"]') && !card.querySelector('table')) card.setAttribute('data-ux-advanced', '1');
        });
    }

    function activeTab() {
        const btn = document.querySelector('.uniselv-tab-btn.active');
        return btn ? btn.dataset.tab : '';
    }

    function applyMode(mode) {
        const root = container();
        if (!root) return;
        root.setAttribute('data-ux-mode', mode);
        document.querySelectorAll('option[data-ux-advanced]').forEach((o) => { o.hidden = mode === 'simple'; o.disabled = mode === 'simple'; });
        const btn = document.getElementById('uniselv-ux-mode');
        if (btn) {
            btn.textContent = mode === 'simple' ? t('Simple view') : t('Full view');
            btn.setAttribute('aria-pressed', String(mode === 'full'));
            btn.title = mode === 'simple'
                ? t('Simple view hides expert sections. Switch to Full view to see everything.')
                : t('Full view');
        }
        if (mode === 'simple' && ADVANCED_TABS.includes(activeTab()) && window.UniselvResMan) {
            window.UniselvResMan.switchTab('overview');
        }
    }

    function buildModeToggle() {
        const tools = document.querySelector('.uniselv-header-tools');
        if (!tools || document.getElementById('uniselv-ux-mode')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'uniselv-ux-mode';
        btn.className = 'uniselv-ux-mode-btn';
        btn.addEventListener('click', () => {
            const next = currentMode() === 'simple' ? 'full' : 'simple';
            store.set(LS_MODE, next);
            applyMode(next);
        });
        tools.prepend(btn);
    }

    // A hidden tab opened by link (#openswoole) switches to Full view instead of showing nothing.
    function guardHiddenTab() {
        const tab = (location.hash || '').replace('#', '');
        if (ADVANCED_TABS.includes(tab) && currentMode() === 'simple') {
            store.set(LS_MODE, 'full');
            applyMode('full');
        }
    }

    /* ---------------- collapsible sections ---------------- */

    function openSet() {
        try { return new Set(JSON.parse(store.get(LS_OPEN, '[]'))); } catch (e) { return new Set(); }
    }

    function saveOpen(set) { store.set(LS_OPEN, JSON.stringify([...set].slice(-60))); }

    function sectionKey(h6) {
        return (h6.dataset.uxKey || (h6.dataset.uxKey = h6.textContent.replace(/\(.*$/, '').trim()));
    }

    function enhanceSections(tabEl) {
        const opened = openSet();
        tabEl.querySelectorAll('h6').forEach((h6) => {
            if (!/^\s*\d+[A-Z]?\.\s/.test(h6.dataset.uxKey || h6.textContent)) return;
            // Section boxes are either box > flex header row > h6, or box > h6.
            let header = h6.parentElement;
            let box;
            if (header && header !== tabEl && getComputedStyle(header).display === 'flex'
                && header.parentElement && header.parentElement !== tabEl && header.parentElement.firstElementChild === header) {
                box = header.parentElement;
            } else {
                header = h6;
                box = h6.parentElement;
            }
            if (!box || box === tabEl || box.id === 'uniselv-platform-admin-body') return;
            if (!box || h6.querySelector('.uniselv-ux-chevron')) return;
            box.dataset.uxSection = '1';
            box.classList.add('uniselv-ux-section');
            header.classList.add('uniselv-ux-section-head');
            header.setAttribute('role', 'button');
            header.tabIndex = 0;
            const key = sectionKey(h6);
            const chevron = document.createElement('span');
            chevron.className = 'uniselv-ux-chevron';
            chevron.setAttribute('aria-hidden', 'true');
            h6.prepend(chevron);
            const setOpen = (open) => {
                box.classList.toggle('uniselv-ux-collapsed', !open);
                header.setAttribute('aria-expanded', String(open));
            };
            setOpen(opened.has(key));
            const toggle = (event) => {
                if (event.target.closest('button, a, input, select, textarea, label, summary')) return;
                const open = box.classList.contains('uniselv-ux-collapsed');
                setOpen(open);
                const set = openSet();
                open ? set.add(key) : set.delete(key);
                saveOpen(set);
            };
            header.addEventListener('click', toggle);
            header.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(event); }
            });
        });
        addExpandAll(tabEl);
    }

    function addExpandAll(tabEl) {
        const sections = tabEl.querySelectorAll('.uniselv-ux-section');
        if (sections.length < 2 || tabEl.querySelector('.uniselv-ux-expand-bar')) return;
        const bar = document.createElement('div');
        bar.className = 'uniselv-ux-expand-bar';
        const mk = (label, open) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'uniselv-ux-link-btn';
            b.textContent = t(label);
            b.addEventListener('click', () => {
                const set = openSet();
                tabEl.querySelectorAll('.uniselv-ux-section').forEach((box) => {
                    box.classList.toggle('uniselv-ux-collapsed', !open);
                    const head = box.querySelector('.uniselv-ux-section-head');
                    if (head) head.setAttribute('aria-expanded', String(open));
                    const h6 = box.querySelector('h6');
                    if (h6) { const k = sectionKey(h6); open ? set.add(k) : set.delete(k); }
                });
                saveOpen(set);
            });
            return b;
        };
        bar.append(mk('Expand all', true), mk('Collapse all', false));
        const first = sections[0];
        first.parentElement.insertBefore(bar, first);
    }

    /* ---------------- table filter ---------------- */

    const FILTER_TABS = ['tab-platform', 'tab-openswoole', 'tab-settings', 'tab-health'];

    function enhanceTables(scope) {
        const own = scope.closest ? scope.closest('table') : null;
        const list = own ? [own] : scope.querySelectorAll('table');
        list.forEach((table) => {
            const body = table.tBodies[0];
            if (!body) return;
            labelCells(table);
            const tab = table.closest('.uniselv-tab-content');
            if (!tab || !FILTER_TABS.includes(tab.id)) return;
            if (table.dataset.uxFilter || body.rows.length <= 10) return;
            // Tables that already have their own search box are left alone.
            const wrap = table.closest('.uniselv-table-responsive, .uniselv-table-wrap') || table;
            const prev = wrap.previousElementSibling;
            if (prev && prev.querySelector && prev.querySelector('input[type="search"], input[placeholder*="earch"], input[placeholder*="ilter"]')) return;
            table.dataset.uxFilter = '1';
            const input = document.createElement('input');
            input.type = 'search';
            input.className = 'uniselv-input uniselv-ux-filter';
            input.placeholder = t('Filter rows...');
            input.setAttribute('aria-label', t('Filter rows...'));
            input.addEventListener('input', () => {
                const q = input.value.trim().toLowerCase();
                [...table.tBodies[0].rows].forEach((row) => {
                    row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
                });
            });
            wrap.parentElement.insertBefore(input, wrap);
        });
    }

    // Phones show each row as a card; every cell needs its column name.
    function labelCells(table) {
        const head = table.tHead && table.tHead.rows[0];
        if (!head) return;
        const names = [...head.cells].map((c) => c.textContent.trim());
        if (!names.some(Boolean)) return;
        table.classList.add('uniselv-ux-cards');
        [...table.tBodies].forEach((tb) => [...tb.rows].forEach((row) => {
            let col = 0;
            [...row.cells].forEach((cell) => {
                if (!cell.hasAttribute('data-label') && names[col]) cell.setAttribute('data-label', names[col]);
                col += cell.colSpan || 1;
            });
        }));
    }

    /* ---------------- field hints ---------------- */

    function enhanceHints(scope) {
        scope.querySelectorAll('label').forEach((label) => {
            if (label.dataset.uxHint) return;
            const own = [...label.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
            const text = (own || label.textContent).replace(/\s+/g, ' ').trim();
            const english = Object.keys(HINTS).find((k) => text === k || text === t(k) || text.startsWith(k));
            if (!english) return;
            label.dataset.uxHint = '1';
            const hint = document.createElement('small');
            hint.className = 'uniselv-ux-hint';
            hint.textContent = t(HINTS[english]);
            label.title = hint.textContent;
            let anchor = label;
            const forId = label.getAttribute('for');
            const next = label.nextElementSibling;
            if (forId && document.getElementById(forId)) anchor = document.getElementById(forId);
            else if (next && (/^(INPUT|SELECT|TEXTAREA)$/.test(next.tagName) || next.classList.contains('usx'))) anchor = next;
            // A modern dropdown wraps its <select>; the hint goes after the whole control.
            if (anchor !== label && anchor.parentElement && anchor.parentElement.classList.contains('usx')) anchor = anchor.parentElement;
            if (anchor === label) {
                // A checkbox label sits in a grid or flex row: keep label and hint together in one cell.
                const cell = document.createElement('div');
                cell.className = 'uniselv-ux-hint-cell';
                label.replaceWith(cell);
                cell.append(label, hint);
            } else {
                anchor.insertAdjacentElement('afterend', hint);
            }
        });
    }

    /* ---------------- Bangla ---------------- */

    const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'NOSCRIPT']);

    function translateString(raw) {
        const text = raw.trim();
        if (!text) return null;
        let out = DICT[text];
        if (!out) {
            for (const [re, rep] of PATTERNS) {
                if (re.test(text)) { out = text.replace(re, rep); break; }
            }
        }
        return out && out !== text ? raw.replace(text, out) : null;
    }

    function translateTree(root) {
        if (!BN || !root) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const p = node.parentElement;
                if (!p || SKIP.has(p.tagName) || p.closest('code, pre, .uniselv-no-translate')) return NodeFilter.FILTER_REJECT;
                return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
            },
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach((node) => {
            const out = translateString(node.nodeValue);
            if (out !== null) node.nodeValue = out;
        });
        const els = root.querySelectorAll ? root.querySelectorAll('[placeholder], [title], [aria-label]') : [];
        els.forEach((el) => ['placeholder', 'title', 'aria-label'].forEach((attr) => {
            const v = el.getAttribute(attr);
            if (!v) return;
            const out = translateString(v);
            if (out !== null) el.setAttribute(attr, out);
        }));
    }

    /* ---------------- wiring ---------------- */

    let pending = new Set();
    let scheduled = false;

    function process(scope) {
        if (!scope || !scope.isConnected) return;
        const tab = scope.closest ? (scope.closest('.uniselv-tab-content') || scope) : scope;
        if (COLLAPSE_TABS.includes(tab.id)) enhanceSections(tab);
        enhanceTables(scope);
        enhanceHints(scope);
        translateTree(scope);
    }

    function schedule(node) {
        pending.add(node);
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            const nodes = [...pending];
            pending = new Set();
            scheduled = false;
            observer.disconnect();
            nodes.forEach((n) => process(n.nodeType === 3 ? n.parentElement : n));
            observe();
        });
    }

    const observer = new MutationObserver((mutations) => {
        mutations.forEach((m) => {
            if (m.type === 'characterData') { if (BN) schedule(m.target); return; }
            m.addedNodes.forEach((n) => { if (n.nodeType === 1 || (BN && n.nodeType === 3)) schedule(n); });
        });
    });

    function observe() {
        const root = container();
        if (root) observer.observe(root, { childList: true, subtree: true, characterData: BN });
    }

    function start() {
        const root = container();
        if (!root || root.dataset.uxReady) return;
        root.dataset.uxReady = '1';
        if (ENDUSER) {
            // Customer page: no Simple/Full view; hints, phone cards and Bangla only.
            if (BN) document.title = t(document.title);
            process(root);
            observe();
            setTimeout(() => translateTree(root), 300);
            window.UniselvUX = { translateTree, refresh: () => process(container()) };
            return;
        }
        buildModeToggle();
        markAdvancedTabs();
        guardHiddenTab();
        applyMode(currentMode());
        if (BN) document.title = t(document.title);
        process(root);
        COLLAPSE_TABS.forEach((id) => { const el = document.getElementById(id); if (el) enhanceSections(el); });
        observe();
        // The mobile and "More sections" selects are built by app.js init; mark them once they exist.
        setTimeout(() => { markAdvancedTabs(); applyMode(currentMode()); translateTree(root); }, 300);
    }

    window.UniselvUX = { applyMode, translateTree, refresh: () => process(container()) };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
    } else {
        setTimeout(start, 0);
    }
})();
