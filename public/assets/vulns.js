// Cyber Live: Vulnerabilities. Ranked list with a verdict pane, Patch Tuesday, and the full vulnerability page.
(() => {
  if (document.body.dataset.pillar !== 'vulnerabilities' || !window.CL) return;
  const {el, load, dropdowns, ago, sample} = CL;
  const TIER = {act: 'ACT NOW', likely: 'LIKELY NEXT', watch: 'WATCH'};
  const ORDER = {act: 0, likely: 1, watch: 2};
  const pill = t => el('span', {class: 'pill ' + t}, TIER[t]);
  const uniq = (items, k) => [...new Set(items.map(i => i[k]))].sort().map(v => ({value: v, label: v}));
  const url = v => '/vulnerabilities/cve/?id=' + encodeURIComponent(v.id);
  const clients = v => v.watchlist.length ? `${v.watchlist.length} of your clients` : 'No watchlist match';
  const isDetail = location.pathname.includes('/cve/');

  function board(data) {
    const items = [...data.items].sort((a, b) => ORDER[a.tier] - ORDER[b.tier] || b.score - a.score)
      .map(i => ({...i, flags: [i.kev ? 'kev' : null, i.ransomware ? 'ransom' : null, i.fix.status === 'Patch available' ? null : 'nopatch', i.watchlist.length ? 'watch' : null].filter(Boolean)}));
    let sel = items[0]?.id;
    const f = dropdowns(document.querySelector('.filters'), {
      items,
      groups: [
        {key: 'tier', label: 'Tier', all: 'All tiers', options: [{value: 'act', label: 'Act now'}, {value: 'likely', label: 'Likely next'}, {value: 'watch', label: 'Watch'}]},
        {key: 'exposure', label: 'Exposure', all: 'All exposure', options: uniq(items, 'exposure')},
        {key: 'class', label: 'Product class', all: 'All products', options: uniq(items, 'class')},
        {key: 'flags', label: 'Show only', all: 'Show all', options: [{value: 'kev', label: 'In CISA KEV'}, {value: 'ransom', label: 'Ransomware use'}, {value: 'nopatch', label: 'No patch yet'}, {value: 'watch', label: 'On my watchlist'}]},
      ],
      search: 'Search vendor, product, CVE',
      onChange: render,
    });

    function detail(v) {
      const d = document.getElementById('detail');
      if (!v) { d.replaceChildren(el('p', {class: 'empty'}, 'Pick a vulnerability.')); return; }
      d.replaceChildren(el('div', {class: 'detail'},
        el('div', {class: 'row'}, pill(v.tier), el('span', {class: 't'}, `${v.id} · ${ago(v.seen)} ago`)),
        el('h3', {}, v.verdict),
        el('div', {class: 'kv'},
          el('div', {}, el('span', {class: 'lbl'}, 'Exploited'), el('b', {}, v.exploited.value), el('span', {class: 'mute'}, v.exploited.sources)),
          el('div', {}, el('span', {class: 'lbl'}, 'Affects'), el('b', {}, v.affects.value), el('span', {class: 'mute'}, clients(v))),
          el('div', {}, el('span', {class: 'lbl'}, 'Fix'), el('b', {}, v.fix.short), el('span', {class: 'mute'}, v.fix.sub))),
        el('p', {class: 'mute'}, v.summary),
        el('div', {class: 'row'}, el('a', {class: 'btn solid', href: url(v)}, 'Open full page'), el('button', {type: 'button', class: 'btn'}, 'Share to Teams'))));
    }

    function render() {
      const rows = items.filter(i => f.matches(i, ['vendor', 'product', 'id', 'flaw']));
      f.setCount(rows.length, items.length, 'vulnerabilities');
      if (!rows.some(i => i.id === sel)) sel = rows[0]?.id;
      document.getElementById('list').replaceChildren(...(rows.length ? rows.map(v => el('li', {}, el('button', {type: 'button', class: 'item', 'aria-pressed': String(v.id === sel), onclick: () => { sel = v.id; render(); }},
        pill(v.tier),
        el('span', {}, el('b', {}, `${v.vendor} ${v.product}`), el('div', {class: 'mute'}, `${v.flaw} · ${v.badges.slice(0, 2).join(' · ')} · ${v.fix.status}`)),
        el('span', {class: 't'}, ago(v.seen))))) : [el('li', {class: 'empty'}, 'Nothing matches.')]));
      detail(rows.find(i => i.id === sel));
    }
    render();

    const pt = data.patchTuesday;
    document.getElementById('pt').replaceChildren(el('div', {class: 'box-b', style: {padding: '10px 14px'}},
      el('div', {class: 'row', style: {justifyContent: 'space-between'}}, el('span', {class: 'lbl'}, `Patch Tuesday · ${pt.month}`), el('span', {class: 't'}, new Date(pt.date).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}))),
      el('div', {class: 'row', style: {gap: '20px', marginTop: '6px'}},
        el('span', {}, el('span', {class: 'num'}, pt.total), ' fixes'), el('span', {}, el('span', {class: 'num'}, pt.zeroDays), ' zero-days'), el('span', {}, el('span', {class: 'num'}, pt.exploited), ' exploited'))));
  }

  function full(data) {
    const id = new URLSearchParams(location.search).get('id');
    const v = data.items.find(i => i.id === id) || data.items[0];
    document.title = `Cyber Live · ${v.vendor} ${v.product} · ${v.id}`;
    document.getElementById('d-title').replaceChildren(`${v.vendor} ${v.product} `, el('span', {class: 't'}, v.id));
    document.querySelector('.filters').replaceChildren(pill(v.tier), el('span', {class: 'mute'}, v.verdict));
    document.querySelector('.count').textContent = `Updated ${ago(v.seen)} ago`;
    const sec = (title, ...kids) => el('div', {}, el('p', {class: 'lbl', style: {marginBottom: '6px'}}, title), ...kids);
    document.getElementById('d-main').replaceChildren(el('div', {class: 'detail'},
      el('h3', {}, v.title),
      el('p', {}, v.summary), el('p', {class: 't'}, `AI summary from ${v.summarySources}`),
      sec('How to fix it', el('ol', {style: {margin: 0, paddingLeft: '18px'}}, v.fix.steps.map(s => el('li', {}, s)))),
      sec('Evidence timeline', el('ul', {class: 'tl'}, v.timeline.map(([d, what, src]) => el('li', {class: /exploit|KEV|Ransomware|wild/i.test(what) && !/Proof/i.test(what) ? 'hot' : ''}, el('span', {class: 't'}, d), el('span', {}, el('b', {}, what), ` · ${src}`)))))));
    const facts = [['Exploited', v.exploited.value], ['Ransomware', v.ransomware ? 'Known use' : 'Not known'], ['Severity', `${v.cvss.severity} · CVSS ${v.cvss.score}`],
      ['Likelihood', `EPSS ${Math.round(v.epss.p * 100)}%, ${v.epss.trend}`], ['Exposure', v.exposure], ['Type', v.type], ['KEV due', v.kev ? v.kev.due : 'Not in KEV'], ['Your clients', v.watchlist.join(', ') || 'None']];
    const src = [['CISA KEV', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'], ['VulnCheck KEV', 'https://www.vulncheck.com/kev'], ['FIRST EPSS', 'https://www.first.org/epss/'], ['CVE record', 'https://www.cve.org/']];
    document.getElementById('d-side').replaceChildren(el('div', {class: 'detail'},
      el('table', {class: 'tbl'}, el('tbody', {}, facts.map(([k, x]) => el('tr', {}, el('td', {class: 'mute'}, k), el('td', {class: 'r'}, el('b', {}, x)))))),
      sec('Affected versions', el('table', {class: 'tbl'}, el('thead', {}, el('tr', {}, el('th', {}, 'Branch'), el('th', {}, 'Affected'), el('th', {}, 'Fixed'))), el('tbody', {}, v.versions.map(r => el('tr', {}, r.map(c => el('td', {}, c))))))),
      sec('Sources', el('div', {class: 'row', style: {flexWrap: 'wrap', gap: '6px 12px'}}, src.map(([n, u]) => el('a', {href: u, target: '_blank', rel: 'noopener'}, n + ' ↗')))),
      el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn solid'}, 'Share to Teams'), el('button', {type: 'button', class: 'btn'}, 'Mark handled'))));
  }

  load('/data/vulnerabilities.json').then(d => { sample(d); (isDetail ? full : board)(d); })
    .catch(e => { console.error(e); document.querySelector('.count').textContent = 'Could not load data.'; });
})();
