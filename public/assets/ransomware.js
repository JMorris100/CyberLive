// Cyber Live: Ransomware dashboard. Global/UK focus, key numbers, filters, weekly chart, victims table and group, sector and country panels.
(() => {
  const host = document.getElementById('ransom');
  if (!host || !window.CL) return;
  const {el, load, filterBar, mini, bars, columns, ago, esc} = CL;
  const STATUS = {Claimed: '', Corroborated: 's-solid', Confirmed: 's-solid', Disputed: 's-mute', Removed: 's-mute'};
  const DAY = 864e5;
  const uniq = (items, k) => [...new Set(items.map(i => i[k]))].sort().map(v => ({value: v, label: v}));
  const tally = (rows, k) => { const c = {}; rows.forEach(r => c[r[k]] = (c[r[k]] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]); };

  load('/data/ransomware.json').then(data => {
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    const shift = Date.now() - new Date(data.updated);
    const all = data.victims.map(v => {
      const t = new Date(v.claimed).getTime() + shift, age = (Date.now() - t) / DAY;
      return {...v, t, period: age <= 1 ? ['24h', '7d', '30d'] : age <= 7 ? ['7d', '30d'] : ['30d'], uk: v.country === 'United Kingdom'};
    }).sort((a, b) => b.t - a.t);
    document.querySelector('[data-counts]').textContent = `Updated ${CL.hhmm(new Date(new Date(data.updated).getTime() + shift))}`;
    document.getElementById('attr').textContent = data.attribution;
    let focus = 'global', limit = 15;

    // Global / UK focus
    const seg = document.getElementById('focus');
    const drawSeg = () => seg.replaceChildren(...[['global', 'Global'], ['uk', 'UK focus']].map(([v, l]) => el('button', {type: 'button', 'aria-pressed': String(focus === v), onclick: () => { focus = v; drawSeg(); render(); }}, l)));
    drawSeg();

    const fb = filterBar(document.getElementById('r-filters'), {
      items: all,
      groups: [
        {key: 'period', label: 'Claimed in', nocount: true, options: [{value: '24h', label: '24 hours'}, {value: '7d', label: '7 days'}, {value: '30d', label: '30 days'}]},
        {key: 'status', label: 'Status', multi: true, options: Object.keys(STATUS).map(v => ({value: v, label: v}))},
        {key: 'group', label: 'Group', select: true, all: 'All groups', options: uniq(all, 'group')},
        {key: 'sector', label: 'Sector', select: true, all: 'All sectors', options: uniq(all, 'sector')},
        {key: 'size', label: 'Size', options: ['Small', 'Medium', 'Large'].map(v => ({value: v, label: v}))},
      ],
      search: 'Search organisation or group',
      onChange: () => { limit = 15; render(); },
    });

    const base = () => all.filter(v => focus === 'global' || v.uk);
    const filtered = () => base().filter(v => fb.matches(v, ['org', 'group', 'sector', 'country']));

    // panel state
    let wkSpan = 12, grpPeriod = '7d', secStatus = '';

    function kpis(rows) {
      const in7 = rows.filter(v => v.period.includes('7d'));
      const ukRows = all.filter(v => v.uk && v.period.includes('7d'));
      const groups7 = new Set(in7.map(v => v.group)).size;
      const confirmed = rows.length ? Math.round(rows.filter(v => v.status === 'Confirmed' || v.status === 'Corroborated').length / rows.length * 100) : 0;
      const wk = data.weeks.map(w => w[focus]);
      const avg = Math.round(wk.slice(-5, -1).reduce((a, b) => a + b, 0) / 4), cur = wk[wk.length - 1];
      const pct = Math.round((cur - avg) / avg * 100);
      const stat = (num, cap, delta, hot) => el('div', {class: 'stat'}, el('div', {class: 'num' + (hot ? ' hot' : '')}, String(num)), el('div', {class: 'cap'}, cap), delta ? el('div', {class: 'delta ' + delta[0] + (hot ? ' hot' : '')}, delta[1]) : null);
      document.getElementById('kpis').replaceChildren(
        stat(cur, `claimed victims this week${focus === 'uk' ? ' in the UK' : ''}`, [pct >= 0 ? 'up' : 'down', `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs 4-week average (${avg})`], pct >= 25),
        stat(in7.length, 'match your filters, last 7 days', null),
        stat(groups7, 'groups active, last 7 days', null),
        stat(ukRows.length, 'UK victims, last 7 days', ['up', ukRows.length ? 'Each one checked against Companies House' : ''], ukRows.length > 0),
        stat(confirmed + '%', 'corroborated or confirmed', ['down', 'The rest are leak-site claims only']));
    }

    function render() {
      const rows = filtered();
      fb.setCount(rows.length, base().length, 'victims');
      kpis(rows);

      // weekly columns
      const wk = data.weeks.slice(-wkSpan);
      columns(document.getElementById('weeks'), wk.map((w, i) => ({label: w.label, value: w[focus], tip: `<b>Week of ${esc(w.label)}</b>${w[focus]} claimed victims${focus === 'uk' ? ' in the UK' : ''}${i === wk.length - 1 ? '<br>This week so far' : ''}`})));

      // victims table
      const tb = document.getElementById('victims');
      document.getElementById('vic-n').textContent = `${Math.min(limit, rows.length)} of ${rows.length}`;
      tb.replaceChildren(...(rows.length ? rows.slice(0, limit).map(v => el('tr', {},
        el('td', {}, el('b', {style: {fontWeight: 600}}, v.org), el('div', {class: 'mute', style: {fontSize: '12px'}}, v.size)),
        el('td', {}, v.group), el('td', {}, v.sector),
        el('td', {}, v.uk ? el('span', {class: 'row', style: {gap: '6px'}}, el('span', {class: 'dot hot', 'aria-hidden': 'true'}), 'United Kingdom') : v.country),
        el('td', {}, el('span', {class: 'status ' + STATUS[v.status]}, v.status)),
        el('td', {class: 'num'}, ago(new Date(v.t).toISOString())))) : [el('tr', {}, el('td', {colspan: 6, class: 'empty'}, 'No victims match these filters.'))]));
      if (rows.length > limit) tb.append(el('tr', {}, el('td', {colspan: 6, style: {textAlign: 'center'}}, el('button', {type: 'button', class: 'pill-btn', onclick: () => { limit += 15; render(); }}, `Show more (${rows.length - limit} left)`))));

      // groups (own period filter), with trend
      const gRows = base().filter(v => v.period.includes(grpPeriod) && fb.matches(v, ['org', 'group', 'sector', 'country']));
      bars(document.getElementById('groups'), tally(gRows, 'group').slice(0, 8).map(([g, n]) => {
        const tr = data.groupTrend[g] ?? 0;
        return {label: g, value: n, hot: tr >= 50, right: `${n} ${tr > 0 ? '▲' : tr < 0 ? '▼' : '·'}`, tip: `<b>${esc(g)}</b>${n} victims, ${grpPeriod === '7d' ? 'last 7 days' : 'last 30 days'}<br>${tr > 0 ? '+' : ''}${tr}% vs 4-week average${tr >= 50 ? '<br>Surging' : ''}`};
      }));
      // sectors (own status filter)
      const sRows = rows.filter(v => !secStatus || v.status === 'Confirmed' || v.status === 'Corroborated');
      bars(document.getElementById('sectors'), tally(sRows, 'sector').slice(0, 8).map(([s, n]) => ({label: s, value: n})));
      // countries
      bars(document.getElementById('countries'), tally(rows, 'country').slice(0, 8).map(([c, n]) => ({label: c, value: n, hot: c === 'United Kingdom'})));
    }

    mini(document.getElementById('wk-f'), [[12, '12 weeks'], [6, '6 weeks']], 12, v => { wkSpan = v; render(); }, 'Chart range');
    mini(document.getElementById('grp-f'), [['7d', '7 days'], ['30d', '30 days']], '7d', v => { grpPeriod = v; render(); }, 'Group period');
    mini(document.getElementById('sec-f'), [['', 'All claims'], ['ok', 'Corroborated']], '', v => { secStatus = v; render(); }, 'Sector claim status');
    render();
    document.getElementById('groups').after(el('div', {class: 'legend'}, el('span', {}, el('i', {class: 'hot'}), 'Surging (+50% or more)'), el('span', {}, el('i'), 'Other')));
  }).catch(e => { console.error(e); document.querySelector('[data-counts]').textContent = 'Could not load ransomware data.'; });
})();
