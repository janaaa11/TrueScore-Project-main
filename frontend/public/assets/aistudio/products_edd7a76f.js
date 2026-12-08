// Products list: search, category icons, sorting
Pages.products = (el, startCategory) => {
  const { esc } = UI, data = Store.getData();
  const ICONS = UI.CATEGORY_ICONS;
  const state = { q: sessionSearch, cat: startCategory || 'all', sort: 'true' };
  sessionSearch = '';

  el.innerHTML = `<h1>Products</h1>${UI.tag()}
    <div class="row"><label>Search<input id="q" type="search" value="${esc(state.q)}" placeholder="Name or description"></label>
      <label>Sort by<select id="sort"><option value="true">Highest TrueScore</option><option value="count">Most reviews</option><option value="name">Name (A-Z)</option></select></label></div>
    <div class="cats" role="group" aria-label="Category">${[{ id: 'all', name: 'All' }, ...data.categories].map(c =>
      `<button data-cat="${esc(c.id)}" aria-pressed="${c.id === state.cat}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[c.id] || ICONS.all}"/></svg>${esc(c.name)}</button>`).join('')}</div>
    <p class="muted" id="count" aria-live="polite"></p><div class="grid g4" id="grid"></div>`;

  function draw() {
    const q = state.q.trim().toLowerCase();
    const list = data.products
      .filter(p => (state.cat === 'all' || p.category === state.cat) && (p.name + ' ' + p.description).toLowerCase().includes(q))
      .map(p => ({ p, s: Scoring.summary(UI.reviewsOf(p.id)) }));
    list.sort((a, b) => state.sort === 'name' ? a.p.name.localeCompare(b.p.name)
      : state.sort === 'count' ? b.s.count - a.s.count : (b.s.trueScore ?? -1) - (a.s.trueScore ?? -1));
    el.querySelector('#count').textContent = `${list.length} product(s)`;
    const grid = el.querySelector('#grid');
    grid.innerHTML = list.length ? list.map(x => UI.productCard(x.p)).join('') : '<p class="state">No products match. Try another search or category.</p>';
    UI.bindHearts(grid);
  }
  el.querySelector('#q').oninput = e => { state.q = e.target.value; draw(); };
  el.querySelector('#sort').onchange = e => { state.sort = e.target.value; draw(); };
  el.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => {
    state.cat = b.dataset.cat;
    el.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', x === b));
    draw();
  });
  draw();
};
