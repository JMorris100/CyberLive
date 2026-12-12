// Cyber Live platform: shared shell (top bar, light/dark switch, account menu), filters, tooltips, charts, and the Today page.
(() => {
  const root = document.documentElement;
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== '') n.append(k);
    return n;
  };
  const svg = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const PILLARS = {news: 'News', vulnerabilities: 'Vulnerabilities', ransomware: 'Ransomware', trends: 'Trends'};
  const ago = iso => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    if (m < 60) return m + ' min ago';
    if (m < 60 * 24) return Math.round(m / 60) + ' h ago';
    return Math.round(m / 1440) + ' d ago';
  };
  const hhmm = iso => new Date(iso).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
  const load = async path => { const r = await fetch(path, {cache: 'no-store'}); if (!r.ok) throw new Error(r.status); return r.json(); };

  // ---------- theme: follows the device until you pick one, then remembers it ----------
  const ICON_SUN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const ICON_MOON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const scheme = matchMedia('(prefers-color-scheme: light)');
  const applyTheme = () => {
    let saved = null; try { saved = localStorage.getItem('cl-theme'); } catch {}
    root.dataset.theme = saved || (scheme.matches ? 'light' : 'dark');
    const b = document.getElementById('theme-btn');
    if (b) {
      const light = root.dataset.theme === 'light';
      b.innerHTML = light ? ICON_MOON : ICON_SUN;
      b.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
      b.title = b.getAttribute('aria-label');
    }
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', root.dataset.theme === 'light' ? '#F4F4F2' : '#0B0B0B');
    document.dispatchEvent(new Event('cl-theme'));
  };
  scheme.addEventListener('change', applyTheme);

  // ---------- shell ----------
  function shell() {
    const host = document.querySelector('header[data-shell]');
    if (!host) return;
    const page = document.body.dataset.pillar || 'today';
    const tab = (key, href, label, hot) => el('li', {}, el('a', {href, 'aria-current': page === key ? 'page' : null}, label, hot ? el('span', {class: 'hotdot', 'aria-label': ', items to act on'}) : null));
    host.className = 'top';
    host.replaceChildren(
      el('a', {class: 'brand', href: '/', 'aria-label': 'Cyber Live, today'},
        svg('<svg viewBox="6 6 128 148" aria-hidden="true"><path class="arc a1" d="M96.97 63.03 A24 24 0 1 0 96.97 96.97"/><path class="arc a2" d="M112.53 47.47 A46 46 0 1 0 112.53 112.53"/><path class="arc a3" d="M128.08 31.92 A68 68 0 1 0 128.08 128.08"/><circle class="ping" cx="80" cy="80" r="10"/><circle class="mdot" cx="80" cy="80" r="10"/></svg>'),
        el('span', {class: 'word'}, 'cyber l', el('span', {class: 'i'}, 'ı', el('span', {class: 'tittle'})), 've')),
      el('nav', {'aria-label': 'Pillars'}, el('ul', {class: 'tabs'},
        tab('today', '/', 'Today'), el('li', {class: 'sep', 'aria-hidden': 'true'}),
        tab('news', '/news/', 'News'), tab('vulnerabilities', '/vulnerabilities/', 'Vulnerabilities', true),
        tab('ransomware', '/ransomware/', 'Ransomware', true), tab('trends', '/trends/', 'Trends'))),
      el('div', {class: 'tools'},
        el('button', {type: 'button', class: 'pill-btn icon', id: 'theme-btn', onclick: () => {
          const next = root.dataset.theme === 'light' ? 'dark' : 'light';
          try { localStorage.setItem('cl-theme', next); } catch {}
          applyTheme();
        }}),
        el('div', {class: 'menu'},
          el('button', {class: 'pill-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu-list', id: 'menu-btn'}, 'Account',
            svg('<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>')),
          el('ul', {class: 'menu-list', id: 'menu-list', hidden: true},
            el('li', {}, 'Notifications', el('span', {class: 'lbl'}, 'Soon')),
            el('li', {}, 'Saved dashboards', el('span', {class: 'lbl'}, 'Soon')),
            el('li', {}, 'Sign in', el('span', {class: 'lbl'}, 'Soon'))))));
    const btn = document.getElementById('menu-btn'), list = document.getElementById('menu-list');
    const set = open => { list.hidden = !open; btn.setAttribute('aria-expanded', open); };
    btn.addEventListener('click', e => { e.stopPropagation(); set(list.hidden); });
    document.addEventListener('click', e => { if (!list.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { set(false); btn.focus(); } });
    applyTheme();
    host.querySelector('[aria-current=page]')?.scrollIntoView({block: 'nearest', inline: 'center'});
  }

  // ---------- range rings behind each page title (the logo's motif) ----------
  function rings() {
    document.querySelectorAll('.hero').forEach(h => {
      if (h.querySelector('.rings')) return;
      h.prepend(svg('<svg class="rings" viewBox="0 0 420 420" aria-hidden="true"><circle cx="210" cy="210" r="60"/><circle cx="210" cy="210" r="110"/><circle cx="210" cy="210" r="160"/><circle cx="210" cy="210" r="208"/></svg>'));
    });
  }

  // ---------- filters ----------
  // groups: [{key, label, options: [{value, label, hot}], multi}] ; single choice per group unless multi. '' = all.
  function filterBar(host, {groups = [], search, items = [], get = (i, k) => i[k], onChange}) {
    const state = {q: ''};
    groups.forEach(g => state[g.key] = g.multi ? new Set() : '');
    const count = (k, v) => items.filter(i => { const x = get(i, k); return Array.isArray(x) ? x.includes(v) : x === v; }).length;
    const countEl = el('span', {class: 'fcount', 'aria-live': 'polite'});
    const clear = el('button', {type: 'button', class: 'fclear', hidden: true, onclick: () => {
      groups.forEach(g => state[g.key] = g.multi ? new Set() : '');
      state.q = ''; if (input) input.value = '';
      draw(); onChange(state);
    }}, 'Clear filters');
    const groupEls = groups.map(g => el('div', {class: 'fgroup', role: 'group', 'aria-label': g.label}, el('span', {class: 'lbl'}, g.label), el('div', {class: 'fchips'})));
    let input = null;
    if (search) input = el('input', {type: 'search', placeholder: search, 'aria-label': search, oninput: e => { state.q = e.target.value.trim().toLowerCase(); clear.hidden = !active(); onChange(state); }});
    const active = () => state.q || groups.some(g => g.multi ? state[g.key].size : state[g.key]);
    function draw() {
      groups.forEach((g, gi) => {
        const box = groupEls[gi].querySelector('.fchips');
        if (g.select) {
          box.replaceChildren(el('select', {class: 'fsel', 'aria-label': g.label, onchange: e => { state[g.key] = e.target.value; draw(); onChange(state); }},
            el('option', {value: ''}, g.all || 'All'), g.options.map(o => el('option', {value: o.value, selected: state[g.key] === o.value}, o.label))));
          return;
        }
        const opts = g.multi ? g.options : [{value: '', label: 'All'}, ...g.options];
        box.replaceChildren(...opts.map(o => {
          const on = g.multi ? state[g.key].has(o.value) : state[g.key] === o.value;
          return el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(on), onclick: () => {
            if (g.multi) state[g.key].has(o.value) ? state[g.key].delete(o.value) : state[g.key].add(o.value);
            else state[g.key] = o.value;
            draw(); onChange(state);
          }}, o.hot ? el('span', {class: 'dot hot', 'aria-hidden': 'true'}) : null, o.label, o.value !== '' && items.length && !g.nocount ? el('span', {class: 'n'}, String(count(g.key, o.value))) : null);
        }));
      });
      clear.hidden = !active();
    }
    host.classList.add('fbar');
    const tog = el('button', {type: 'button', class: 'pill-btn ftoggle', 'aria-expanded': 'false', onclick: () => { const o = host.classList.toggle('open'); tog.setAttribute('aria-expanded', o); }}, 'Filters');
    host.replaceChildren(...groupEls, el('div', {class: 'fend'}, tog,
      input ? el('label', {class: 'fsearch'}, svg('<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'), input) : null,
      clear, countEl));
    draw();
    return {state,
      set: obj => { groups.forEach(g => state[g.key] = g.multi ? new Set([].concat(obj[g.key] || [])) : (obj[g.key] || '')); state.q = ''; if (input) input.value = ''; draw(); onChange(state); },
      setCount: (n, total, noun) => countEl.textContent = `${n} of ${total} ${noun}`,
      matches: (i, fields = []) => {
        for (const g of groups) {
          const v = state[g.key], x = get(i, g.key);
          if (g.multi ? v.size && !(Array.isArray(x) ? [...v].every(f => x.includes(f)) : v.has(x)) : v && !(Array.isArray(x) ? x.includes(v) : x === v)) return false;
        }
        return !state.q || fields.some(f => String(typeof f === 'function' ? f(i) : i[f] ?? '').toLowerCase().includes(state.q));
      }};
  }
  // small chip filter for one panel
  function mini(host, options, value, onChange, label) {
    let cur = value;
    const draw = () => host.replaceChildren(...options.map(([v, l]) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(cur === v), onclick: () => { cur = v; draw(); onChange(v); }}, l)));
    host.classList.add('mini'); host.setAttribute('role', 'group'); if (label) host.setAttribute('aria-label', label);
    draw();
  }

  // ---------- tooltip ----------
  const tip = el('div', {class: 'tip', role: 'tooltip', hidden: true});
  const showTip = (e, html) => { tip.innerHTML = html; tip.hidden = false; moveTip(e); };
  const moveTip = e => {
    const r = tip.getBoundingClientRect();
    let x = (e.clientX ?? e.target.getBoundingClientRect().left) + 14, y = (e.clientY ?? e.target.getBoundingClientRect().top) + 14;
    if (x + r.width > innerWidth - 8) x = innerWidth - r.width - 8;
    if (y + r.height > innerHeight - 8) y -= r.height + 28;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hideTip = () => tip.hidden = true;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const withTip = (node, html) => {
    node.tabIndex = 0;
    node.addEventListener('pointerenter', e => showTip(e, html));
    node.addEventListener('pointermove', moveTip);
    node.addEventListener('pointerleave', hideTip);
    node.addEventListener('focus', e => showTip(e, html));
    node.addEventListener('blur', hideTip);
    return node;
  };

  // ---------- charts ----------
  // horizontal bars: rows [{label, value, avg, hot, tip}]
  function bars(host, rows, {unit = '', max} = {}) {
    const m = max || Math.max(1, ...rows.map(r => Math.max(r.value, r.avg || 0)));
    host.replaceChildren(el('ul', {class: 'bars'}, rows.map(r => withTip(el('li', {'aria-label': `${r.label}: ${r.value}${unit}${r.avg != null ? `, 4-week average ${r.avg}` : ''}`},
      el('span', {class: 'bl'}, r.label),
      el('span', {class: 'track'}, el('span', {class: 'fill' + (r.hot ? ' hot' : ''), style: {width: (r.value / m * 100) + '%'}}),
        r.avg != null ? el('span', {class: 'avg', style: {left: `calc(${r.avg / m * 100}% - 1px)`}}) : null),
      el('span', {class: 'bv'}, r.right ?? (r.value + unit))),
      r.tip || `<b>${esc(r.label)}</b>${r.value}${unit}${r.avg != null ? ` this week<br>4-week average ${r.avg}` : ''}`))));
    if (!rows.length) host.replaceChildren(el('p', {class: 'empty'}, 'Nothing matches these filters.'));
  }
  // columns: [{label, value, tip}] ; last = current
  function columns(host, rows) {
    const m = Math.max(1, ...rows.map(r => r.value));
    host.replaceChildren(
      el('div', {class: 'cols', role: 'img', 'aria-label': rows.map(r => `${r.label}: ${r.value}`).join(', ')}, rows.map((r, i) => withTip(el('div', {class: 'c' + (i === rows.length - 1 ? ' cur' : '')},
        el('span', {class: 'v'}, String(r.value)), el('b', {style: {height: (r.value / m * 88) + '%'}})), r.tip || `<b>${esc(r.label)}</b>${r.value}`))),
      el('div', {class: 'cols-x', 'aria-hidden': 'true'}, rows.map((r, i) => el('span', {}, i % 2 === rows.length % 2 || i === rows.length - 1 ? r.label : ''))));
  }

  window.CL = {el, svg, PILLARS, ago, hhmm, load, filterBar, mini, bars, columns, withTip, esc};

  // ---------- Today ----------
  async function today() {
    const host = document.getElementById('today');
    if (!host) return;
    const RANK = {act: 0, watch: 1, info: 2};
    const words = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things', 'Six things'];
    let data;
    try { data = await load('/data/today.json'); }
    catch { document.querySelector('[data-status]').textContent = 'Could not load today\'s data.'; return; }
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    document.querySelectorAll('[data-updated]').forEach(n => n.textContent = hhmm(data.updated));
    const all = Object.keys(PILLARS).flatMap(k => (data.pillars[k]?.items || []).map(i => ({...i, pillar: k})))
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || b.score - a.score);
    const act = all.filter(i => i.priority === 'act').length;
    const h1 = document.querySelector('[data-headline]');
    h1.replaceChildren(act ? el('span', {class: 'hotword'}, `${words[act] || act + ' things'} need${act === 1 ? 's' : ''} you today`) : 'Nothing needs action today');

    // briefing with its own pillar filter
    const ol = document.getElementById('brief-list');
    const drawBrief = p => {
      const rows = all.filter(i => !p || i.pillar === p).slice(0, 4);
      ol.replaceChildren(...rows.map((i, n) => el('li', {},
        el('span', {class: 'n'}, String(n + 1)),
        el('span', {}, el('span', {class: 'pill' + (i.priority === 'act' ? ' act' : '')}, (i.priority === 'act' ? '● Act now · ' : '') + PILLARS[i.pillar]), el('br'),
          el('b', {}, i.title + '. '), i.summary + ' ', el('a', {href: `/${i.pillar}/`}, `Open ${PILLARS[i.pillar]} →`)))));
    };
    mini(document.getElementById('brief-f'), [['', 'All'], ...Object.entries(PILLARS)], '', drawBrief, 'Filter the briefing by pillar');
    drawBrief('');

    // pillar cards, filterable by priority
    const cards = document.getElementById('cards');
    const drawCards = pr => cards.replaceChildren(...Object.keys(PILLARS).map(k => {
      const p = data.pillars[k] || {items: []};
      const items = p.items.filter(i => !pr || i.priority === pr);
      return el('a', {class: 'panel card', href: `/${k}/`},
        el('div', {class: 'row', style: {justifyContent: 'space-between'}}, el('h3', {class: 'lbl', style: {margin: 0, color: 'var(--ink)'}}, PILLARS[k]), el('span', {class: 'mute'}, '→')),
        el('div', {}, el('div', {class: 'big' + (p.hot ? ' hot' : '')}, p.metric || '–'), el('div', {class: 'mute', style: {fontSize: '13px', marginTop: '6px'}}, p.caption || '')),
        el('ul', {}, items.length ? items.slice(0, 3).map(i => el('li', {}, el('span', {class: 'dot' + (i.priority === 'act' ? ' hot' : ''), 'aria-hidden': 'true'}), el('span', {}, i.title))) : el('li', {class: 'mute'}, 'Nothing at this level.')));
    }));
    mini(document.getElementById('cards-f'), [['', 'All'], ['act', 'Act now'], ['watch', 'Watch'], ['info', 'For info']], '', drawCards, 'Filter pillar cards by priority');
    drawCards('');

    // live feed with pillar and hot filters
    const feed = document.getElementById('feed-list');
    let fp = '';
    const drawFeed = () => {
      const rows = data.feed.filter(f => !fp || (fp === 'hot' ? f.hot : f.pillar === fp));
      feed.replaceChildren(...(rows.length ? rows.map(f => el('li', {},
        el('time', {}, f.time),
        el('div', {}, el('div', {class: 'row', style: {gap: '8px'}}, el('span', {class: 'dot' + (f.hot ? ' hot' : ''), 'aria-hidden': 'true'}), el('span', {class: 'lbl', style: {fontSize: '10px'}}, PILLARS[f.pillar] + (f.hot ? ' · act now' : ''))), el('p', {}, f.text)))) : [el('li', {class: 'empty'}, 'Nothing matches.')]));
    };
    mini(document.getElementById('feed-f'), [['', 'All'], ['hot', 'Act now'], ['news', 'News'], ['vulnerabilities', 'Vulns'], ['ransomware', 'Ransomware'], ['trends', 'Trends']], '', v => { fp = v; drawFeed(); }, 'Filter the live feed');
    drawFeed();
    document.querySelector('[data-status]').textContent = `${all.length} items across 4 pillars`;
  }

  document.body.append(tip);
  shell(); rings(); today();
})();
