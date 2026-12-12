// Cyber Live: Ransomware. Key numbers, weekly chart, victims table, groups and sectors, all driven by one row of dropdowns.
(() => {
  if (document.body.dataset.pillar !== 'ransomware' || !window.CL) return;
  const {el, load, dropdowns, bars, columns, ago, esc, sample} = CL;
  const DAY = 864e5;
  const uniq = (items, k) => [...new Set(items.map(i => i[k]))].sort().map(v => ({value: v, label: v}));
  const tally = (rows, k) => { const c = {}; rows.forEach(r => c[r[k]] = (c[r[k]] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]); };

  load('/data/ransomware.json').then(data => {
    sample(data);
    const shift = Date.now() - new Date(data.updated);
    const all = data.victims.map(v => {
      const t = new Date(v.claimed).getTime() + shift, age = (Date.now() - t) / DAY;
      return {...v, t, focus: v.country === 'United Kingdom' ? ['global', 'uk'] : ['global'], period: age <= 1 ? ['24h', '7d', '30d'] : age <= 7 ? ['7d', '30d'] : ['30d']};
    }).sort((a, b) => b.t - a.t);
    const f = dropdowns(document.querySelector('.filters'), {
      items: all,
      groups: [
        {key: 'focus', label: 'Focus', all: false, value: 'global', nocount: true, options: [{value: 'global', label: 'Global'}, {value: 'uk', label: 'UK only'}]},
        {key: 'period', label: 'Claimed in', all: 'Any time', nocount: true, options: [{value: '24h', label: 'Last 24 hours'}, {value: '7d', label: 'Last 7 days'}, {value: '30d', label: 'Last 30 days'}]},
        {key: 'status', label: 'Status', all: 'All statuses', options: ['Claimed', 'Corroborated', 'Confirmed', 'Disputed', 'Removed'].map(v => ({value: v, label: v}))},
        {key: 'group', label: 'Group', all: 'All groups', options: uniq(all, 'group')},
        {key: 'sector', label: 'Sector', all: 'All sectors', options: uniq(all, 'sector')},
      ],
      search: 'Search organisation',
      onChange: render,
    });

    function render() {
      const uk = f.state.focus === 'uk';
      const rows = all.filter(v => f.matches(v, ['org', 'group', 'sector', 'country']));
      f.setCount(rows.length, all.filter(v => !uk || v.focus.includes('uk')).length, 'victims');
      const wk = data.weeks.map(w => w[uk ? 'uk' : 'global']);
      const cur = wk[wk.length - 1], avg = Math.round(wk.slice(-5, -1).reduce((a, b) => a + b, 0) / 4), pct = Math.round((cur - avg) / avg * 100);
      const ukWeek = all.filter(v => v.focus.includes('uk') && v.period.includes('7d')).length;
      const groups7 = new Set(rows.filter(v => v.period.includes('7d')).map(v => v.group)).size;
      const stat = (n, cap, hot) => el('div', {class: 'stat'}, el('div', {class: 'num' + (hot ? ' hot' : '')}, String(n)), el('div', {class: 'cap'}, cap));
      document.getElementById('kpis').replaceChildren(
        stat(cur, `victims this week · ${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs average`, pct >= 25),
        stat(rows.filter(v => v.period.includes('7d')).length, 'match your filters, 7 days'),
        stat(groups7, 'groups active, 7 days'),
        stat(ukWeek, 'UK victims, 7 days', ukWeek > 0));

      columns(document.getElementById('weeks'), data.weeks.map((w, i) => ({label: w.label, value: w[uk ? 'uk' : 'global'], tip: `<b>Week of ${esc(w.label)}</b>${w[uk ? 'uk' : 'global']} victims${i === data.weeks.length - 1 ? ' so far' : ''}`})));
      document.getElementById('weeks').style.display = 'flex';
      document.getElementById('weeks').style.flexDirection = 'column';

      document.getElementById('victims').replaceChildren(...(rows.length ? rows.map(v => el('tr', {},
        el('td', {}, el('b', {}, v.org)), el('td', {}, v.group), el('td', {}, v.sector),
        el('td', {}, v.country === 'United Kingdom' ? el('span', {class: 'row', style: {gap: '5px'}}, el('span', {class: 'dot hot'}), 'UK') : v.country),
        el('td', {class: v.status === 'Confirmed' ? '' : 'mute'}, v.status),
        el('td', {class: 'r t'}, ago(v.t)))) : [el('tr', {}, el('td', {colspan: 6, class: 'empty'}, 'Nothing matches.'))]));

      bars(document.getElementById('groups'), tally(rows, 'group').slice(0, 8).map(([g, n]) => {
        const tr = data.groupTrend[g] ?? 0;
        return {label: g, value: n, hot: tr >= 50, right: `${n} ${tr > 0 ? '▲' : tr < 0 ? '▼' : ''}`, tip: `<b>${esc(g)}</b>${n} victims<br>${tr > 0 ? '+' : ''}${tr}% vs 4-week average`};
      }));
      bars(document.getElementById('sectors'), tally(rows, 'sector').slice(0, 8).map(([s, n]) => ({label: s, value: n})));
    }
    render();
  }).catch(e => { console.error(e); document.querySelector('.count').textContent = 'Could not load data.'; });
})();
