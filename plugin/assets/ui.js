/*
 * UNISELV premium UI layer, loaded on the admin and the customer page after app.js.
 * It never changes what a control does. It adds:
 *   - a modern animated dropdown in place of every native <select> (the real <select>
 *     stays in the page, keeps its value, and still fires its change event)
 *   - a soft ripple on buttons
 * Native selects inside Webuzo's own page (outside the plugin) are left alone.
 */
(function () {
    'use strict';

    if (window.UniselvUI) return;

    const ROOTS = '#uniselv-main-container, .uniselv-modal-backdrop, .uniselv-modal-overlay, .uniselv-modal';
    const SEARCH_MIN = 9;
    const THEME_VARS = [
        '--uniselv-primary', '--uniselv-primary-hover', '--uniselv-primary-soft', '--uniselv-bg-card',
        '--uniselv-bg-subtle', '--uniselv-bg-inset', '--uniselv-border', '--uniselv-border-strong',
        '--uniselv-text-main', '--uniselv-text-muted', '--uniselv-text-subtle',
    ];
    const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const indexDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
    const states = new Set();
    let uid = 0;
    let current = null; // the open dropdown

    const svg = (path, cls) => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const CHEVRON = svg('<path d="M6 9l6 6 6-6"/>', 'usx-chev');
    const CHECK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'usx-check');
    const SEARCH = svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 'usx-search-icon');

    function labelFor(sel) {
        if (sel.getAttribute('aria-label')) return sel.getAttribute('aria-label');
        if (sel.id) {
            const l = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
            if (l) return l.textContent.replace(/\s+/g, ' ').trim();
        }
        const parentLabel = sel.closest('label');
        if (parentLabel) {
            const own = [...parentLabel.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
            if (own) return own;
        }
        return '';
    }

    function visibleOptions(sel) {
        return [...sel.options].filter((o) => !o.hidden && o.style.display !== 'none');
    }

    /* ---------------- enhance ---------------- */

    function enhance(sel) {
        if (sel.dataset.usx || sel.multiple || sel.size > 1 || sel.closest('.usx-skip, [data-usx-skip]')) return;
        if (!sel.closest(ROOTS)) return;
        sel.dataset.usx = '1';

        const cs = getComputedStyle(sel);
        const wrap = document.createElement('span');
        wrap.className = 'usx';
        if (sel.classList.contains('uniselv-cpanel-select') || sel.classList.contains('uniselv-page-size-select')
            || parseFloat(cs.fontSize) < 13.5) wrap.classList.add('usx-sm');
        if (sel.id === 'uniselv-more-sections' || sel.classList.contains('uniselv-section-overflow')) wrap.classList.add('usx-more');
        if (sel.id === 'uniselv-locale-selector') wrap.classList.add('usx-sm', 'usx-compact');

        // Keep the layout the select had: its width rules move to the wrapper.
        ['width', 'minWidth', 'maxWidth', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
            'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft'].forEach((p) => {
            if (sel.style[p]) wrap.style[p] = sel.style[p];
        });
        const classWide = sel.classList.contains('uniselv-form-input') || sel.classList.contains('uniselv-form-select')
            || sel.classList.contains('form-select') || sel.classList.contains('uniselv-select');
        if (!wrap.style.width && classWide && !sel.style.width) wrap.style.width = '100%';
        if (!wrap.style.maxWidth && cs.maxWidth && cs.maxWidth !== 'none' && !sel.style.maxWidth) wrap.style.maxWidth = cs.maxWidth;
        if (!wrap.style.minWidth && !sel.style.minWidth && parseFloat(cs.minWidth) > 0) wrap.style.minWidth = cs.minWidth;
        if (sel.style.fontSize) wrap.style.fontSize = sel.style.fontSize;

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'usx-trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.innerHTML = `<span class="usx-value"></span>${CHEVRON}`;
        if (sel.title) trigger.title = sel.title;

        sel.parentNode.insertBefore(wrap, sel);
        wrap.append(sel, trigger);
        sel.tabIndex = -1;
        sel.setAttribute('aria-hidden', 'true');

        const st = { sel, wrap, trigger, index: -2, disabled: null, hidden: null, text: null };
        states.add(st);
        sel._usx = st;

        // Code that sets .value or .selectedIndex directly fires no event; keep the label in step.
        Object.defineProperty(sel, 'value', {
            configurable: true,
            get() { return valueDesc.get.call(this); },
            set(v) { valueDesc.set.call(this, v); render(st); },
        });
        Object.defineProperty(sel, 'selectedIndex', {
            configurable: true,
            get() { return indexDesc.get.call(this); },
            set(v) { indexDesc.set.call(this, v); render(st); },
        });

        new MutationObserver(() => { render(st, true); if (current === st) rebuildList(st); })
            .observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'label', 'selected', 'style'] });
        sel.addEventListener('change', () => render(st));
        sel.addEventListener('focus', () => trigger.focus());

        trigger.addEventListener('click', () => (current === st ? close(true) : open(st)));
        trigger.addEventListener('keydown', (e) => onTriggerKey(e, st));
        render(st, true);
    }

    function render(st, force) {
        const { sel, wrap, trigger } = st;
        const hidden = getComputedStyle(sel).display === 'none';
        if (hidden !== st.hidden) { wrap.style.display = hidden ? 'none' : ''; st.hidden = hidden; }
        if (sel.disabled !== st.disabled) { trigger.disabled = sel.disabled; st.disabled = sel.disabled; }
        const idx = indexDesc.get.call(sel);
        const opt = sel.options[idx];
        const text = opt ? (opt.label || opt.textContent).trim() : '';
        if (!force && idx === st.index && text === st.text) return;
        st.index = idx;
        st.text = text;
        trigger.querySelector('.usx-value').textContent = text || ' ';
        wrap.classList.toggle('usx-placeholder', !opt || opt.value === '');
        const name = labelFor(sel);
        trigger.setAttribute('aria-label', name ? `${name}: ${text}` : text);
        trigger.title = sel.title || text; // full text when a long choice is cut short
    }

    /* ---------------- panel ---------------- */

    function open(st) {
        close(false);
        const { sel, wrap, trigger } = st;
        if (sel.disabled) return;
        const panel = document.createElement('div');
        panel.className = 'usx-panel';
        const root = sel.closest('[data-theme]');
        if (root) panel.setAttribute('data-theme', root.getAttribute('data-theme'));
        const cs = getComputedStyle(wrap);
        THEME_VARS.forEach((v) => { const val = cs.getPropertyValue(v); if (val) panel.style.setProperty(v, val.trim()); });
        panel.style.fontFamily = getComputedStyle(trigger).fontFamily;
        if (wrap.classList.contains('usx-sm')) panel.classList.add('usx-panel-sm');

        const list = document.createElement('ul');
        list.className = 'usx-list';
        list.setAttribute('role', 'listbox');
        list.id = `usx-list-${++uid}`;
        list.tabIndex = -1;
        const name = labelFor(sel);
        if (name) list.setAttribute('aria-label', name);
        st.panel = panel;
        st.list = list;

        if (visibleOptions(sel).length >= SEARCH_MIN) {
            const box = document.createElement('div');
            box.className = 'usx-search';
            const input = document.createElement('input');
            input.type = 'search';
            input.placeholder = window.UNISELV_LOCALE === 'bn' ? 'খুঁজুন...' : 'Search...';
            input.setAttribute('aria-label', input.placeholder);
            input.setAttribute('aria-controls', list.id);
            input.autocomplete = 'off';
            box.innerHTML = SEARCH;
            box.appendChild(input);
            panel.appendChild(box);
            input.addEventListener('input', () => filter(st, input.value));
            input.addEventListener('keydown', (e) => onListKey(e, st));
            st.search = input;
        } else {
            st.search = null;
        }
        panel.appendChild(list);
        rebuildList(st);

        document.body.appendChild(panel);
        position(st);
        trigger.setAttribute('aria-expanded', 'true');
        trigger.setAttribute('aria-controls', list.id);
        wrap.classList.add('usx-is-open');
        current = st;
        requestAnimationFrame(() => panel.classList.add('usx-open'));

        const sel0 = list.querySelector('[aria-selected="true"]');
        setActive(st, sel0 || firstEnabled(list), true);
        (st.search || list).focus({ preventScroll: true });
        list.addEventListener('keydown', (e) => onListKey(e, st));
        list.addEventListener('mousemove', (e) => {
            const li = e.target.closest('.usx-opt');
            if (li && li !== st.active && li.getAttribute('aria-disabled') !== 'true') setActive(st, li, false);
        });
        list.addEventListener('mousedown', (e) => e.preventDefault());
        list.addEventListener('click', (e) => {
            const li = e.target.closest('.usx-opt');
            if (li) choose(st, li);
        });
    }

    function rebuildList(st) {
        const { sel, list } = st;
        list.textContent = '';
        let n = 0;
        const addOption = (o) => {
            if (o.hidden || o.style.display === 'none') return;
            const li = document.createElement('li');
            li.className = 'usx-opt';
            li.id = `${list.id}-o${o.index}`;
            li.setAttribute('role', 'option');
            li.dataset.index = o.index;
            const selected = o.index === indexDesc.get.call(sel);
            li.setAttribute('aria-selected', String(selected));
            if (o.disabled || (o.parentElement && o.parentElement.disabled)) li.setAttribute('aria-disabled', 'true');
            if (o.value === '') li.classList.add('usx-opt-empty');
            li.style.setProperty('--i', Math.min(n++, 14));
            li.innerHTML = CHECK;
            const span = document.createElement('span');
            span.className = 'usx-opt-text';
            span.textContent = (o.label || o.textContent).trim();
            li.appendChild(span);
            list.appendChild(li);
        };
        [...sel.children].forEach((child) => {
            if (child.tagName === 'OPTGROUP') {
                if (child.hidden) return;
                const g = document.createElement('li');
                g.className = 'usx-group';
                g.setAttribute('role', 'presentation');
                g.textContent = child.label;
                list.appendChild(g);
                [...child.children].forEach(addOption);
            } else if (child.tagName === 'OPTION') {
                addOption(child);
            }
        });
        if (!list.querySelector('.usx-opt')) {
            const empty = document.createElement('li');
            empty.className = 'usx-empty';
            empty.textContent = window.UNISELV_LOCALE === 'bn' ? 'কোনো অপশন নেই' : 'No options';
            list.appendChild(empty);
        }
        if (st.search && st.search.value) filter(st, st.search.value);
    }

    function filter(st, q) {
        const query = q.trim().toLowerCase();
        let shown = 0;
        st.list.querySelectorAll('.usx-opt').forEach((li) => {
            const hit = !query || li.textContent.toLowerCase().includes(query);
            li.hidden = !hit;
            if (hit) shown++;
        });
        st.list.querySelectorAll('.usx-group').forEach((g) => {
            let el = g.nextElementSibling;
            let any = false;
            while (el && !el.classList.contains('usx-group')) { if (el.classList.contains('usx-opt') && !el.hidden) any = true; el = el.nextElementSibling; }
            g.hidden = !any;
        });
        let none = st.list.querySelector('.usx-nomatch');
        if (!shown) {
            if (!none) {
                none = document.createElement('li');
                none.className = 'usx-empty usx-nomatch';
                none.textContent = window.UNISELV_LOCALE === 'bn' ? 'কিছু পাওয়া যায়নি' : 'No matches';
                st.list.appendChild(none);
            }
        } else if (none) {
            none.remove();
        }
        if (!st.active || st.active.hidden) setActive(st, firstEnabled(st.list), true);
    }

    function position(st) {
        const { panel, trigger } = st;
        const r = trigger.getBoundingClientRect();
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        const width = Math.min(Math.max(r.width, 200), Math.max(vw - 16, 200));
        let left = r.left;
        if (left + width > vw - 8) left = Math.max(8, vw - 8 - width);
        const below = vh - r.bottom - 12;
        const above = r.top - 12;
        const up = below < 240 && above > below;
        const room = Math.max(140, Math.min(380, up ? above : below));
        panel.style.left = `${Math.round(left)}px`;
        panel.style.minWidth = `${Math.round(Math.min(width, vw - 16))}px`;
        panel.style.maxWidth = `${Math.round(Math.min(Math.max(width, 360), vw - 16))}px`;
        panel.style.maxHeight = `${Math.round(room)}px`;
        panel.classList.toggle('usx-up', up);
        if (up) {
            panel.style.top = '';
            panel.style.bottom = `${Math.round(vh - r.top + 6)}px`;
        } else {
            panel.style.bottom = '';
            panel.style.top = `${Math.round(r.bottom + 6)}px`;
        }
    }

    function close(focusTrigger) {
        const st = current;
        if (!st) return;
        current = null;
        const { panel, trigger, wrap } = st;
        trigger.setAttribute('aria-expanded', 'false');
        trigger.removeAttribute('aria-controls');
        trigger.removeAttribute('aria-activedescendant');
        wrap.classList.remove('usx-is-open');
        panel.classList.remove('usx-open');
        panel.classList.add('usx-closing');
        setTimeout(() => panel.remove(), 180);
        st.panel = st.list = st.search = st.active = null;
        if (focusTrigger) trigger.focus({ preventScroll: true });
    }

    function choose(st, li) {
        if (!li || li.getAttribute('aria-disabled') === 'true') return;
        const { sel } = st;
        const idx = Number(li.dataset.index);
        const changed = indexDesc.get.call(sel) !== idx;
        close(true);
        if (changed) {
            indexDesc.set.call(sel, idx);
            render(st);
            sel.dispatchEvent(new Event('input', { bubbles: true }));
            sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        st.wrap.classList.remove('usx-pop');
        void st.wrap.offsetWidth;
        st.wrap.classList.add('usx-pop');
    }

    /* ---------------- keyboard ---------------- */

    const enabledOpts = (list) => [...list.querySelectorAll('.usx-opt:not([hidden]):not([aria-disabled="true"])')];
    const firstEnabled = (list) => enabledOpts(list)[0] || null;

    function setActive(st, li, scroll) {
        if (st.active) st.active.classList.remove('usx-active');
        st.active = li;
        const target = st.search || st.list;
        if (!li) { target.removeAttribute('aria-activedescendant'); return; }
        li.classList.add('usx-active');
        target.setAttribute('aria-activedescendant', li.id);
        if (scroll) li.scrollIntoView({ block: 'nearest' });
    }

    function move(st, delta, toEdge) {
        const opts = enabledOpts(st.list);
        if (!opts.length) return;
        let i = opts.indexOf(st.active);
        if (toEdge) i = delta > 0 ? opts.length - 1 : 0;
        else i = i < 0 ? 0 : Math.max(0, Math.min(opts.length - 1, i + delta));
        setActive(st, opts[i], true);
    }

    let typed = '';
    let typedAt = 0;
    function typeahead(st, ch) {
        const now = Date.now();
        typed = now - typedAt > 600 ? ch : typed + ch;
        typedAt = now;
        const opts = enabledOpts(st.list);
        const start = Math.max(0, opts.indexOf(st.active) + (typed.length === 1 ? 1 : 0));
        const ordered = opts.slice(start).concat(opts.slice(0, start));
        const hit = ordered.find((li) => li.textContent.trim().toLowerCase().startsWith(typed.toLowerCase()));
        if (hit) setActive(st, hit, true);
    }

    function onTriggerKey(e, st) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key) || (e.altKey && e.key === 'ArrowDown')) {
            e.preventDefault();
            open(st);
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            open(st);
            if (current === st) {
                if (st.search) { st.search.value = e.key; filter(st, e.key); e.preventDefault(); } else typeahead(st, e.key);
            }
        }
    }

    function onListKey(e, st) {
        switch (e.key) {
            case 'ArrowDown': e.preventDefault(); move(st, 1); break;
            case 'ArrowUp': e.preventDefault(); move(st, -1); break;
            case 'PageDown': e.preventDefault(); move(st, 8); break;
            case 'PageUp': e.preventDefault(); move(st, -8); break;
            case 'Home': if (!st.search) { e.preventDefault(); move(st, -1, true); } break;
            case 'End': if (!st.search) { e.preventDefault(); move(st, 1, true); } break;
            case 'Enter': e.preventDefault(); choose(st, st.active); break;
            case ' ': if (!st.search) { e.preventDefault(); choose(st, st.active); } break;
            case 'Escape': e.preventDefault(); e.stopPropagation(); close(true); break;
            case 'Tab': close(false); break;
            default:
                if (!st.search && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) typeahead(st, e.key);
        }
    }

    document.addEventListener('mousedown', (e) => {
        if (current && !current.panel.contains(e.target) && !current.wrap.contains(e.target)) close(false);
    }, true);
    window.addEventListener('resize', () => close(false));
    window.addEventListener('scroll', (e) => {
        if (!current || (e.target && e.target.nodeType === 1 && current.panel.contains(e.target))) return;
        const r = current.trigger.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) close(false); else position(current);
    }, true);

    /* ---------------- ripple ---------------- */

    const RIPPLE = '.uniselv-btn, .uniselv-cpanel-btn, .uniselv-ux-mode-btn, .uniselv-range-btn, .uniselv-page-btn';
    document.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const btn = e.target.closest && e.target.closest(RIPPLE);
        if (!btn || btn.disabled || !btn.closest(ROOTS)) return;
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const r = btn.getBoundingClientRect();
        const size = Math.max(r.width, r.height) * 2.2;
        const dot = document.createElement('span');
        dot.className = 'uix-ripple';
        dot.style.width = dot.style.height = `${size}px`;
        dot.style.left = `${e.clientX - r.left - size / 2}px`;
        dot.style.top = `${e.clientY - r.top - size / 2}px`;
        btn.classList.add('uix-ripple-host');
        btn.appendChild(dot);
        setTimeout(() => dot.remove(), 650);
    }, true);

    /* ---------------- wiring ---------------- */

    function scan(node) {
        if (!node || node.nodeType !== 1) return;
        if (node.tagName === 'SELECT') enhance(node);
        else node.querySelectorAll('select').forEach(enhance);
    }

    let queue = [];
    let queued = false;
    new MutationObserver((muts) => {
        muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) queue.push(n); }));
        if (queued || !queue.length) return;
        queued = true;
        requestAnimationFrame(() => {
            const nodes = queue;
            queue = [];
            queued = false;
            nodes.forEach((n) => { if (n.isConnected) scan(n); });
        });
    }).observe(document.documentElement, { childList: true, subtree: true });

    // Option.selected = true and CSS display changes fire nothing; a light sweep keeps every label right.
    setInterval(() => {
        states.forEach((st) => {
            if (!st.sel.isConnected) { states.delete(st); return; }
            render(st);
        });
    }, 700);

    function start() { document.querySelectorAll(ROOTS).forEach(scan); }

    window.UniselvUI = { refresh: start, close: () => close(false) };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
