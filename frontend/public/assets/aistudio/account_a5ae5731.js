// Saved products and tester history
Pages.account = el => {
  const { esc } = UI, user = Store.user();
  if (!user) { el.innerHTML = '<p class="state">Please <a href="#/login">log in</a> to see your account.</p>'; return; }
  const saved = Store.saved().map(UI.product).filter(Boolean), history = Store.history();
  el.innerHTML = `<h1>Hello, ${esc(user.name)}</h1><p class="muted">${esc(user.email)}</p>
    <h2>Saved products</h2>
    <div class="grid g4">${saved.length ? saved.map(UI.productCard).join('') : '<p class="muted">Nothing saved yet. Use the heart on a product.</p>'}</div>
    <section class="card section"><h2>Tester history</h2><p>${UI.tag('Demo rules, not a model')}</p>
      <ul class="list">${history.map(h => `<li><span>${esc(h.text)}</span><span class="small muted">${esc(h.when)} · ${esc(h.sentiment)} · Fake Risk ${esc(h.risk)}</span></li>`).join('') || '<li class="muted">No tests yet.</li>'}</ul>
      ${history.length ? '<button class="btn ghost" id="clear">Clear history</button>' : ''}</section>`;
  UI.bindHearts(el);
  const clear = el.querySelector('#clear');
  if (clear) clear.onclick = () => { Store.clearHistory(); App.render(); };
};
