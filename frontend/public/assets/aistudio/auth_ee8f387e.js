// Sign up and log in (demo only, stored in this browser)
function authPage(el, signup) {
  if (Store.user()) { el.innerHTML = '<p class="state">You are already logged in. <a href="#/account">My account</a></p>'; return; }
  el.innerHTML = `<div class="card split">
    <aside><h2>${signup ? 'Keep track of what you trust' : 'Welcome back'}</h2><p>Save products and keep your test history.</p>
      <div class="showcase"><img src="assets/img/headphones-black.png" alt=""><img src="assets/img/watch-black.png" alt=""><img src="assets/img/serum.png" alt=""></div></aside>
    <section><h1>${signup ? 'Sign up' : 'Log in'}</h1>
      <p class="tag">Demo login, not real security. Do not use a real password.</p>
      <form class="form" id="auth">
        ${signup ? '<label>Name<input name="who" required maxlength="40" autocomplete="name"></label>' : ''}
        <label>Email<input name="email" type="email" required autocomplete="email"></label>
        <label>Password<input name="password" type="password" required minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}"></label>
        <p class="error" role="alert" id="msg"></p>
        <button class="btn">${signup ? 'Create account' : 'Log in'}</button>
      </form>
      <p>${signup ? 'Already registered? <a href="#/login">Log in</a>' : 'New here? <a href="#/signup">Sign up</a>'}</p>
      ${signup ? '' : `<p class="small muted">Demo admin: ${Store.ADMIN.email} / ${Store.ADMIN.password}</p>`}
    </section></div>`;
  el.querySelector('#auth').onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements;
    const error = signup ? Store.signup(f.who.value, f.email.value, f.password.value) : Store.login(f.email.value, f.password.value);
    if (error) el.querySelector('#msg').textContent = error;
    else location.hash = '#/account';
  };
}
Pages.signup = el => authPage(el, true);
Pages.login = el => authPage(el, false);
