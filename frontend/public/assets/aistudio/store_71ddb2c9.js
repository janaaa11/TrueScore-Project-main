// Data and accounts. Saved in this browser with localStorage (demo only).
const Store = (() => {
  let memory = {};   // fallback if localStorage is blocked
  function read(key, fallback) {
    try { const v = localStorage.getItem('ts_' + key); if (v !== null) return JSON.parse(v); } catch (e) {}
    return key in memory ? memory[key] : fallback;
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem('ts_' + key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function remove(key) { delete memory[key]; try { localStorage.removeItem('ts_' + key); } catch (e) {} }

  // Data from data/products.js, unless the admin has edited it
  const copy = x => JSON.parse(JSON.stringify(x));
  let data = null;
  function getData() {
    if (!data) data = read('data_v2', null) || copy(window.TS_DATA);
    return data;
  }
  const saveData = () => write('data_v2', data);
  function resetData() { remove('data_v2'); data = null; }
  const isEdited = () => read('data_v2', null) !== null;

  // Not real security: this only keeps plain passwords out of storage
  function hash(s) { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return String(h); }
  const ADMIN = { email: 'admin@truescore.demo', password: 'admin123' };

  const users = () => read('users', {});
  function user() {
    const email = read('session', null);
    if (!email) return null;
    if (email === ADMIN.email) return { email, name: 'Demo admin', admin: true };
    const u = users()[email];
    return u ? { email, name: u.name, admin: false } : null;
  }
  function signup(name, email, password) {
    email = email.trim().toLowerCase();
    const all = users();
    if (email === ADMIN.email || Object.prototype.hasOwnProperty.call(all, email)) return 'This email is already registered.';
    all[email] = { name: name.trim(), pass: hash(password) };
    write('users', all); write('session', email);
    return null;
  }
  function login(email, password) {
    email = email.trim().toLowerCase();
    const u = users()[email];
    const ok = email === ADMIN.email ? password === ADMIN.password : u && u.pass === hash(password);
    if (!ok) return 'Wrong email or password.';
    write('session', email);
    return null;
  }
  const logout = () => remove('session');

  // Saved products and tester history for the logged-in user
  const own = key => user() ? read(key + '_' + user().email, []) : [];
  const saved = () => own('saved');
  function toggleSaved(id) {
    const list = saved();
    write('saved_' + user().email, list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  }
  const history = () => own('history');
  function addHistory(item) { if (user()) write('history_' + user().email, [item, ...history()].slice(0, 30)); }
  const clearHistory = () => remove('history_' + user().email);

  return { getData, saveData, resetData, isEdited, user, signup, login, logout, saved, toggleSaved, history, addHistory, clearHistory, ADMIN };
})();
