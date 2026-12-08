import { INITIAL_TS_DATA } from '../data/productsData';
import type { Product, TrueScoreData } from './scoring';
import { TS_RESULTS } from '../data/resultsData';
import { fetchData, fetchResults } from './api';

export interface SessionUser {
  email: string;
  name: string;
  admin: boolean;
}

export interface HistoryItem {
  text: string;
  risk: number;
  sentiment: string;
  when: string;
}

const IMAGE_MAP: Record<string, string> = {
  'assets/img/headphones-black.png': '/assets/aistudio/headphones-black_d839a2fc.png',
  'assets/img/headphones-navy.png': '/assets/aistudio/headphones-navy_3979c638.png',
  'assets/img/watch-black.png': '/assets/aistudio/watch-black_1abab81e.png',
  'assets/img/watch-navy.png': '/assets/aistudio/watch-navy_944539d8.png',
  'assets/img/serum.png': '/assets/aistudio/serum_135d270e.png',
  'assets/img/perfume.png': '/assets/aistudio/perfume_d2308c0f.png',
  'assets/img/dropper-oil.png': '/assets/aistudio/dropper-oil_26d1fa8d.png',
  'assets/img/sneaker.png': '/assets/aistudio/sneaker_282ec688.png',
  'assets/img/placeholder.png': '/assets/aistudio/placeholder_30aa7592.png',
};

// Clean illustrated cover for each category (files live in public/assets/categories).
// Set USE_CATEGORY_COVERS to false to go back to the image each product comes with.
const USE_CATEGORY_COVERS = false;

const CATEGORY_COVERS: [RegExp, string][] = [
  [/cloth|fashion|apparel|wear|shirt/i, '/assets/categories/clothing.png'],
  [/food|grocer|snack|drink|beverage/i, '/assets/categories/food.png'],
  [/electron|tech|gadget|phone|computer|audio/i, '/assets/categories/electronics.png'],
  [/book|stationery|education/i, '/assets/categories/books.png'],
  [/auto|car|vehicle|motor/i, '/assets/categories/automotive.png'],
  [/beauty|cosmetic|makeup|skin|personal/i, '/assets/categories/beauty.png'],
  [/home|furnit|kitchen|decor|garden/i, '/assets/categories/home.png'],
  [/sport|fitness|outdoor|gym/i, '/assets/categories/sports.png'],
  [/toy|game|kid|baby/i, '/assets/categories/toys.png'],
  [/health|pharma|medic|wellness|vitamin/i, '/assets/categories/health.png'],
];

function categoryCover(category: string): string | null {
  const hit = CATEGORY_COVERS.find(([re]) => re.test(category || ''));
  return hit ? hit[1] : null;
}

// Studio shots (transparent PNGs) are shown whole; ordinary photos fill the card.
export function isStudioImage(src: string): boolean {
  return src.startsWith('/assets/aistudio') || src.startsWith('/assets/categories');
}

// Light grade applied to ordinary photos so they all share one calm look.
export const PHOTO_FILTER = 'saturate(0.88) contrast(1.05) brightness(0.96)';

export function resolveProductImage(product: Product): string {
  const img = product.image || '';
  if (IMAGE_MAP[img]) return IMAGE_MAP[img];
  if (USE_CATEGORY_COVERS) {
    const cover = categoryCover(product.category);
    if (cover) return cover;
  }
  if (img.startsWith('/assets/') || img.startsWith('/src/')) return img;
  if (/^(https?:)?\/\//.test(img) || img.startsWith('data:')) return img;
  return '/assets/aistudio/placeholder_30aa7592.png';
}

const memory: Record<string, unknown> = {};

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem('ts_' + key);
    if (v !== null) return JSON.parse(v) as T;
  } catch {
    // ignore storage blocked
  }
  return key in memory ? (memory[key] as T) : fallback;
}

function write(key: string, value: unknown): boolean {
  memory[key] = value;
  try {
    localStorage.setItem('ts_' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key: string) {
  delete memory[key];
  try {
    localStorage.removeItem('ts_' + key);
  } catch {
    // ignore
  }
}

const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

let dataCache: TrueScoreData | null = null;
const listeners = new Set<() => void>();

export function subscribeStore(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

export function getData(): TrueScoreData {
  if (!dataCache) {
    dataCache = copy(INITIAL_TS_DATA);
  }
  return dataCache;
}

export function saveData(): boolean {
  const ok = write('data_v2', dataCache);
  notify();
  return ok;
}

export function resetData() {
  remove('data_v2');
  dataCache = null;
  notify();
  void loadRemote();
}

// ---------- Backend loading ----------
export interface LoadState {
  loading: boolean;
  error: string;
}
let loadState: LoadState = { loading: false, error: '' };
export const getLoadState = () => loadState;

export async function loadRemote() {
  loadState = { loading: true, error: '' };
  notify();
  const errors: string[] = [];
  try {
    dataCache = await fetchData();
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e));
  }
  try {
    Object.assign(TS_RESULTS, await fetchResults());
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e));
  }
  loadState = { loading: false, error: errors.join('; ') };
  notify();
}

export function isEdited(): boolean {
  return read<TrueScoreData | null>('data_v2', null) !== null;
}

function hash(s: string): string {
  let h = 5381;
  for (const c of s) h = ((h * 33) ^ (c.codePointAt(0) || 0)) >>> 0;
  return String(h);
}

export const ADMIN_CRED = {
  email: 'admin@truescore.demo',
  password: 'admin123',
};

function users(): Record<string, { name: string; pass: string }> {
  return read('users', {});
}

export function getUser(): SessionUser | null {
  const email = read<string | null>('session', null);
  if (!email) return null;
  if (email === ADMIN_CRED.email) {
    return { email, name: 'Demo admin', admin: true };
  }
  const u = users()[email];
  return u ? { email, name: u.name, admin: false } : null;
}

export function signup(name: string, email: string, password: string): string | null {
  const cleanEmail = email.trim().toLowerCase();
  const all = users();
  if (
    cleanEmail === ADMIN_CRED.email ||
    Object.prototype.hasOwnProperty.call(all, cleanEmail)
  ) {
    return 'This email is already registered.';
  }
  all[cleanEmail] = { name: name.trim(), pass: hash(password) };
  write('users', all);
  write('session', cleanEmail);
  notify();
  return null;
}

export function login(email: string, password: string): string | null {
  const cleanEmail = email.trim().toLowerCase();
  const u = users()[cleanEmail];
  const ok =
    cleanEmail === ADMIN_CRED.email
      ? password === ADMIN_CRED.password
      : Boolean(u && u.pass === hash(password));
  if (!ok) return 'Wrong email or password.';
  write('session', cleanEmail);
  notify();
  return null;
}

export function logout() {
  remove('session');
  notify();
}

function own<T>(key: string): T[] {
  const u = getUser();
  return u ? read<T[]>(key + '_' + u.email, []) : [];
}

export function getSaved(): string[] {
  return own<string>('saved');
}

export function toggleSaved(id: string) {
  const u = getUser();
  if (!u) return;
  const list = getSaved();
  write(
    'saved_' + u.email,
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
  );
  notify();
}

export function getHistory(): HistoryItem[] {
  // Old versions saved broken entries (no text / risk); skip them.
  return own<HistoryItem>('history').filter(
    (h) => h && typeof h.text === 'string' && typeof h.risk === 'number'
  );
}

export function addHistory(item: HistoryItem) {
  const u = getUser();
  if (!u) return;
  write('history_' + u.email, [item, ...getHistory()].slice(0, 30));
  notify();
}

export function clearHistory() {
  const u = getUser();
  if (!u) return;
  remove('history_' + u.email);
  notify();
}
