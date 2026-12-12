// Cyber Live: shared shell (top bar, light/dark switch, account menu), dropdown filters, small charts, and the Today page.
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
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const PILLARS = {news: 'News', vulnerabilities: 'Vulnerabilities', ransomware: 'Ransomware', trends: 'Trends'};
  const ago = t => {
    const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000));
    return m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd';
  };
  const hhmm = t => new Date(t).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
  const load = async path => { const r = await fetch(path, {cache: 'no-store'}); if (!r.ok) throw new Error(r.status); return r.json(); };
  const sample = d => { if (d.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false); };

  // ---------- theme: follows the device until you pick one, then remembers it ----------
  const SUN = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const scheme = matchMedia('(prefers-color-scheme: light)');
  const applyTheme = () => {
    let saved = null; try { saved = localStorage.getItem('cl-theme'); } catch {}
    root.dataset.theme = saved || (scheme.matches ? 'light' : 'dark');
    const b = document.getElementById('theme-btn'), light = root.dataset.theme === 'light';
    if (b) { b.innerHTML = light ? MOON : SUN; b.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode'); b.title = b.getAttribute('aria-label'); }
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#F4F4F2' : '#0B0B0B');
  };
  scheme.addEventListener('change', applyTheme);

  function shell() {
    const host = document.querySelector('header[data-shell]');
    if (!host) return;
    const page = document.body.dataset.pillar || 'today';
    const tab = (key, href, label, hot) => el('li', {}, el('a', {href, 'aria-current': page === key ? 'page' : null}, label, hot ? el('span', {class: 'hotdot', title: 'Items to act on'}) : null));
    host.className = 'top';
    host.replaceChildren(
      el('a', {class: 'brand', href: '/', 'aria-label': 'Cyber Live, today'},
        svg('<svg viewBox="6 6 128 148" aria-hidden="true"><path class="arc a1" d="M96.97 63.03 A24 24 0 1 0 96.97 96.97"/><path class="arc a2" d="M112.53 47.47 A46 46 0 1 0 112.53 112.53"/><path class="arc a3" d="M128.08 31.92 A68 68 0 1 0 128.08 128.08"/><circle class="mdot" cx="80" cy="80" r="10"/></svg>'),
        el('span', {class: 'word'}, 'cyber l', el('span', {class: 'i'}, 'ı', el('span', {class: 'tittle'})), 've')),
      el('nav', {'aria-label': 'Pillars'}, el('ul', {class: 'tabs'},
        tab('today', '/', 'Today'), tab('news', '/news/', 'News'), tab('vulnerabilities', '/vulnerabilities/', 'Vulnerabilities', true),
        tab('ransomware', '/ransomware/', 'Ransomware', true), tab('trends', '/trends/', 'Trends'))),
      el('div', {class: 'tools'},
        el('button', {type: 'button', class: 'btn icon', id: 'theme-btn', onclick: () => {
          try { localStorage.setItem('cl-theme', root.dataset.theme === 'light' ? 'dark' : 'light'); } catch {}
          applyTheme();
        }}),
        el('div', {class: 'menu'},
          el('button', {class: 'btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu-list', id: 'menu-btn'}, 'Account ▾'),
          el('ul', {class: 'menu-list', id: 'menu-list', hidden: true},
            el('li', {}, 'Notifications', el('span', {class: 'lbl'}, 'Soon')),
            el('li', {}, 'Sign in', el('span', {class: 'lbl'}, 'Soon'))))));
    const btn = document.getElementById('menu-btn'), list = document.getElementById('menu-list');
    const set = open => { list.hidden = !open; btn.setAttribute('aria-expanded', open); };
    btn.addEventListener('click', e => { e.stopPropagation(); set(list.hidden); });
    document.addEventListener('click', e => { if (!list.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { set(false); btn.focus(); } });
    applyTheme();
  }

  // ---------- dropdown filters ----------
  // groups: [{key, label, all, options: [{value, label}]}]; one choice per dropdown, '' = all.
  function dropdowns(host, {groups = [], search, items = [], get = (i, k) => i[k], onChange}) {
    const state = {q: ''};
    groups.forEach(g => state[g.key] = g.value || '');
    const has = (x, v) => Array.isArray(x) ? x.includes(v) : x === v;
    const count = (k, v) => items.filter(i => has(get(i, k), v)).length;
    const sels = groups.map(g => {
      const s = el('select', {class: 'dd', 'aria-label': g.label, onchange: e => { state[g.key] = e.target.value; mark(); onChange(state); }},
        g.all === false ? null : el('option', {value: ''}, g.all || 'All'),
        g.options.map(o => el('option', {value: o.value}, o.label + (items.length && !g.nocount ? ` (${count(g.key, o.value)})` : ''))));
      s.value = state[g.key];
      return s;
    });
    let input = null;
    if (search) input = el('input', {type: 'search', placeholder: search, 'aria-label': search, oninput: e => { state.q = e.target.value.trim().toLowerCase(); mark(); onChange(state); }});
    const clear = el('button', {type: 'button', class: 'clear', hidden: true, onclick: () => set({})}, 'Clear');
    const mark = () => {
      sels.forEach((s, i) => s.classList.toggle('on', groups[i].all !== false && !!state[groups[i].key]));
      clear.hidden = !(state.q || groups.some(g => g.all !== false && state[g.key]));
    };
    const set = obj => {
      groups.forEach((g, i) => { state[g.key] = obj[g.key] ?? (g.all === false ? g.value : ''); sels[i].value = state[g.key]; });
      state.q = ''; if (input) input.value = '';
      mark(); onChange(state);
    };
    host.replaceChildren(...[...sels, input ? el('label', {class: 'search'}, svg('<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'), input) : null, clear].filter(Boolean));
    mark();
    const countEl = document.querySelector('.count');
    return {state, set,
      setCount: (n, total, noun) => { if (countEl) countEl.textContent = `${n} of ${total} ${noun}`; },
      matches: (i, fields = []) => groups.every(g => g.nomatch || !state[g.key] || has(get(i, g.key), state[g.key]))
        && (!state.q || fields.some(f => String(typeof f === 'function' ? f(i) : i[f] ?? '').toLowerCase().includes(state.q)))};
  }

  // ---------- tooltip ----------
  const tip = el('div', {class: 'tip', role: 'tooltip', hidden: true});
  const move = e => {
    const r = tip.getBoundingClientRect();
    let x = e.clientX + 12, y = e.clientY + 12;
    if (x + r.width > innerWidth - 6) x = innerWidth - r.width - 6;
    if (y + r.height > innerHeight - 6) y -= r.height + 24;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const withTip = (node, html) => {
    node.addEventListener('pointerenter', e => { tip.innerHTML = html; tip.hidden = false; move(e); });
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerleave', () => tip.hidden = true);
    return node;
  };

  // ---------- charts (single series: ink; red only for act-now) ----------
  function bars(host, rows, {max} = {}) {
    const m = max || Math.max(1, ...rows.map(r => Math.max(r.value, r.avg || 0)));
    host.replaceChildren(rows.length ? el('ul', {class: 'bars'}, rows.map(r => withTip(el('li', {'aria-label': `${r.label}: ${r.value}${r.avg != null ? `, average ${r.avg}` : ''}`},
      el('span', {class: 'bl'}, r.label),
      el('span', {class: 'track'}, el('span', {class: 'fill' + (r.hot ? ' hot' : ''), style: {width: (r.value / m * 100) + '%'}}),
        r.avg != null ? el('span', {class: 'avg', style: {left: `calc(${r.avg / m * 100}% - 1px)`}}) : null),
      el('span', {class: 'bv'}, r.right ?? String(r.value))), r.tip || `<b>${esc(r.label)}</b>${r.value}`))) : el('p', {class: 'empty'}, 'Nothing matches.'));
  }
  function columns(host, rows) {
    const m = Math.max(1, ...rows.map(r => r.value));
    host.replaceChildren(
      el('div', {class: 'cols', role: 'img', 'aria-label': rows.map(r => `${r.label}: ${r.value}`).join(', ')}, rows.map((r, i) => withTip(el('div', {class: 'c' + (i === rows.length - 1 ? ' cur' : '')},
        el('span', {class: 'v'}, String(r.value)), el('b', {style: {height: (r.value / m * 85) + '%'}})), r.tip || `<b>${esc(r.label)}</b>${r.value}`))),
      el('div', {class: 'cols-x', 'aria-hidden': 'true'}, rows.map((r, i) => el('span', {}, (rows.length - 1 - i) % 3 === 0 ? r.label : ''))));
  }

  window.CL = {el, svg, esc, PILLARS, ago, hhmm, load, sample, dropdowns, bars, columns, withTip};

  // ---------- Today ----------
  async function today() {
    if (document.body.dataset.page !== 'today') return;
    const RANK = {act: 0, watch: 1, info: 2}, PRI = {act: 'Act now', watch: 'Watch', info: 'For info'};
    let data;
    try { data = await load('/data/today.json'); } catch { document.querySelector('.count').textContent = 'Could not load data.'; return; }
    sample(data);
    const all = Object.keys(PILLARS).flatMap(k => (data.pillars[k]?.items || []).map(i => ({...i, pillar: k})))
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || b.score - a.score);
    const feed = data.feed.map(f => ({...f, priority: f.hot ? 'act' : 'watch'}));
    const f = dropdowns(document.querySelector('.filters'), {
      items: all,
      groups: [{key: 'pillar', label: 'Pillar', all: 'All pillars', options: Object.entries(PILLARS).map(([value, label]) => ({value, label}))},
        {key: 'priority', label: 'Priority', all: 'All priorities', options: Object.entries(PRI).map(([value, label]) => ({value, label}))}],
      onChange: render,
    });
    function render() {
      const s = f.state, rows = all.filter(i => f.matches(i));
      const act = rows.filter(i => i.priority === 'act').length;
      f.setCount(rows.length, all.length, 'items');
      document.getElementById('top-h').textContent = act ? `${act} to act on now` : 'Top items';
      document.getElementById('top').replaceChildren(...(rows.length ? rows.slice(0, 8).map(i => el('li', {}, el('a', {class: 'item', href: `/${i.pillar}/`},
        el('span', {class: 'dot' + (i.priority === 'act' ? ' hot' : '')}),
        el('span', {}, el('b', {}, i.title), el('div', {class: 'mute'}, i.summary)),
        el('span', {class: 'tag' + (i.priority === 'act' ? ' hot' : '')}, PILLARS[i.pillar])))) : [el('li', {class: 'empty'}, 'Nothing matches.')]));
      document.getElementById('pillars').replaceChildren(...Object.keys(PILLARS).filter(k => !s.pillar || k === s.pillar).map(k => {
        const p = data.pillars[k] || {items: []};
        return el('a', {class: 'box', href: `/${k}/`, style: {textDecoration: 'none'}},
          el('div', {class: 'box-h'}, el('h2', {class: 'lbl'}, PILLARS[k]), el('span', {class: 'mute'}, '→')),
          el('div', {class: 'box-b'}, el('div', {style: {padding: '8px 0'}}, el('div', {class: 'num' + (p.hot ? ' hot' : '')}, p.metric), el('div', {class: 'cap'}, p.caption)),
            el('ul', {class: 'rows'}, p.items.filter(i => !s.priority || i.priority === s.priority).slice(0, 2).map(i => el('li', {class: 'row', style: {padding: '6px 0', alignItems: 'baseline'}}, el('span', {class: 'dot' + (i.priority === 'act' ? ' hot' : '')}), i.title)))));
      }));
      const fr = feed.filter(x => (!s.pillar || x.pillar === s.pillar) && (!s.priority || x.priority === s.priority));
      document.getElementById('feed').replaceChildren(...(fr.length ? fr.map(x => el('li', {class: 'row', style: {padding: '7px 0', alignItems: 'baseline'}},
        el('span', {class: 't'}, x.time), el('span', {class: 'dot' + (x.hot ? ' hot' : '')}), el('span', {}, x.text))) : [el('li', {class: 'empty'}, 'Nothing matches.')]));
    }
    render();
  }

  document.body.append(tip);
  shell(); today();
})();
