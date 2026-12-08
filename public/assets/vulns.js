// Cyber Live: Vulnerabilities pillar. Renders the ranked board and the full vulnerability page from /data/vulnerabilities.json.
(() => {
  const root = document.getElementById('vulns');
  if (!root) return;
  const TIER = {act: 'Act now', likely: 'Likely next', watch: 'Watch'};
  const ORDER = {act: 0, likely: 1, watch: 2};
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== '') n.append(k);
    return n;
  };
  const $ = s => root.querySelector(s);
  const tierPill = t => el('span', {class: 'v-tier ' + t}, TIER[t]);
  const ago = iso => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
    if (m < 60) return m + ' min';
    if (m < 60 * 24) return Math.round(m / 60) + ' h';
    return Math.round(m / 1440) + ' d';
  };
  const watchText = v => v.watchlist.length ? `${v.watchlist.length} of your client${v.watchlist.length === 1 ? '' : 's'}` : 'No watchlist match';
  const detailUrl = v => '/vulnerabilities/cve/?id=' + encodeURIComponent(v.id);

  async function load() {
    const res = await fetch('/data/vulnerabilities.json', {cache: 'no-store'});
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }

  function common(data) {
    if (data.sample) document.querySelectorAll('[data-sample]').forEach(n => n.hidden = false);
    document.querySelectorAll('[data-updated]').forEach(n => n.textContent = new Date(data.updated).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'}));
  }

  // ---------- board ----------
  function board(data) {
    const items = [...data.items].sort((a, b) => ORDER[a.tier] - ORDER[b.tier] || b.score - a.score);
    const count = t => items.filter(i => i.tier === t).length;
    $('[data-counts]').textContent = `${count('act')} to act on now, ${count('likely')} likely next, ${count('watch')} to watch. Ranked by evidence of exploitation, not severity alone.`;
    const state = {tier: 'all', exposed: false, open: null};
    const list = document.getElementById('v-list');

    const card = v => el('div', {class: 'v-card', id: 'card-' + v.id, hidden: state.open !== v.id},
      el('p', {class: 'v-verdict'}, v.verdict),
      el('div', {class: 'v-facts3'},
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Exploited'), el('b', {}, v.exploited.value), el('span', {}, v.exploited.sources)),
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Affects'), el('b', {}, v.affects.value), el('span', {}, watchText(v))),
        el('div', {class: 'v-fact'}, el('span', {class: 'lbl'}, 'Fix'), el('b', {}, v.fix.short), el('span', {}, v.fix.sub))),
      el('div', {class: 'v-btns'},
        el('a', {class: 'v-btn primary', href: detailUrl(v)}, 'Open full page'),
        el('button', {type: 'button', class: 'v-btn', disabled: true}, 'Share to Teams ', el('span', {class: 'lbl'}, 'Soon')),
        el('button', {type: 'button', class: 'v-btn', disabled: true}, 'Mark handled ', el('span', {class: 'lbl'}, 'Soon'))));

    const row = v => {
      const open = state.open === v.id;
      return el('li', {},
        el('button', {type: 'button', class: 'v-row', 'aria-expanded': String(open), 'aria-controls': 'card-' + v.id,
          onclick: () => { state.open = open ? null : v.id; render(); document.querySelector(`[aria-controls="card-${CSS.escape(v.id)}"]`)?.focus(); }},
          tierPill(v.tier),
          el('span', {class: 'v-name'}, el('b', {}, `${v.vendor} ${v.product}`), el('span', {}, `${v.flaw} · ${v.id}`)),
          el('span', {class: 'v-badges'}, v.badges.slice(0, 3).map(b => el('span', {class: 'v-badge'}, b))),
          el('span', {class: 'v-fixcell'}, v.fix.status),
          el('span', {class: 'v-seen'}, ago(v.seen), el('span', {class: 'v-chev', 'aria-hidden': 'true'}, '›'))),
        card(v));
    };

    function render() {
      const shown = items.filter(i => (state.tier === 'all' || i.tier === state.tier) && (!state.exposed || i.exposure === 'Internet-facing'));
      list.replaceChildren(...(shown.length ? shown.map(row) : [el('li', {class: 'v-empty'}, 'Nothing matches these filters.')]));
    }

    root.querySelectorAll('.v-filter').forEach(b => b.addEventListener('click', () => {
      state.tier = b.dataset.tier;
      root.querySelectorAll('.v-filter').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    root.querySelector('[data-exposed]').addEventListener('change', e => { state.exposed = e.target.checked; render(); });
    state.open = items[0]?.id ?? null; // first row starts open so the card is visible
    render();

    // Patch Tuesday
    const pt = data.patchTuesday;
    if (pt) {
      $('[data-pt-month]').textContent = pt.month;
      $('[data-pt-zero]').textContent = pt.zeroDays;
      $('[data-pt-exploited]').textContent = pt.exploited;
      $('[data-pt-total]').textContent = pt.total;
      $('[data-pt-note]').textContent = pt.note;
    }
    // live feed
    document.getElementById('feed-list').replaceChildren(...data.feed.map(f => el('li', {},
      el('time', {}, f.time),
      el('div', {}, el('p', {style: 'margin:0'}, el('span', {class: 'dot' + (f.hot ? ' hot' : ''), 'aria-hidden': 'true', style: 'margin-right:8px'}), f.text)))));
  }

  // ---------- full page ----------
  function detail(data) {
    const id = new URLSearchParams(location.search).get('id');
    const v = data.items.find(i => i.id === id) || (!id && data.items[0]);
    const status = $('[data-status]');
    if (!v) { status.textContent = 'We could not find that vulnerability.'; return; }
    document.title = `Cyber Live · ${v.vendor} ${v.product} · ${v.id}`;
    $('[data-d-tier]').replaceWith(tierPill(v.tier));
    $('[data-d-meta]').textContent = `${v.id} · ${v.vendor} ${v.product} · updated ${ago(v.seen)} ago`;
    $('[data-d-title]').textContent = v.title;
    $('[data-d-verdict]').textContent = v.verdict;
    $('[data-d-summary]').textContent = v.summary;
    $('[data-d-summary-src]').textContent = `AI summary from ${v.summarySources}.`;
    $('[data-d-fixstatus]').textContent = v.fix.status;
    $('[data-d-steps]').replaceChildren(...v.fix.steps.map(s => el('li', {}, s)));
    $('[data-d-versions]').replaceChildren(...v.versions.map(r => el('tr', {}, ...r.map(c => el('td', {}, c)))));
    $('[data-d-timeline]').replaceChildren(...v.timeline.map(([d, what, src]) => el('li', {class: /exploit|KEV|Ransomware|wild|NCSC/i.test(what) && !/code|Proof/i.test(what) ? 'hot' : ''}, el('time', {}, d), el('span', {}, el('b', {}, what), ` · ${src}`))));
    $('[data-d-speed]').textContent = v.speed;
    const rel = [];
    if (v.related.news) rel.push(el('a', {href: '/news/'}, el('b', {}, `${v.related.news} news ${v.related.news === 1 ? 'story' : 'stories'}`), el('span', {}, 'News')));
    if (v.related.ransomware) rel.push(el('a', {href: '/ransomware/'}, el('b', {}, `${v.related.ransomware} ransomware group`), el('span', {}, 'Ransomware')));
    if (v.related.trend) rel.push(el('a', {href: '/trends/'}, el('b', {}, v.related.trend), el('span', {}, 'Trends')));
    $('[data-d-related]').replaceChildren(...(rel.length ? rel : [el('p', {class: 'mute v-small'}, 'Nothing linked yet.')]));

    const facts = [
      ['Exploited', v.exploited.value], ['Ransomware', v.ransomware ? 'Known use' : 'Not known'],
      ['Severity', `${v.cvss.severity} · CVSS ${v.cvss.score}`], ['Likelihood', `${Math.round(v.epss.p * 100)}% · EPSS, ${v.epss.trend}`],
      ['Exposure', v.exposure], ['Type', v.type], ['Product class', v.class], ['Confidence', v.confidence],
      ['KEV due date', v.kev ? v.kev.due : 'Not in KEV'], ['Cyber Live score', `${v.score} / 100`]];
    $('[data-d-facts]').replaceChildren(...facts.map(([k, val]) => el('div', {}, el('dt', {}, k), el('dd', {}, val))));
    $('[data-d-watch]').textContent = v.watchlist.length ? `Affects ${watchText(v)}` : 'No watchlist match';
    $('[data-d-watch-sub]').textContent = v.watchlist.length ? `${v.watchlist.join(', ')} run this product.` : 'Add products to your watchlist to see client matches.';
    const src = [['CISA KEV catalogue', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'], ['VulnCheck KEV', 'https://www.vulncheck.com/kev'], ['FIRST EPSS', 'https://www.first.org/epss/'], ['CVE record', 'https://www.cve.org/'], ['Vendor advisory', null]];
    $('[data-d-sources]').replaceChildren(...src.map(([n, u]) => el('li', {}, u ? el('a', {href: u, target: '_blank', rel: 'noopener'}, n + ' ↗') : el('span', {class: 'mute', style: 'font-size:14px'}, n + ' (link when live)'))));
    status.remove();
    $('.v-detail').hidden = false;
  }

  load().then(data => { common(data); (root.dataset.view === 'detail' ? detail : board)(data); })
    .catch(() => { const s = $('[data-status]') || $('[data-counts]'); if (s) s.textContent = 'Could not load vulnerability data.'; });
})();
