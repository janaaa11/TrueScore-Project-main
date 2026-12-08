// Home page
Pages.home = el => {
  const { esc, score } = UI, data = Store.getData();
  const stats = data.products.map(p => ({ p, ...Scoring.summary(UI.reviewsOf(p.id)) })).filter(x => x.enough && x.trueScore !== null);
  // Hero product: the one where weighting changes the score the most
  const hero = [...stats].sort((a, b) => Math.abs(b.trueScore - b.unweighted) - Math.abs(a.trueScore - a.unweighted))[0];
  const top = [...stats].sort((a, b) => b.trueScore - a.trueScore).slice(0, 4);
  const sample = hero ? [...UI.reviewsOf(hero.p.id)].sort((a, b) => b.fakeProbability - a.fakeProbability) : [];
  const shown = [...sample.slice(0, 3), ...sample.slice(-3)];
  const imgs = top.map(x => `<img src="${UI.image(x.p)}" alt="">`);

  el.innerHTML = `
  <div class="hero" style="padding-top:0">
    <div>
      <h1>Read past the noise. <span>Find reviews you can trust.${hero ? ` <img class="pill" src="${UI.image(hero.p)}" alt="">` : ''}</span></h1>
      <p class="muted">TrueScore gives suspicious reviews less weight, then shows you what changed. Scores are estimates.</p>
      <form class="search" id="search" role="search">
        <input name="q" aria-label="Search products" placeholder="Search a product, for example headphones">
        <button class="btn">Search</button>
      </form>
      <div class="chips">${data.categories.map(c => `<a class="btn ghost small" href="#/products/${encodeURIComponent(c.id)}">${esc(c.name)}</a>`).join('')}</div>
    </div>
    ${hero ? `<div class="photo">
      <img src="${UI.image(hero.p)}" alt="Drawing of ${esc(hero.p.name)}">
      <div class="card float">
        <strong>${esc(hero.p.name)}</strong>
        <div class="big" id="heroScore" aria-live="polite">${score(hero.unweighted)}</div>
        <div class="small muted" id="heroNote">Plain average of ${hero.count} reviews</div>
        <div class="switch" role="group" aria-label="Score type">
          <button data-mode="raw" aria-pressed="true">Unweighted</button><button data-mode="true" aria-pressed="false">TrueScore</button>
        </div>
        <div>${UI.tag()}</div>
      </div></div>` : '<p class="state">No product has enough reviews yet.</p>'}
  </div>
  ${hero ? `<section class="card"><h2>Watch suspicious reviews lose weight</h2>
    <p class="muted">Switch to TrueScore above. Reviews with a fake probability of 0.65 or more fade here.</p>
    <ul class="list fade-list" id="heroList">${shown.map(r => `<li class="${Scoring.fakeRisk(r.fakeProbability) >= 65 ? 'suspicious' : ''}"><span>${esc(r.text)}</span>${UI.badge(r.fakeProbability)}</li>`).join('')}</ul>
    <a class="btn ghost" href="#/product/${encodeURIComponent(hero.p.id)}">All reviews of this product →</a></section>` : ''}
  <section class="section"><h2>How it works</h2><div class="grid g3">
    <div class="card"><h3>1. Read each review</h3><p>Every review has a sentiment value (0 to 100) and a fake probability.</p></div>
    <div class="card"><h3>2. Weigh it</h3><p>A review counts as 1 minus its fake probability, so suspicious ones count less.</p></div>
    <div class="card"><h3>3. Compare</h3><p>See the plain average and the TrueScore side by side.</p></div></div></section>
  <section><h2>Top-rated products by TrueScore</h2>${UI.tag()}<div class="grid g4" id="top">${top.map(x => UI.productCard(x.p)).join('')}</div></section>
  <p class="intro">The scores are only the start. <a href="#/analysis">Explore the analysis</a> or <a href="#/models">compare the models</a> behind them.</p>
  <div class="grid g2" id="previews"></div>
  <div class="grid g2 section">
    <div class="card feature"><h3>Explore the analysis</h3><p class="muted">Filters, distributions, rankings and key findings.</p><a class="btn ghost" href="#/analysis">Open Analysis →</a><div class="collage">${imgs.slice(0, 3).join('')}</div></div>
    <div class="card feature"><h3>Compare models</h3><p class="muted">Metrics, confusion matrices, curves and errors.</p><a class="btn ghost" href="#/models">Open Models →</a><div class="collage">${imgs.slice(1, 4).reverse().join('')}</div></div>
  </div>
  <section class="card"><h2>Your recent tests</h2>
    ${Store.history().length ? `<ul class="list">${Store.history().slice(0, 4).map(h => `<li><span>${esc(h.text.slice(0, 120))}</span><span class="small muted">Demo rules · Fake Risk ${esc(h.risk)}</span></li>`).join('')}</ul>`
      : `<p class="muted">${Store.user() ? 'No tests yet.' : 'Log in to keep a history of your tests.'}</p>`}
    <a class="btn ghost" href="#/test">Test a review →</a></section>`;

  el.querySelector('#search').onsubmit = e => {
    e.preventDefault();
    sessionSearch = e.target.q.value;
    location.hash = '#/products';
  };
  UI.bindHearts(el);
  if (!hero) return;

  // The Unweighted / TrueScore switch
  let current = hero.unweighted, timer;
  el.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => {
    const weighted = button.dataset.mode === 'true';
    el.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b === button));
    el.querySelector('#heroList').classList.toggle('weighted', weighted);
    el.querySelector('#heroNote').textContent = weighted ? 'Suspicious reviews count less' : `Plain average of ${hero.count} reviews`;
    const target = weighted ? hero.trueScore : hero.unweighted, number = el.querySelector('#heroScore');
    clearInterval(timer);
    timer = setInterval(() => {
      current += (target - current) * 0.25;
      if (Math.abs(target - current) < 0.4) { current = target; clearInterval(timer); }
      number.textContent = current.toFixed(0);
    }, 30);
  });

  // Two chart previews
  const previews = el.querySelector('#previews'), five = [...stats].sort((a, b) => Math.abs(b.trueScore - b.unweighted) - Math.abs(a.trueScore - a.unweighted)).slice(0, 5);
  const round = v => +v.toFixed(1);
  Charts.card(previews, {
    title: 'Largest score changes', file: 'home_score_changes', xTitle: 'Product', yTitle: 'Score (0-100)', max: 100,
    takeaway: `${hero.p.name} changes most: ${score(hero.unweighted)} unweighted, ${score(hero.trueScore)} weighted.`,
    labels: five.map(x => x.p.name),
    datasets: [{ label: 'Unweighted', data: five.map(x => round(x.unweighted)), color: Charts.COLORS.unweighted },
      { label: 'TrueScore', data: five.map(x => round(x.trueScore)), color: Charts.COLORS.trueScore }]
  });
  const levels = ['Low', 'Medium', 'High'];
  const counts = levels.map(l => data.reviews.filter(r => Scoring.riskLevel(Scoring.fakeRisk(r.fakeProbability)) === l).length);
  Charts.card(previews, {
    title: 'Reviews by fake-risk level', file: 'home_risk_levels', xTitle: 'Risk level', yTitle: 'Reviews (count)',
    takeaway: `${counts[2]} of ${data.reviews.length} reviews are in the high-risk group.`,
    labels: levels, datasets: [{ label: 'Reviews', data: counts, colors: levels.map(l => Charts.COLORS[l]) }]
  });
};
let sessionSearch = '';   // search text passed from Home to Products
