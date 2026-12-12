// Cyber Live: Trends pillar. This week against the 4-week average, with a noise floor, signals, five panels and the Monday brief.
(() => {
  const host = document.getElementById('trends');
  if (!host || !window.CL) return;
  const {el, load, filterBar, mini, bars, esc} = CL;

  load('/data/trends.json').then(data => {
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    document.querySelector('[data-counts]').textContent = `Week of ${data.week} · noise floor ${data.noiseFloor}`;
    const keys = Object.keys(data.panels);
    const fb = filterBar(document.getElementById('t-filters'), {
      groups: [
        {key: 'region', label: 'Region', options: [{value: 'uk', label: 'UK'}]},
        {key: 'pillar', label: 'Pillar', options: [{value: 'news', label: 'News'}, {value: 'vulnerabilities', label: 'Vulnerabilities'}, {value: 'ransomware', label: 'Ransomware'}]},
        {key: 'move', label: 'Movement', options: [{value: 'rising', label: 'Rising only', hot: true}, {value: 'falling', label: 'Falling only'}]},
      ],
      search: 'Search sector, group or product',
      onChange: render,
    });
    const sortBy = Object.fromEntries(keys.map(k => [k, 'change']));
    const panels = document.getElementById('tpanels');
    const panelEls = Object.fromEntries(keys.map(k => {
      const body = el('div'), f = el('div');
      const sec = el('section', {class: 'panel', 'aria-labelledby': 'tp-' + k},
        el('div', {class: 'panel-head'}, el('div', {}, el('h2', {class: 'lbl', id: 'tp-' + k}, data.panels[k].title), el('div', {class: 'mute', style: {fontSize: '12px', marginTop: '4px'}}, CL.PILLARS[data.panels[k].pillar])), f),
        body, el('div', {class: 'legend'}, el('span', {}, el('i'), 'This week'), el('span', {}, el('i', {class: 'tick'}), '4-week average'), el('span', {}, el('i', {class: 'hot'}), 'Up 50% or more')));
      mini(f, [['change', 'Biggest change'], ['count', 'Most']], 'change', v => { sortBy[k] = v; render(); }, 'Sort ' + data.panels[k].title);
      return [k, {sec, body}];
    }));

    function render() {
      const s = fb.state, uk = s.region === 'uk', floor = uk ? 2 : data.noiseFloor;
      // signals
      const sig = data.signals.filter(x => (!uk || x.region === 'uk') && (!s.pillar || x.pillar === s.pillar) && (!s.move || (s.move === 'rising' ? !x.big.startsWith('−') : x.big.startsWith('−'))) && (!s.q || x.text.toLowerCase().includes(s.q)));
      document.getElementById('signals').replaceChildren(...(sig.length ? sig.map(x => el('a', {class: 'panel signal', href: `/${x.pillar}/`, style: {textDecoration: 'none'}},
        el('span', {class: 'lbl'}, CL.PILLARS[x.pillar]), el('div', {class: 'big' + (x.hot ? ' hot' : '')}, x.big), el('p', {}, x.text))) : [el('p', {class: 'empty'}, 'No signals match these filters.')]));
      // panels
      let shown = 0;
      panels.replaceChildren(...keys.filter(k => !s.pillar || data.panels[k].pillar === s.pillar).map(k => {
        const rows = data.panels[k].rows.map(r => {
          const v = uk ? r.uk : r, ch = v.avg ? Math.round((v.week - v.avg) / v.avg * 100) : (v.week ? 100 : 0);
          const real = Math.abs(v.week - v.avg) >= floor;
          return {name: r.name, week: v.week, avg: v.avg, ch, rising: real && ch >= 20, falling: real && ch <= -20};
        }).filter(r => (r.week || r.avg) && (!s.move || r[s.move]) && (!s.q || r.name.toLowerCase().includes(s.q)))
          .sort((a, b) => sortBy[k] === 'count' ? b.week - a.week : b.ch - a.ch);
        shown += rows.length;
        bars(panelEls[k].body, rows.map(r => ({label: r.name, value: r.week, avg: r.avg, hot: r.rising && r.ch >= 50,
          right: `${r.week} ${r.rising ? '▲' : r.falling ? '▼' : '·'}`,
          tip: `<b>${esc(r.name)}</b>${r.week} this week · average ${r.avg}<br>${r.ch > 0 ? '+' : ''}${r.ch}%${!r.rising && !r.falling ? ' (within the noise floor)' : ''}`})));
        return panelEls[k].sec;
      }));
      if (!panels.children.length) panels.replaceChildren(el('p', {class: 'empty'}, 'No panels match these filters.'));
      document.getElementById('tbrief').replaceChildren(...data.brief.map(p => el('p', {style: {margin: '0 0 12px'}}, p)));
    }
    render();
  }).catch(e => { console.error(e); document.querySelector('[data-counts]').textContent = 'Could not load trends.'; });
})();
