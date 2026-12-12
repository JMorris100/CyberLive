// Cyber Live: Trends. Signals plus five panels of this week against the 4-week average, with a noise floor.
(() => {
  if (document.body.dataset.pillar !== 'trends' || !window.CL) return;
  const {el, load, dropdowns, bars, esc, sample} = CL;

  load('/data/trends.json').then(data => {
    sample(data);
    const keys = Object.keys(data.panels);
    const f = dropdowns(document.querySelector('.filters'), {
      groups: [
        {key: 'region', label: 'Region', all: false, value: 'global', options: [{value: 'global', label: 'Global'}, {value: 'uk', label: 'UK only'}]},
        {key: 'pillar', label: 'Pillar', all: 'All pillars', options: [{value: 'news', label: 'News'}, {value: 'vulnerabilities', label: 'Vulnerabilities'}, {value: 'ransomware', label: 'Ransomware'}]},
        {key: 'move', label: 'Movement', all: 'Rising and falling', options: [{value: 'rising', label: 'Rising only'}, {value: 'falling', label: 'Falling only'}]},
        {key: 'sort', label: 'Sort', all: false, value: 'change', options: [{value: 'change', label: 'Sort by change'}, {value: 'count', label: 'Sort by count'}]},
      ],
      onChange: render,
    });
    const panels = document.getElementById('panels');

    function render() {
      const s = f.state, uk = s.region === 'uk', floor = uk ? 2 : data.noiseFloor;
      document.querySelector('.count').textContent = `Week of ${data.week} · bar = this week, line = 4-week average`;
      const sig = data.signals.filter(x => (!uk || x.region === 'uk') && (!s.pillar || x.pillar === s.pillar) && (!s.move || (s.move === 'rising') !== x.big.startsWith('−')));
      document.getElementById('signals').replaceChildren(el('ul', {class: 'rows'}, sig.length ? sig.map(x => el('li', {}, el('a', {class: 'item', href: `/${x.pillar}/`, style: {gridTemplateColumns: '64px 1fr'}},
        el('span', {class: 'num' + (x.hot ? ' hot' : ''), style: {fontSize: '20px'}}, x.big), el('span', {}, x.text)))) : el('li', {class: 'empty'}, 'No signals match.')));
      panels.replaceChildren(...keys.filter(k => !s.pillar || data.panels[k].pillar === s.pillar).map(k => {
        const rows = data.panels[k].rows.map(r => {
          const v = uk ? r.uk : r, ch = v.avg ? Math.round((v.week - v.avg) / v.avg * 100) : (v.week ? 100 : 0), real = Math.abs(v.week - v.avg) >= floor;
          return {name: r.name, week: v.week, avg: v.avg, ch, rising: real && ch >= 20, falling: real && ch <= -20};
        }).filter(r => (r.week || r.avg) && (!s.move || r[s.move])).sort((a, b) => s.sort === 'count' ? b.week - a.week : b.ch - a.ch);
        const body = el('div', {class: 'box-b'});
        bars(body, rows.map(r => ({label: r.name, value: r.week, avg: r.avg, hot: r.rising && r.ch >= 50, right: `${r.week} ${r.rising ? '▲' : r.falling ? '▼' : ''}`,
          tip: `<b>${esc(r.name)}</b>${r.week} this week, average ${r.avg}<br>${r.ch > 0 ? '+' : ''}${r.ch}%${r.rising || r.falling ? '' : ' (within noise)'}`})));
        return el('section', {class: 'box'}, el('div', {class: 'box-h'}, el('h2', {class: 'lbl'}, data.panels[k].title)), body);
      }));
    }
    render();
  }).catch(e => { console.error(e); document.querySelector('.count').textContent = 'Could not load data.'; });
})();
