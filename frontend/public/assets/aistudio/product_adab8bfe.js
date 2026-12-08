// One product: gauge, charts, reviews and recommendations
Pages.product = (el, id) => {
  const { esc, score } = UI, data = Store.getData(), p = UI.product(id);
  if (!p) { el.innerHTML = '<p class="state">Product not found. <a href="#/products">See all products</a></p>'; return; }
  const reviews = UI.reviewsOf(p.id), s = Scoring.summary(reviews);
  const recs = Scoring.recommend(p, data.products, data.reviews);

  el.innerHTML = `<p><a href="#/products">← Products</a></p>
    <div class="grid g2">
      <div class="product"><img src="${UI.image(p)}" alt="Drawing of ${esc(p.name)}" class="photo-tile" style="max-width:420px">
        <button class="heart" data-save="${esc(p.id)}" aria-pressed="${Store.saved().includes(p.id)}" aria-label="Save product">${UI.HEART}</button></div>
      <div><h1>${esc(p.name)}</h1><p>${esc(p.description)}</p>
        <p class="muted">${esc(UI.categoryName(p.category))}${p.price ? ' · $' + Number(p.price).toFixed(2) : ''} · ${s.count} reviews</p>
        <div class="grid g2"><div class="card"><div class="muted">TrueScore (estimate)</div><div class="big">${s.enough ? score(s.trueScore) : '—'}</div></div>
        <div class="card"><div class="muted">Unweighted score</div><div class="big">${s.enough ? score(s.unweighted) : '—'}</div></div></div>
        ${s.enough ? '' : `<p class="error">Not enough reviews. At least ${Scoring.MIN_REVIEWS} are needed for a score.</p>`}</div>
    </div>
    <div class="grid g3 section" id="charts"></div>
    <section class="card"><h2>Reviews</h2>${UI.tag()}
      <div class="row"><label>Risk<select id="risk"><option value="">All</option><option>Low</option><option>Medium</option><option>High</option></select></label>
        <label>Sentiment<select id="sent"><option value="">All</option>${data.sentimentClasses.map(c => `<option>${esc(c)}</option>`).join('')}</select></label></div>
      <ul class="list" id="reviews"></ul></section>
    <section class="section"><h2>Recommendations</h2>
      <p class="muted">Same category, higher TrueScore, ordered by shared words in name and description (TF-IDF).</p>
      <div class="grid g3" id="recs">${recs.length ? recs.map(r => `<div>${UI.productCard(r.product)}
        <p class="small">TrueScore ${score(r.score)} compared with ${score(r.own)}. Text similarity ${(100 * r.value).toFixed(0)}%${r.shared.length ? ' (shared words: ' + esc(r.shared.slice(0, 4).join(', ')) + ')' : ''}.</p></div>`).join('')
        : `<p class="state">${s.enough ? 'No product in this category has a higher TrueScore.' : 'This product needs more reviews before we can recommend alternatives.'}</p>`}</div></section>`;
  UI.bindHearts(el);

  const charts = el.querySelector('#charts'), file = 'product_' + p.id;
  if (s.enough && s.trueScore !== null) {
    const value = +s.trueScore.toFixed(1);
    Charts.card(charts, {
      title: 'TrueScore gauge', file: file + '_gauge', type: 'doughnut', height: 200,
      takeaway: `The weighted score is ${score(s.trueScore)} out of 100.`,
      labels: ['TrueScore', 'Remaining to 100'], head: ['Measure', 'Score (0-100)'],
      rows: [['TrueScore', value], ['Unweighted', s.unweighted.toFixed(1)]],
      datasets: [{ label: 'Score', data: [value, +(100 - value).toFixed(1)], colors: [Charts.COLORS.trueScore, '#e1e5e9'] }],
      options: { circumference: 180, rotation: -90, cutout: '68%' }
    });
  }
  if (reviews.length) {
    const classes = data.sentimentClasses, sent = classes.map(c => reviews.filter(r => r.sentiment === c).length);
    Charts.card(charts, {
      title: 'Sentiment of reviews', file: file + '_sentiment', xTitle: 'Sentiment', yTitle: 'Reviews (count)', height: 200,
      takeaway: `${s.positiveShare.toFixed(0)}% of reviews are positive.`,
      labels: classes, datasets: [{ label: 'Reviews', data: sent, colors: classes.map(c => Charts.COLORS[c]) }]
    });
    const levels = ['Low', 'Medium', 'High'], risk = levels.map(l => reviews.filter(r => Scoring.riskLevel(Scoring.fakeRisk(r.fakeProbability)) === l).length);
    Charts.card(charts, {
      title: 'Fake-risk levels', file: file + '_risk', xTitle: 'Risk level', yTitle: 'Reviews (count)', height: 200,
      takeaway: `${s.highShare.toFixed(0)}% of reviews are high risk.`,
      labels: levels, datasets: [{ label: 'Reviews', data: risk, colors: levels.map(l => Charts.COLORS[l]) }]
    });
  }

  function drawReviews() {
    const risk = el.querySelector('#risk').value, sent = el.querySelector('#sent').value;
    const list = reviews.filter(r => (!risk || Scoring.riskLevel(Scoring.fakeRisk(r.fakeProbability)) === risk) && (!sent || r.sentiment === sent))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    el.querySelector('#reviews').innerHTML = list.length ? list.map(r => `<li><span>${esc(r.text)}<br>
      <span class="small muted">${r.rating ? esc(r.rating) + '/5 · ' : ''}${esc(r.date || 'No date')} · ${esc(r.sentiment)} (${esc(r.positivity)}) · Review Trust ${Scoring.reviewTrust(Scoring.fakeRisk(r.fakeProbability))}</span></span>
      <span>${UI.badge(r.fakeProbability)}</span></li>`).join('') : '<li class="muted">No reviews match these filters.</li>';
  }
  el.querySelector('#risk').onchange = el.querySelector('#sent').onchange = drawReviews;
  drawReviews();
};
