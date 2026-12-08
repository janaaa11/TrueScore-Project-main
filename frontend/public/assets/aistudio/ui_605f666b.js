// Small helpers shared by all pages
const UI = (() => {
  // Escape all user, CSV and data text before it goes into HTML
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, digits = 0) => v === null || v === undefined || Number.isNaN(v) ? 'Not available' : Number(v).toFixed(digits);
  const score = v => v === null ? 'Not enough reviews' : v.toFixed(0);
  const isExample = () => Store.getData().isExample || window.TS_RESULTS.isExample;
  const label = () => isExample() ? 'Example data, not model results' : '';
  const tag = text => (text ?? label()) ? `<span class="tag">${esc(text ?? label())}</span>` : '';
  function badge(probability) {
    const risk = Scoring.fakeRisk(probability), level = Scoring.riskLevel(risk);
    return `<span class="badge ${level.toLowerCase()}">${level} risk · ${risk}</span>`;
  }
  const image = p => /^(assets\/img\/[\w-]+\.(svg|png|jpg|webp))$/.test(p.image || '') ? p.image : 'assets/img/placeholder.png';
  const product = id => Store.getData().products.find(p => p.id === id);
  const categoryName = id => (Store.getData().categories.find(c => c.id === id) || { name: id }).name;
  const reviewsOf = id => Store.getData().reviews.filter(r => r.productId === id);

  function download(name, content, type = 'text/csv') {
    const a = document.createElement('a');
    a.href = typeof content === 'string' && content.startsWith('data:') ? content : URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
  }
  function toCSV(head, rows) {
    // A leading = + - @ in text could run as a spreadsheet formula, so prefix it
    const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const lines = [head, ...rows].map(r => r.map(cell).join(','));
    if (label()) lines.unshift(cell(label()));
    return lines.join('\r\n');
  }

  // Sortable table. columns: {title, value(row), show(row) -> safe HTML, best: 'max'|'min'}
  function table(el, columns, rows, options = {}) {
    let sort = options.sort ?? null, dir = options.dir ?? -1;
    function draw() {
      const list = [...rows];
      if (sort !== null) list.sort((a, b) => {
        const x = columns[sort].value(a), y = columns[sort].value(b);
        if (x === null || y === null) return (x === null) - (y === null);   // empty values last
        return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
      });
      const best = columns.map(c => c.best ? Math[c.best](...rows.map(c.value).filter(v => v !== null)) : null);
      el.innerHTML = `<div class="scroll"><table><thead><tr>${columns.map((c, i) =>
        `<th aria-sort="${sort === i ? (dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-col="${i}">${esc(c.title)} ${sort === i ? (dir > 0 ? '▲' : '▼') : '↕'}</button></th>`).join('')}</tr></thead>
        <tbody>${list.map(r => `<tr>${columns.map((c, i) => {
          const isBest = c.best && c.value(r) === best[i];
          return `<td class="${isBest ? 'best' : ''}">${c.show ? c.show(r) : esc(c.value(r) ?? 'Not available')}${isBest ? ' ★ best' : ''}</td>`;
        }).join('')}</tr>`).join('')}</tbody></table></div>`;
      el.querySelectorAll('th button').forEach(b => b.onclick = () => {
        const i = +b.dataset.col;
        dir = sort === i ? -dir : -1; sort = i; draw();
        el.querySelector(`[data-col="${i}"]`).focus();
      });
    }
    draw();
  }

  // Line icons (24 x 24) for the category row
  const CATEGORY_ICONS = {
    all: 'M5 4h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM15 4h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 14h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM15 14h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z',
    audio: 'M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1.5v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1.5v7H18a2 2 0 0 0 2-2z',
    watches: 'M12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM9 7l.7-4h4.6l.7 4M9 17l.7 4h4.6l.7-4M12 9.5V12l1.8 1.2M17.5 12H19',
    beauty: 'M10 3h4v4h-4zM9 7h6v2H9zM9 9c-1.5 1-2 2-2 3.5V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-6.5c0-1.5-.5-2.5-2-3.5M7 14h10',
    footwear: 'M3 8l4.5 1c1 2 2.5 2 4 1l2 3c2 1.500 5 1.500 7 3v2H5a2 2 0 0 1-2-2zM3 15.500h17M10.500 12l2-1.200M12 14l2-1.200'
  };
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 7.500 2.800C19.500 15.400 12 20 12 20z"/></svg>';

  // Product card used on Home, Products and Account
  function productCard(p) {
    const s = Scoring.summary(reviewsOf(p.id)), saved = Store.saved().includes(p.id);
    return `<article class="product">
      <a href="#/product/${encodeURIComponent(p.id)}"><img src="${image(p)}" alt="">
        <h3>${esc(p.name)}</h3>
        <div>${s.enough ? `<strong>TrueScore ${score(s.trueScore)}</strong>` : '<strong>Not enough reviews</strong>'}</div>
        <div class="muted small">${s.count} reviews · ${esc(categoryName(p.category))}</div></a>
      <button class="heart" data-save="${esc(p.id)}" aria-pressed="${saved}" aria-label="Save ${esc(p.name)}">${HEART}</button>
    </article>`;
  }
  function bindHearts(el) {
    el.querySelectorAll('[data-save]').forEach(b => b.onclick = () => {
      if (!Store.user()) { location.hash = '#/login'; return; }
      Store.toggleSaved(b.dataset.save);
      const on = Store.saved().includes(b.dataset.save);
      b.setAttribute('aria-pressed', on);
    });
  }

  return { esc, fmt, score, tag, label, badge, image, product, categoryName, reviewsOf, download, toCSV, table, productCard, bindHearts, CATEGORY_ICONS, HEART };
})();
