// Cyber Live: News pillar. Story clusters with filters, expandable cited summaries, saved dashboards and a topic breakdown.
(() => {
  const host = document.getElementById('news');
  if (!host || !window.CL) return;
  const {el, load, filterBar, mini, bars, ago, esc} = CL;
  const STATUS = {Breaking: 's-hot', Developing: 's-solid', Confirmed: 's-solid', Disputed: '', Quiet: 's-mute'};
  const uniq = (items, f) => [...new Set(items.flatMap(f))].sort().map(v => ({value: v, label: v}));
  const within = (iso, h) => Date.now() - new Date(iso) <= h * 3600e3;

  load('/data/news.json').then(data => {
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    // sample data is pinned to a fixed time: shift it so "minutes ago" reads as live
    const shift = Date.now() - new Date(data.updated);
    const stories = data.stories.map(s => ({...s, updated: new Date(new Date(s.updated).getTime() + shift).toISOString(), priority: s.hot ? 'act' : 'other',
      when: within(new Date(new Date(s.updated).getTime() + shift), 1) ? ['1h', '24h', '7d'] : within(new Date(new Date(s.updated).getTime() + shift), 24) ? ['24h', '7d'] : ['7d'],
      tierList: [...new Set(s.list.map(x => x.tier))]}));
    document.querySelector('[data-counts]').textContent = `${stories.length} stories from ${data.articlesToday} articles · updated ${CL.hhmm(new Date(new Date(data.updated).getTime() + shift))}`;
    const open = new Set([stories[0].id]);
    const list = document.getElementById('stories');

    const fb = filterBar(document.getElementById('news-f'), {
      items: stories,
      groups: [
        {key: 'priority', label: 'Priority', options: [{value: 'act', label: 'Act now', hot: true}]},
        {key: 'status', label: 'Status', options: Object.keys(STATUS).map(v => ({value: v, label: v}))},
        {key: 'topic', label: 'Topic', multi: true, options: uniq(stories, s => [s.topic])},
        {key: 'region', label: 'Region', options: uniq(stories, s => [s.region])},
        {key: 'sectors', label: 'Sector', select: true, all: 'All sectors', options: uniq(stories, s => s.sectors)},
        {key: 'when', label: 'Updated', nocount: true, options: [{value: '1h', label: 'Last hour'}, {value: '24h', label: '24 hours'}, {value: '7d', label: '7 days'}]},
      ],
      search: 'Search stories',
      onChange: () => { dashSel = null; drawDash(); render(); },
    });

    const story = s => {
      const isOpen = open.has(s.id);
      return el('li', {class: 'story'},
        el('div', {style: {display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '4px'}}, el('span', {class: 'status ' + STATUS[s.status]}, s.status), s.hot ? el('span', {class: 'status s-hot'}, 'Act now') : null),
        el('div', {},
          el('h3', {}, el('button', {type: 'button', 'aria-expanded': String(isOpen), 'aria-controls': 'more-' + s.id, onclick: () => { isOpen ? open.delete(s.id) : open.add(s.id); render(); document.querySelector(`[aria-controls="more-${s.id}"]`)?.focus(); }}, s.title)),
          el('p', {class: 'sum'}, s.summary),
          el('div', {class: 'meta'}, el('span', {}, `${s.sources} sources`), el('span', {}, s.topic), el('span', {}, s.region), el('span', {}, s.sectors.join(', ')))),
        el('span', {class: 'when'}, ago(s.updated)),
        isOpen ? el('div', {class: 'more', id: 'more-' + s.id},
          el('div', {}, el('h4', {class: 'lbl', style: {marginBottom: '8px'}}, 'Summary · AI, cited'),
            el('p', {class: 'ai'}, s.ai.map(([t, n]) => [t, el('sup', {}, ` [${n}] `)]))),
          el('div', {}, el('h4', {class: 'lbl', style: {marginBottom: '10px'}}, 'Timeline'),
            el('ol', {class: 'tl'}, s.timeline.map(([t, what, hot]) => el('li', {class: hot ? 'hot' : ''}, el('time', {}, t), el('span', {}, what))))),
          el('div', {}, el('h4', {class: 'lbl', style: {marginBottom: '10px'}}, 'Sources'),
            el('div', {class: 'srcs'}, s.list.map((x, i) => el('span', {class: 'chip' + (x.tier === 'Official' ? ' solid' : '')}, `[${i + 1}] ${x.name} · ${x.tier}`)))),
          el('div', {class: 'row'},
            s.link ? el('a', {class: 'pill-btn solid', href: `/${s.link}/`}, `Open in ${CL.PILLARS[s.link]}`) : null,
            el('button', {type: 'button', class: 'pill-btn'}, 'Follow this story'),
            el('button', {type: 'button', class: 'pill-btn'}, 'Share to Teams'))) : null);
    };

    function render() {
      const rows = stories.filter(s => fb.matches(s, ['title', 'summary', 'topic', s => s.list.map(x => x.name).join(' ')]));
      fb.setCount(rows.length, stories.length, 'stories');
      list.replaceChildren(...(rows.length ? rows.map(story) : [el('li', {class: 'empty'}, 'No stories match these filters.')]));
    }

    // saved dashboards = saved filter sets
    let dashSel = 0;
    const dashes = document.getElementById('dashes');
    const drawDash = () => dashes.replaceChildren(...data.dashboards.map((d, i) => {
      const f = d.filters, n = stories.filter(s => (!f.region || s.region === f.region) && (!f.hot || s.hot) && (!f.topic || f.topic.includes(s.topic)) && (!f.sector || s.sectors.includes(f.sector))).length;
      return el('button', {type: 'button', 'aria-pressed': String(dashSel === i), onclick: () => {
        fb.set({region: f.region, priority: f.hot ? 'act' : '', topic: f.topic, sectors: f.sector});
        dashSel = i; drawDash();
      }}, el('span', {}, d.name), el('span', {class: 'mono', style: {fontSize: '12px', opacity: .7}}, String(n)));
    }));
    drawDash();
    render();

    // topics panel with its own region filter
    const drawTopics = r => {
      const c = {};
      stories.filter(s => !r || s.region === r).forEach(s => { c[s.topic] = c[s.topic] || {n: 0, hot: 0}; c[s.topic].n++; if (s.hot) c[s.topic].hot++; });
      bars(document.getElementById('topics'), Object.entries(c).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({label: k, value: v.n, hot: v.hot > 0, tip: `<b>${esc(k)}</b>${v.n} stor${v.n === 1 ? 'y' : 'ies'}${v.hot ? `<br>${v.hot} to act on` : ''}`})));
    };
    mini(document.getElementById('topics-f'), [['', 'All'], ['UK', 'UK']], '', drawTopics, 'Filter topics by region');
    drawTopics('');

    document.getElementById('tiers').replaceChildren(...data.tiers.map(([t, d], i) => el('li', {style: {padding: '10px 0', display: 'grid', gridTemplateColumns: '118px 1fr', gap: '10px'}}, el('span', {class: 'lbl', style: {color: 'var(--ink)', paddingTop: '3px'}}, `${i + 1} · ${t}`), el('span', {class: 'mute'}, d))));
  }).catch(e => { console.error(e); document.querySelector('[data-counts]').textContent = 'Could not load news.'; });
})();
