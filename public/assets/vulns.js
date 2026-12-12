// Cyber Live: Vulnerabilities pillar. Ranked board with filters, Patch Tuesday and class panels, and the full vulnerability page.
(() => {
  const root = document.getElementById('vulns');
  if (!root || !window.CL) return;
  const {el, load, filterBar, mini, bars, ago} = CL;
  const TIER = {act: 'Act now', likely: 'Likely next', watch: 'Watch'};
  const ORDER = {act: 0, likely: 1, watch: 2};
  const HOTBADGE = /Exploited|Ransomware|Zero-day|Mass/;
  const $ = s => document.querySelector(s);
  const tierPill = (t, big) => el('span', {class: 'v-tier ' + t + (big ? ' big' : '')}, TIER[t].toUpperCase());
  const watchText = v => v.watchlist.length ? `${v.watchlist.length} of your client${v.watchlist.length === 1 ? '' : 's'}` : 'No watchlist match';
  const detailUrl = v => '/vulnerabilities/cve/?id=' + encodeURIComponent(v.id);
  const uniq = (items, k) => [...new Set(items.map(i => i[k]))].sort().map(v => ({value: v, label: v}));

  function common(data) {
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
  }

  // ---------- board ----------
  function board(data) {
    const items = [...data.items].sort((a, b) => ORDER[a.tier] - ORDER[b.tier] || b.score - a.score)
      .map(i => ({...i, flags: [i.kev ? 'In CISA KEV' : null, i.ransomware ? 'Ransomware use' : null, i.watchlist.length ? 'On my watchlist' : null, i.fix.status === 'Patch available' ? 'Patch available' : 'No patch yet'].filter(Boolean)}));
    const count = t => items.filter(i => i.tier === t).length;
    $('[data-counts]').textContent = `${count('act')} act now · ${count('likely')} likely next · updated ${CL.hhmm(data.updated)}`;
    const state = {open: items[0]?.id ?? null};
    const list = document.getElementById('v-list');

    const card = v => el('div', {class: 'v-card', id: 'card-' + v.id, hidden: state.open !== v.id},
      el('p', {class: 'v-verdict'}, v.verdict),
      el('div', {class: 'v-facts3'},
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Exploited'), el('b', {}, v.exploited.value), el('span', {}, v.exploited.sources)),
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Affects'), el('b', {}, v.affects.value), el('span', {}, watchText(v))),
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Fix'), el('b', {}, v.fix.short), el('span', {}, v.fix.sub))),
      el('div', {class: 'v-btns'},
        el('a', {class: 'pill-btn solid', href: detailUrl(v)}, 'Open full page'),
        el('button', {type: 'button', class: 'pill-btn'}, 'Share to Teams'),
        el('button', {type: 'button', class: 'pill-btn', style: {border: 0, color: 'var(--mute)'}}, 'Mark handled')));

    const row = v => {
      const open = state.open === v.id;
      return el('li', {},
        el('button', {type: 'button', class: 'v-row', 'aria-expanded': String(open), 'aria-controls': 'card-' + v.id,
          onclick: () => { state.open = open ? null : v.id; render(); document.querySelector(`[aria-controls="card-${CSS.escape(v.id)}"]`)?.focus(); }},
          tierPill(v.tier),
          el('span', {class: 'v-name'}, el('b', {}, `${v.vendor} ${v.product}`), el('span', {}, `${v.flaw} · ${v.id}`)),
          el('span', {class: 'v-badges'}, v.badges.slice(0, 3).map(b => el('span', {class: 'v-badge' + (HOTBADGE.test(b) ? ' hot' : '')}, b))),
          el('span', {class: 'v-fixcell'}, v.fix.status),
          el('span', {class: 'v-seen'}, `${open ? '▾' : '▸'} ${ago(v.seen).replace(' ago', '')}`)),
        card(v));
    };

    const fb = filterBar(document.getElementById('v-filters'), {
      items,
      groups: [
        {key: 'tier', label: 'Tier', options: [{value: 'act', label: 'Act now', hot: true}, {value: 'likely', label: 'Likely next'}, {value: 'watch', label: 'Watch'}]},
        {key: 'exposure', label: 'Exposure', options: uniq(items, 'exposure')},
        {key: 'flags', label: 'Show only', multi: true, options: ['In CISA KEV', 'Ransomware use', 'No patch yet', 'On my watchlist'].map(v => ({value: v, label: v}))},
      ],
      search: 'Search vendor, product or CVE',
      onChange: render,
    });
    // product class and type live in the side panel and as a dropdown so the bar stays one row
    let cls = '';
    const clsSel = el('select', {class: 'fsel', 'aria-label': 'Product class', onchange: e => { cls = e.target.value; render(); }},
      el('option', {value: ''}, 'All product classes'), uniq(items, 'class').map(o => el('option', {value: o.value}, o.value)));
    document.getElementById('v-filters').firstChild.before(el('div', {class: 'fgroup'}, el('span', {class: 'lbl'}, 'Product class'), clsSel));

    function render() {
      const rows = items.filter(i => fb.matches(i, ['vendor', 'product', 'id', 'flaw', 'type']) && (!cls || i.class === cls));
      fb.setCount(rows.length, items.length, 'vulnerabilities');
      list.replaceChildren(...(rows.length ? rows.map(row) : [el('li', {class: 'empty'}, 'Nothing matches these filters.')]));
    }
    render();

    // Patch Tuesday
    const pt = data.patchTuesday;
    document.getElementById('pt').replaceChildren(
      el('div', {class: 'panel-head', style: {marginBottom: 0}}, el('h2', {class: 'lbl', id: 'pt-h'}, 'Patch Tuesday'), el('span', {class: 'lbl'}, pt.month)),
      el('div', {class: 'pt-big'}, pt.total), el('div', {class: 'mute', style: {fontSize: '14px'}}, 'fixes from Microsoft this month'),
      el('div', {class: 'pt-grid'}, el('div', {}, el('b', {}, pt.zeroDays), el('span', {}, 'zero-days')), el('div', {}, el('b', {}, pt.exploited), el('span', {}, 'exploited')), el('div', {}, el('b', {}, new Date(pt.date).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'})), el('span', {}, 'released'))),
      el('p', {class: 'mute', style: {margin: '16px 0 0', fontSize: '13px'}}, pt.note));

    // by class, filterable by tier
    const drawCls = t => {
      const c = {};
      items.filter(i => !t || i.tier === t).forEach(i => { c[i.class] = c[i.class] || {n: 0, hot: false}; c[i.class].n++; if (i.tier === 'act') c[i.class].hot = true; });
      bars(document.getElementById('cls'), Object.entries(c).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => ({label: k, value: v.n, hot: v.hot, tip: `<b>${CL.esc(k)}</b>${v.n} vulnerabilit${v.n === 1 ? 'y' : 'ies'}${v.hot ? '<br>Includes act-now items' : ''}`})));
    };
    mini(document.getElementById('cls-f'), [['', 'All'], ['act', 'Act now'], ['likely', 'Likely']], '', drawCls, 'Filter classes by tier');
    drawCls('');
    document.getElementById('cls').append(el('div', {class: 'legend'}, el('span', {}, el('i', {class: 'hot'}), 'Has act-now items'), el('span', {}, el('i'), 'Other')));

    // changes today
    document.getElementById('vfeed').replaceChildren(...(data.feed || []).map(f => el('li', {}, el('time', {}, f.time), el('div', {}, el('div', {class: 'row', style: {gap: '8px'}}, el('span', {class: 'dot' + (f.hot ? ' hot' : ''), 'aria-hidden': 'true'}), el('span', {class: 'lbl', style: {fontSize: '10px'}}, f.hot ? 'Act now' : 'Update')), el('p', {}, f.text)))));
  }

  // ---------- full page ----------
  function detail(data) {
    const id = new URLSearchParams(location.search).get('id');
    const v = data.items.find(i => i.id === id) || (!id && data.items[0]);
    const status = $('[data-status]');
    if (!v) { status.textContent = 'We could not find that vulnerability.'; return; }
    document.title = `Cyber Live · ${v.vendor} ${v.product} · ${v.id}`;
    $('[data-d-tier]').replaceWith(tierPill(v.tier, true));
    $('[data-d-meta]').textContent = `${v.id} · ${v.vendor} ${v.product} · updated ${ago(v.seen)}`;
    $('[data-d-title]').textContent = v.title;
    $('[data-d-verdict]').textContent = v.verdict;
    $('[data-d-summary]').textContent = v.summary;
    $('[data-d-summary-src]').textContent = `AI summary from ${v.summarySources}.`;
    $('[data-d-steps]').replaceChildren(...v.fix.steps.map(s => el('li', {}, s)));
    $('[data-d-versions]').replaceChildren(...v.versions.map(r => el('tr', {}, ...r.map(c => el('td', {}, c)))));
    $('[data-d-timeline]').replaceChildren(...v.timeline.map(([d, what, src]) => el('li', {class: /exploit|KEV|Ransomware|wild|NCSC/i.test(what) && !/code|Proof/i.test(what) ? 'hot' : ''}, el('time', {}, d), el('span', {}, el('b', {}, what), ` · ${src}`))));
    $('[data-d-speed]').textContent = v.speed;
    const rel = [];
    if (v.related.news) rel.push(el('a', {href: '/news/'}, el('b', {}, `${v.related.news} news ${v.related.news === 1 ? 'story' : 'stories'}`), el('span', {}, 'News')));
    if (v.related.ransomware) rel.push(el('a', {href: '/ransomware/'}, el('b', {}, `${v.related.ransomware} ransomware group`), el('span', {}, 'Ransomware')));
    if (v.related.trend) rel.push(el('a', {href: '/trends/'}, el('b', {}, v.related.trend), el('span', {}, 'Trends')));
    $('[data-d-related]').replaceChildren(...(rel.length ? rel : [el('p', {class: 'v-small'}, 'Nothing linked yet.')]));
    const facts = [
      ['Exploited', v.exploited.value], ['Ransomware', v.ransomware ? 'Known use' : 'Not known'],
      ['Severity', `${v.cvss.severity} · CVSS ${v.cvss.score}`], ['Likelihood', `${Math.round(v.epss.p * 100)}% · EPSS, ${v.epss.trend}`],
      ['Exposure', v.exposure], ['Type', v.type], ['Product class', v.class], ['Confidence', v.confidence],
      ['KEV due date', v.kev ? v.kev.due : 'Not in KEV'], ['Cyber Live score', `${v.score} / 100`]];
    $('[data-d-facts]').replaceChildren(...facts.map(([k, val]) => el('div', {}, el('dt', {}, k), el('dd', {}, val))));
    $('[data-d-watch]').textContent = v.watchlist.length ? `Affects ${watchText(v)}` : 'No watchlist match';
    $('[data-d-watch-sub]').textContent = v.watchlist.length ? `${v.watchlist.join(', ')} run this product.` : 'Add products to your watchlist to see client matches.';
    const src = [['CISA KEV catalogue', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'], ['VulnCheck KEV', 'https://www.vulncheck.com/kev'], ['FIRST EPSS', 'https://www.first.org/epss/'], ['CVE record', 'https://www.cve.org/'], ['Vendor advisory', null]];
    $('[data-d-sources]').replaceChildren(...src.map(([n, u]) => el('li', {}, u ? el('a', {href: u, target: '_blank', rel: 'noopener'}, n + ' ↗') : el('span', {class: 'mute'}, n + ' (link when live)'))));
    status.remove();
    $('.v-detail').hidden = false;
  }

  load('/data/vulnerabilities.json').then(data => { common(data); (root.dataset.view === 'detail' ? detail : board)(data); })
    .catch(e => { console.error(e); const s = $('[data-status]') || $('[data-counts]'); if (s) s.textContent = 'Could not load vulnerability data.'; });
})();
