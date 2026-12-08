// Router: shows the page that matches the address after "#"
const App = (() => {
  const main = document.getElementById('main');
  const links = [['home', 'Home'], ['products', 'Products'], ['analysis', 'Analysis'], ['models', 'Models'], ['test', 'Test a review']];

  function header(route) {
    const user = Store.user();
    document.querySelector('.header').innerHTML = `<div class="wrap">
      <a class="logo" href="#/home">True<b>Score</b></a>
      <nav class="nav" aria-label="Main">${links.map(([id, name]) => `<a href="#/${id}" ${route === id ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
      <details class="account"><summary>${user ? UI.esc(user.name) : 'Account'} ▾</summary><div class="menu">
        ${user ? `<a href="#/account">My account</a>${user.admin ? '<a href="#/admin">Admin</a>' : ''}<button id="logout">Log out</button>`
          : '<a href="#/login">Log in</a><a href="#/signup">Sign up</a>'}
      </div></details></div>`;
    const out = document.getElementById('logout');
    if (out) out.onclick = () => { Store.logout(); location.hash = '#/home'; render(); };
  }

  function render() {
    const [route = 'home', param] = location.hash.replace(/^#\/?/, '').split('/');
    const name = route || 'home';
    Charts.destroyAll();
    header(name);
    const banner = document.getElementById('banner');
    banner.hidden = !UI.label();
    banner.textContent = 'Demo site · ' + UI.label() + ' · all products and reviews are made up';
    main.innerHTML = '';
    const view = document.createElement('div');
    view.className = 'wrap section';
    main.appendChild(view);
    try {
      const page = Object.prototype.hasOwnProperty.call(window.Pages, name) ? window.Pages[name] : null;
      if (page) page(view, param ? decodeURIComponent(param) : undefined);
      else view.innerHTML = '<p class="state">Page not found. <a href="#/home">Go home</a></p>';
    } catch (error) {
      console.error(error);
      view.innerHTML = '<p class="state error">Something went wrong while showing this page. If you changed the data, check its format or reset it on the Admin page.</p>';
    }
    window.scrollTo(0, 0);
  }

  if (!window.TS_DATA || !window.TS_RESULTS) {
    main.innerHTML = '<p class="state error">The data files could not be loaded. Check data/products.js and data/results.js.</p>';
  } else {
    window.addEventListener('hashchange', () => { render(); main.focus({ preventScroll: true }); });
    // The skip link must not change the page address
    document.getElementById('skip').onclick = e => { e.preventDefault(); main.focus(); };
    render();
  }
  return { render };
})();
