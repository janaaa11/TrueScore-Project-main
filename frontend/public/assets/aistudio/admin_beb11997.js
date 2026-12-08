// Admin (demo role): edit products and reviews, import CSV, export, reset
const Admin = (() => {
  // Small CSV reader that understands quotes and line breaks inside quotes
  function parseCSV(text) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ''));
  }
  const slug = s => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const newId = prefix => prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // Check and clean one product or review; returns {item} or {error}
  function cleanProduct(f) {
    const name = String(f.name || '').trim(), category = slug(String(f.category || ''));
    if (!name || !category) return { error: 'name and category are required' };
    const item = { id: String(f.id || '').trim() || newId('p'), name, category, description: String(f.description || '').trim() };
    if (f.price !== undefined && String(f.price).trim() !== '') {
      if (!(Number(f.price) >= 0)) return { error: 'price must be a number' };
      item.price = Number(f.price);
    }
    if (f.image) item.image = String(f.image).trim();
    return { item };
  }
  function cleanReview(f, data) {
    const text = String(f.text || '').trim(), sentiment = String(f.sentiment || '').trim().toLowerCase();
    const number = v => String(v ?? '').trim() === '' ? NaN : Number(v);
    const positivity = number(f.positivity), fakeProbability = number(f.fakeProbability);
    if (!data.products.some(p => p.id === f.productId)) return { error: 'unknown productId' };
    if (!text) return { error: 'text is required' };
    if (!data.sentimentClasses.includes(sentiment)) return { error: 'sentiment must be one of ' + data.sentimentClasses.join(', ') };
    if (!(positivity >= 0 && positivity <= 100)) return { error: 'positivity must be 0 to 100' };
    if (!(fakeProbability >= 0 && fakeProbability <= 1)) return { error: 'fakeProbability must be 0 to 1' };
    const item = { id: String(f.id || '').trim() || newId('r'), productId: f.productId, text, sentiment, positivity, fakeProbability };
    if (String(f.rating ?? '').trim() !== '') {
      const rating = Number(f.rating);
      if (!(rating >= 1 && rating <= 5)) return { error: 'rating must be 1 to 5' };
      item.rating = rating;
    }
    const date = String(f.date || '').trim();
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { error: 'date must be YYYY-MM-DD' };
      item.date = date;
    }
    return { item };
  }
  // Replace the item with the same id, or add it
  function upsert(list, item) {
    const i = list.findIndex(x => x.id === item.id);
    if (i < 0) list.push(item); else list[i] = item;
  }
  function addCategory(data, id) {
    if (!data.categories.some(c => c.id === id)) data.categories.push({ id, name: id.charAt(0).toUpperCase() + id.slice(1) });
  }
  // Import a whole file; nothing is saved if any row is wrong
  function importCSV(text, kind, data) {
    const [head, ...rows] = parseCSV(text);
    if (!head || !rows.length) return { error: 'The file has no data rows.' };
    const keys = head.map(h => h.trim()), items = [];
    for (let i = 0; i < rows.length; i++) {
      const fields = Object.fromEntries(keys.map((k, j) => [k, rows[i][j] ?? '']));
      const result = kind === 'products' ? cleanProduct(fields) : cleanReview(fields, data);
      if (result.error) return { error: `Row ${i + 2}: ${result.error}. Nothing was imported.` };
      items.push(result.item);
    }
    items.forEach(item => { upsert(data[kind], item); if (kind === 'products') addCategory(data, item.category); });
    return { count: items.length };
  }
  return { parseCSV, cleanProduct, cleanReview, upsert, addCategory, importCSV };
})();

Pages.admin = (el, productId) => {
  const { esc } = UI;
  if (!Store.user()?.admin) { el.innerHTML = `<p class="state">This page is for the demo admin. <a href="#/login">Log in</a> as ${Store.ADMIN.email}.</p>`; return; }
  const data = Store.getData();
  let product = data.products.find(p => p.id === productId) || null;   // product being edited
  let review = null;                                                   // review being edited
  const field = (name, label, value, extra = '') => `<label>${label}<input name="${name}" value="${esc(value ?? '')}" ${extra}></label>`;

  function save(message) {
    const ok = Store.saveData();
    draw(ok ? message : message + ' Warning: the browser could not store it, so it will be lost on reload.');
  }

  function draw(message = '') {
    const reviews = product ? UI.reviewsOf(product.id) : [];
    el.innerHTML = `<h1>Admin</h1><p class="muted">Changes are saved in this browser only. ${Store.isEdited() ? 'You are viewing edited data.' : 'You are viewing the data from data/products.js.'}</p>
      <p role="status" class="error">${esc(message)}</p>
      <div class="stack">
      <div class="card"><h2>Products</h2><label>Choose a product to edit<select id="pick"><option value="">New product</option>${data.products.map(p =>
        `<option value="${esc(p.id)}" ${product?.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <form id="productForm" class="form" style="margin-top:12px">
          ${field('title', 'Name', product?.name, 'required')}${field('category', 'Category', product?.category, 'required')}
          ${field('description', 'Description', product?.description)}${field('price', 'Price (optional)', product?.price, 'type="number" step="0.01" min="0"')}
          <div class="row"><button class="btn">${product ? 'Save product' : 'Add product'}</button>${product ? '<button type="button" class="btn ghost" id="deleteProduct">Delete product and its reviews</button>' : ''}</div>
        </form></div>
      ${product ? `<div class="card"><h2>Reviews of ${esc(product.name)}</h2>
        <form id="reviewForm" class="form">
          ${field('text', 'Review text', review?.text, 'required')}
          <div class="row"><label>Sentiment<select name="sentiment">${data.sentimentClasses.map(c => `<option ${review?.sentiment === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
          ${field('positivity', 'Positivity (0-100)', review?.positivity, 'type="number" min="0" max="100" step="any" required')}
          ${field('fakeProbability', 'Fake probability (0-1)', review?.fakeProbability, 'type="number" min="0" max="1" step="any" required')}
          ${field('rating', 'Rating (1-5)', review?.rating, 'type="number" min="1" max="5"')}${field('date', 'Date', review?.date, 'type="date"')}</div>
          <div class="row"><button class="btn">${review ? 'Save review' : 'Add review'}</button></div></form>
        <ul class="list">${reviews.map(r => `<li><span>${esc(r.text)}</span><span><button class="btn ghost small" data-edit="${esc(r.id)}">Edit</button> <button class="btn ghost small" data-delete="${esc(r.id)}">Delete</button></span></li>`).join('') || '<li class="muted">No reviews yet.</li>'}</ul></div>` : ''}
      <div class="card"><h2>Import CSV</h2>
        <p class="small">Products columns: <code>id,name,category,description,price</code><br>Reviews columns: <code>id,productId,text,rating,date,sentiment,positivity,fakeProbability</code><br>A row with an existing id replaces that item.</p>
        <div class="row"><label>Type<select id="kind"><option value="products">Products</option><option value="reviews">Reviews</option></select></label><label>CSV file<input type="file" id="file" accept=".csv,text/csv"></label></div></div>
      <div class="card"><h2>Export and reset</h2><div class="row">
        <button class="btn ghost" id="export">Download products.js</button><button class="btn ghost" id="reset">Reset to the original data</button></div></div>
      </div>`;
    const $ = q => el.querySelector(q);
    $('#pick').onchange = e => { product = data.products.find(p => p.id === e.target.value) || null; review = null; draw(); };
    $('#productForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target.elements;
      const result = Admin.cleanProduct({ ...product, name: f.title.value, category: f.category.value, description: f.description.value, price: f.price.value });
      if (result.error) return draw(result.error);
      Admin.upsert(data.products, result.item); Admin.addCategory(data, result.item.category);
      product = result.item; save('Product saved.');
    };
    if ($('#deleteProduct')) $('#deleteProduct').onclick = () => {
      if (!confirm('Delete this product and all its reviews?')) return;
      data.products = data.products.filter(p => p.id !== product.id);
      data.reviews = data.reviews.filter(r => r.productId !== product.id);
      product = null; save('Product deleted.');
    };
    if ($('#reviewForm')) $('#reviewForm').onsubmit = e => {
      e.preventDefault();
      const f = e.target.elements;
      const values = Object.fromEntries(['text', 'sentiment', 'positivity', 'fakeProbability', 'rating', 'date'].map(k => [k, f.namedItem(k).value]));
      const result = Admin.cleanReview({ ...values, id: review?.id, productId: product.id }, data);
      if (result.error) return draw(result.error);
      Admin.upsert(data.reviews, result.item); review = null; save('Review saved.');
    };
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { review = data.reviews.find(r => r.id === b.dataset.edit); draw(); window.scrollTo(0, 0); });
    el.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => {
      if (!confirm('Delete this review?')) return;
      data.reviews = data.reviews.filter(r => r.id !== b.dataset.delete); review = null; save('Review deleted.');
    });
    $('#file').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      const result = Admin.importCSV(await file.text(), $('#kind').value, data);
      if (result.error) return draw(result.error);
      product = null; review = null; save(`Imported ${result.count} row(s).`);
    };
    $('#export').onclick = () => {
      const head = data.isExample ? '// EXAMPLE DATA, NOT MODEL RESULTS\n' : '';
      UI.download('products.js', head + 'window.TS_DATA = ' + JSON.stringify(data, null, 2) + ';\n', 'text/javascript');
    };
    $('#reset').onclick = () => {
      if (!confirm('Remove all your edits?')) return;
      Store.resetData(); location.hash = '#/admin'; App.render();
    };
  }
  draw();
};
