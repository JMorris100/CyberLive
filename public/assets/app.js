// Cyber Live platform: shared behaviour (account menu) and the Today page renderer.
(() => {
  // account menu (placeholder until notifications and login exist)
  const btn = document.querySelector('.menu-btn'), list = document.getElementById('menu-list');
  if (btn && list) {
    const set = open => { list.hidden = !open; btn.setAttribute('aria-expanded', open); };
    btn.addEventListener('click', e => { e.stopPropagation(); set(list.hidden); });
    document.addEventListener('click', e => { if (!list.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); btn.focus(); } });
  }

  const PILLARS = {news: 'News', vulnerabilities: 'Vulnerabilities', ransomware: 'Ransomware', trends: 'Trends'};
  const RANK = {act: 0, watch: 1, info: 2};
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'class' ? n.className = v : n.setAttribute(k, v);
    for (const k of kids) n.append(k);
    return n;
  };
  const dot = hot => el('span', {class: 'dot' + (hot ? ' hot' : ''), 'aria-hidden': 'true'});
  const words = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things'];

  async function today() {
    const root = document.getElementById('today');
    if (!root) return;
    const page = document.body.dataset.pillar; // set on pillar pages to show only that pillar
    let data;
    try { data = await (await fetch('/data/today.json', {cache: 'no-store'})).json(); }
    catch { root.querySelector('[data-status]').textContent = 'Could not load today\'s data.'; return; }

    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    const upd = new Date(data.updated);
    document.querySelectorAll('[data-updated]').forEach(n => n.textContent = upd.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'}));

    const keys = page ? [page] : Object.keys(PILLARS);
    const all = keys.flatMap(k => (data.pillars[k]?.items || []).map(i => ({...i, pillar: k})))
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || b.score - a.score);

    // headline: how many things need action
    const act = all.filter(i => i.priority === 'act').length;
    const h1 = document.querySelector('[data-headline]');
    if (h1 && !page) h1.textContent = act ? `${words[act] || act + ' things'} need${act === 1 ? 's' : ''} you today.` : 'Nothing needs action today.';

    // briefing: the highest priority items across every pillar
    const ol = document.getElementById('brief-list');
    if (ol) {
      ol.replaceChildren(...all.slice(0, 3).map((i, n) => el('li', {},
        el('span', {class: 'n'}, String(n + 1)),
        el('span', {}, el('span', {class: 'pill'}, (i.priority === 'act' ? 'Act now · ' : '') + PILLARS[i.pillar]),
          el('b', {}, i.title + '. '), i.summary + ' ',
          el('a', {href: `/${i.pillar}/`}, `Open ${PILLARS[i.pillar]}`)))));
    }

    // one card per pillar with its top items
    const cards = document.getElementById('cards');
    if (cards) cards.replaceChildren(...keys.map(k => {
      const p = data.pillars[k] || {items: []};
      return el('section', {class: 'panel card', 'aria-labelledby': `c-${k}`},
        el('h2', {class: 'lbl', id: `c-${k}`, style: 'margin:0'}, PILLARS[k]),
        el('div', {}, el('div', {class: 'big' + (p.hot ? ' hot' : '')}, p.metric || '–'), el('div', {class: 'mute', style: 'font-size:13px;margin-top:6px'}, p.caption || '')),
        el('ul', {}, ...p.items.slice(0, 3).map(i => el('li', {}, dot(i.priority === 'act'), el('span', {}, i.title)))),
        page ? '' : el('a', {class: 'more', href: `/${k}/`}, `Open ${PILLARS[k]} →`));
    }));

    // live feed
    const feed = document.getElementById('feed-list');
    if (feed) {
      const rows = data.feed.filter(f => keys.includes(f.pillar));
      feed.replaceChildren(...(rows.length ? rows : []).map(f => el('li', {},
        el('time', {}, f.time),
        el('div', {}, el('div', {class: 'row', style: 'gap:8px'}, dot(f.hot), el('span', {class: 'lbl', style: 'font-size:10px'}, PILLARS[f.pillar])), el('p', {}, f.text)))));
    }
    root.querySelector('[data-status]').textContent = '';
  }
  today();
})();
