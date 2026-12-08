// Live review tester (word and punctuation rules, not a model)
Pages.test = el => {
  const { esc } = UI, NOTE = 'Demo rules, not a model';
  el.innerHTML = `<h1>Test a review</h1><p>${UI.tag(NOTE)}</p>
    <p class="muted">Simple word and punctuation rules give an estimate. They cannot prove a review is fake or real. English only.</p>
    <form class="card form" id="form"><label for="text">Review text</label>
      <textarea id="text" placeholder="Paste or type a review"></textarea>
      <div class="row"><button class="btn">Check review</button>
        <button type="button" class="btn ghost small" data-example="BEST blender EVER!!! Amazing amazing, buy now!!!">Try a hype example</button>
        <button type="button" class="btn ghost small" data-example="The lid cracked after two weeks and it was disappointing. Support was slow.">Try a complaint</button></div></form>
    <div id="out" class="stack section" aria-live="polite"></div>`;
  const out = el.querySelector('#out'), input = el.querySelector('#text');
  el.querySelectorAll('[data-example]').forEach(b => b.onclick = () => { input.value = b.dataset.example; run(); });
  el.querySelector('#form').onsubmit = e => { e.preventDefault(); run(); };

  // Wrap matched words in <mark>, escaping everything
  function highlight(text, marks) {
    const types = new Map(marks.map(m => [m.term.toLowerCase(), m.type]));
    marks.filter(m => m.type === 'fake').forEach(m => types.set(m.term.toLowerCase(), 'fake'));
    if (!types.size) return esc(text);
    const safe = [...types.keys()].sort((a, b) => b.length - a.length).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp('(?<![a-z0-9])(' + safe.join('|') + ')(?![a-z0-9])', 'gi');
    const title = { fake: 'raises fake risk', pos: 'positive word', neg: 'negative word' };
    return text.split(pattern).map((part, i) => {
      const type = i % 2 && types.get(part.toLowerCase());
      return type ? `<mark class="${type}" title="${title[type]}">${esc(part)}</mark>` : esc(part);
    }).join('');
  }

  function run() {
    Charts.destroyAll();
    const text = input.value, r = Scoring.analyseText(text);
    if (r.problem) { out.innerHTML = `<div class="card error">${esc(r.problem)}</div>`; return; }
    out.innerHTML = `<div class="grid g3">
        <div class="card"><div class="muted">Sentiment</div><div class="big" style="font-size:2rem">${r.sentiment}</div>positivity ${r.positivity} / 100</div>
        <div class="card"><div class="muted">Fake Risk</div><div class="big">${r.risk}</div><span class="badge ${r.level.toLowerCase()}">${r.level} risk</span></div>
        <div class="card"><div class="muted">Review Trust</div><div class="big">${r.trust}</div>100 − Fake Risk</div></div>
      <div class="card"><h3>Highlighted words</h3><p class="quote">${highlight(text.slice(0, 5000), r.marks)}</p>
        <p class="small muted"><mark class="fake">raises fake risk (solid)</mark> <mark class="pos">positive (dotted)</mark> <mark class="neg">negative (dashed)</mark></p>
        ${r.note ? `<p class="error">${esc(r.note)}</p>` : ''}</div><div id="why"></div>`;
    const effects = [{ label: 'Starting value', points: r.base }, ...r.effects];
    Charts.card(out.querySelector('#why'), {
      title: 'What affected the Fake Risk', note: NOTE, file: 'tester_effects', horizontal: true, xTitle: 'Points added or removed', yTitle: 'Rule',
      height: effects.length * 38 + 80, takeaway: r.effects.length ? `${r.effects.length} rule(s) changed the starting value of ${r.base}.` : `No rule matched, so the risk stays at ${r.base}.`,
      labels: effects.map(e => e.label), datasets: [{ label: 'Points', data: effects.map(e => e.points), color: Charts.COLORS.neutralBar }]
    });
    Store.addHistory({ text: text.slice(0, 500), risk: r.risk, sentiment: r.sentiment, when: new Date().toISOString().slice(0, 10) });
    if (!Store.user()) out.insertAdjacentHTML('beforeend', '<p class="muted"><a href="#/login">Log in</a> to keep a history of your tests.</p>');
  }
};
