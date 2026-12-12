// Cyber Live: News. Story list on the left, the selected story on the right, dropdown filters on top.
(() => {
  if (document.body.dataset.pillar !== 'news' || !window.CL) return;
  const {el, load, dropdowns, ago, sample} = CL;
  const uniq = (items, f) => [...new Set(items.flatMap(f))].sort().map(v => ({value: v, label: v}));

  load('/data/news.json').then(data => {
    sample(data);
    const shift = Date.now() - new Date(data.updated); // sample data is pinned to a fixed time
    const stories = data.stories.map(s => {
      const t = new Date(s.updated).getTime() + shift, h = (Date.now() - t) / 36e5;
      return {...s, t, priority: s.hot ? 'act' : 'other', when: h <= 1 ? ['1h', '24h'] : h <= 24 ? ['24h'] : ['7d']};
    });
    let sel = stories[0].id;
    const f = dropdowns(document.querySelector('.filters'), {
      items: stories,
      groups: [
        {key: 'priority', label: 'Priority', all: 'All priorities', options: [{value: 'act', label: 'Act now'}]},
        {key: 'status', label: 'Status', all: 'All statuses', options: ['Breaking', 'Developing', 'Confirmed', 'Disputed', 'Quiet'].map(v => ({value: v, label: v}))},
        {key: 'topic', label: 'Topic', all: 'All topics', options: uniq(stories, s => [s.topic])},
        {key: 'region', label: 'Region', all: 'All regions', options: uniq(stories, s => [s.region])},
        {key: 'sectors', label: 'Sector', all: 'All sectors', options: uniq(stories, s => s.sectors)},
        {key: 'when', label: 'Updated', all: 'Any time', nocount: true, options: [{value: '1h', label: 'Last hour'}, {value: '24h', label: 'Last 24 hours'}]},
      ],
      search: 'Search stories',
      onChange: render,
    });

    function detail(s) {
      const d = document.getElementById('detail');
      if (!s) { d.replaceChildren(el('p', {class: 'empty'}, 'Pick a story.')); return; }
      d.replaceChildren(el('div', {class: 'detail'},
        el('div', {class: 'row'}, el('span', {class: 'tag' + (s.status === 'Breaking' || s.hot ? ' hot' : '')}, s.status + (s.hot ? ' · act now' : '')), el('span', {class: 't'}, `${ago(s.t)} ago · ${s.sources} sources`)),
        el('h3', {}, s.title),
        el('p', {}, s.ai.map(([t, n]) => [t, el('sup', {class: 't'}, ` ${n} `)])),
        el('div', {}, el('p', {class: 'lbl', style: {marginBottom: '6px'}}, 'Timeline'),
          el('ul', {class: 'tl'}, s.timeline.map(([t, what, hot]) => el('li', {class: hot ? 'hot' : ''}, el('span', {class: 't'}, t), el('span', {}, what))))),
        el('div', {}, el('p', {class: 'lbl', style: {marginBottom: '6px'}}, 'Sources'),
          el('ul', {class: 'tl'}, s.list.map((x, i) => el('li', {}, el('span', {class: 't'}, String(i + 1)), el('span', {}, x.name, el('span', {class: 'mute'}, ` · ${x.tier}`)))))),
        s.link ? el('div', {}, el('a', {class: 'btn solid', href: `/${s.link}/`}, `Open in ${CL.PILLARS[s.link]}`)) : null));
    }

    function render() {
      const rows = stories.filter(s => f.matches(s, ['title', 'summary', 'topic']));
      f.setCount(rows.length, stories.length, 'stories');
      if (!rows.some(s => s.id === sel)) sel = rows[0]?.id;
      document.getElementById('list').replaceChildren(...(rows.length ? rows.map(s => el('li', {}, el('button', {type: 'button', class: 'item', 'aria-pressed': String(s.id === sel), onclick: () => { sel = s.id; render(); }},
        el('span', {class: 'dot' + (s.hot ? ' hot' : '')}),
        el('span', {}, el('b', {}, s.title), el('div', {class: 'mute'}, `${s.status} · ${s.topic} · ${s.region} · ${s.sources} sources`)),
        el('span', {class: 't'}, ago(s.t))))) : [el('li', {class: 'empty'}, 'No stories match.')]));
      detail(rows.find(s => s.id === sel));
    }
    render();
  }).catch(e => { console.error(e); document.querySelector('.count').textContent = 'Could not load news.'; });
})();
