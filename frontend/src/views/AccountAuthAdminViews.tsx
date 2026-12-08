import { useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import {
  addCategory,
  cleanProduct,
  cleanReview,
  downloadFile,
  importCSV,
  upsert,
} from '../lib/csv';
import type { Product, Review, TrueScoreData } from '../lib/scoring';
import {
  ADMIN_CRED,
  clearHistory,
  isEdited,
  login,
  resetData,
  saveData,
  signup,
  type HistoryItem,
  type SessionUser,
} from '../lib/store';

// ---------- AuthView ----------
interface AuthViewProps {
  mode: 'login' | 'signup';
  user: SessionUser | null;
  onNavigate: (hash: string) => void;
}

export function AuthView({ mode, user, onNavigate }: AuthViewProps) {
  const isSignup = mode === 'signup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (user) {
    return (
      <div
        className="pt-28 pb-24 text-center"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        <div className="editorial-card p-10 max-w-md mx-auto">
          <p className="text-muted m-0">
            You are already logged in.{' '}
            <button
              type="button"
              onClick={() => onNavigate('#/account')}
              className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
            >
              My account
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="pt-[108px] pb-24 min-h-screen"
      style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
    >
      <div className="editorial-card overflow-hidden grid grid-cols-1 md:grid-cols-[2fr_3fr] max-w-4xl mx-auto">
        <aside className="bg-[linear-gradient(160deg,rgba(197,203,246,0.18),rgba(197,203,246,0.04))] border-b md:border-b-0 md:border-r border-line text-white p-8 flex flex-col justify-between">
          <div>
            <h2 className="font-serif-display text-[28px] m-0 mb-2">
              {isSignup ? 'Keep track of what you trust' : 'Welcome back'}
            </h2>
            <p className="text-[14px] text-white/75 m-0">
              Save products and keep your live review test history.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-8">
            <img
              src="/assets/aistudio/headphones-black_d839a2fc.png"
              alt=""
              className="col-span-2 aspect-[4/3] w-full object-contain rounded-[14px] bg-[radial-gradient(circle,#fafafb_0%,#dadade_100%)] p-3"
            />
            <img
              src="/assets/aistudio/watch-black_1abab81e.png"
              alt=""
              className="aspect-square w-full object-contain rounded-[14px] bg-[radial-gradient(circle,#fafafb_0%,#dadade_100%)] p-2"
            />
            <img
              src="/assets/aistudio/serum_135d270e.png"
              alt=""
              className="aspect-square w-full object-contain rounded-[14px] bg-[radial-gradient(circle,#fafafb_0%,#dadade_100%)] p-2"
            />
          </div>
        </aside>

        <section className="p-8 space-y-5">
          <div>
            <h1 className="font-serif-display text-[32px] text-ink m-0">
              {isSignup ? 'Sign up' : 'Log in'}
            </h1>
            <p className="text-[12px] font-medium text-highlight mt-1 mb-0">
              Demo login, not real security. Do not use a real password.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const err = isSignup
                ? signup(name, email, password)
                : login(email, password);
              if (err) setError(err);
              else onNavigate('#/account');
            }}
            className="space-y-4"
          >
            {isSignup && (
              <label className="block text-[13px] font-medium text-muted">
                Name
                <input
                  required
                  maxLength={40}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-3.5 py-2.5 text-[14px] text-ink"
                />
              </label>
            )}
            <label className="block text-[13px] font-medium text-muted">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-line bg-field px-3.5 py-2.5 text-[14px] text-ink"
              />
            </label>
            <label className="block text-[13px] font-medium text-muted">
              Password
              <input
                type="password"
                required
                minLength={6}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-line bg-field px-3.5 py-2.5 text-[14px] text-ink"
              />
            </label>
            {error && (
              <p role="alert" className="text-[13.5px] text-danger font-medium m-0">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-accent text-on-accent text-[14px] font-semibold border-0 cursor-pointer hover:bg-accent-strong transition-colors"
            >
              {isSignup ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="text-[13.5px] text-muted m-0">
            {isSignup ? (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('#/login')}
                  className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
                >
                  Log in
                </button>
              </>
            ) : (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('#/signup')}
                  className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
                >
                  Sign up
                </button>
              </>
            )}
          </p>

          {!isSignup && (
            <p className="text-[12px] text-faint m-0">
              Demo admin: {ADMIN_CRED.email} / {ADMIN_CRED.password}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------- AccountView ----------
interface AccountViewProps {
  user: SessionUser | null;
  data: TrueScoreData;
  savedIds: string[];
  history: HistoryItem[];
  onToggleSave: (id: string) => void;
  onOpenProduct: (id: string, rect: DOMRect, imgSrc: string) => void;
  onNavigate: (hash: string) => void;
}

export function AccountView({
  user,
  data,
  savedIds,
  history,
  onToggleSave,
  onOpenProduct,
  onNavigate,
}: AccountViewProps) {
  if (!user) {
    return (
      <div
        className="pt-28 pb-24 text-center"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        <div className="editorial-card p-10 max-w-md mx-auto">
          Please{' '}
          <button
            type="button"
            onClick={() => onNavigate('#/login')}
            className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
          >
            log in
          </button>{' '}
          to see your account.
        </div>
      </div>
    );
  }

  const savedProducts = savedIds
    .map((id) => data.products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="pt-[108px] pb-24 min-h-screen space-y-10"
      style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
    >
      <div>
        <h1
          className="font-serif-display m-0 text-ink"
          style={{ fontSize: 'clamp(30px, 3vw, 44px)' }}
        >
          Hello, {user.name}
        </h1>
        <p className="text-[14px] text-muted mt-1 mb-0">{user.email}</p>
      </div>

      <section className="space-y-4">
        <h2 className="font-serif-display text-[26px] text-ink m-0">
          Saved products
        </h2>
        {savedProducts.length ? (
          <div
            className="grid grid-cols-4 max-[1000px]:grid-cols-2"
            style={{ gap: 'clamp(14px, 2.2vw, 30px)' }}
          >
            {savedProducts.map((p, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                categoryName={
                  data.categories.find((c) => c.id === p.category)?.name ||
                  p.category
                }
                reviews={data.reviews.filter((r) => r.productId === p.id)}
                isSaved={true}
                index={idx}
                onToggleSave={onToggleSave}
                onOpenProduct={onOpenProduct}
              />
            ))}
          </div>
        ) : (
          <p className="text-[14px] text-muted">
            Nothing saved yet. Use the heart button on any product card.
          </p>
        )}
      </section>

      <section className="editorial-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-[24px] text-ink m-0">
            Tester history
          </h2>
          <span className="text-[12px] font-medium text-highlight">
            Saved in this browser
          </span>
        </div>
        <ul className="list-none m-0 p-0 divide-y divide-line">
          {history.length ? (
            history.map((h, i) => (
              <li
                key={i}
                className="py-3 flex flex-wrap justify-between gap-3 text-[13.5px]"
              >
                <span className="text-ink">{h.text}</span>
                <span className="text-muted tabular-nums">
                  {h.when} · {h.sentiment} · ML model · Fake Risk {h.risk}
                </span>
              </li>
            ))
          ) : (
            <li className="py-3 text-faint text-[14px]">No tests yet.</li>
          )}
        </ul>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => clearHistory()}
            className="px-4 py-2 rounded-full border border-line-strong text-[13px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
          >
            Clear history
          </button>
        )}
      </section>
    </div>
  );
}

// ---------- AdminView ----------
interface AdminViewProps {
  user: SessionUser | null;
  data: TrueScoreData;
  onNavigate: (hash: string) => void;
}

export function AdminView({ user, data, onNavigate }: AdminViewProps) {
  const [selectedId, setSelectedId] = useState('');
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [message, setMessage] = useState('');
  const [csvKind, setCsvKind] = useState<'products' | 'reviews'>('products');

  const product = data.products.find((p) => p.id === selectedId) || null;

  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');

  const [rText, setRText] = useState('');
  const [rSent, setRSent] = useState(data.sentimentClasses[0] || 'positive');
  const [rPos, setRPos] = useState('');
  const [rFake, setRFake] = useState('');
  const [rRating, setRRating] = useState('');
  const [rDate, setRDate] = useState('');

  if (!user?.admin) {
    return (
      <div
        className="pt-28 pb-24 text-center"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        <div className="editorial-card p-10 max-w-md mx-auto">
          This page is for the demo admin.{' '}
          <button
            type="button"
            onClick={() => onNavigate('#/login')}
            className="underline font-semibold text-highlight bg-transparent border-0 p-0 cursor-pointer"
          >
            Log in
          </button>{' '}
          as {ADMIN_CRED.email}.
        </div>
      </div>
    );
  }

  const selectProduct = (id: string) => {
    setSelectedId(id);
    setEditingReview(null);
    const p = data.products.find((x) => x.id === id);
    setPName(p?.name || '');
    setPCat(p?.category || '');
    setPDesc(p?.description || '');
    setPPrice(p?.price !== undefined ? String(p.price) : '');
    setRText('');
    setRSent(data.sentimentClasses[0] || 'positive');
    setRPos('');
    setRFake('');
    setRRating('');
    setRDate('');
  };

  const startEditReview = (r: Review) => {
    setEditingReview(r);
    setRText(r.text);
    setRSent(r.sentiment);
    setRPos(String(r.positivity));
    setRFake(String(r.fakeProbability));
    setRRating(r.rating !== undefined ? String(r.rating) : '');
    setRDate(r.date || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const persist = (msg: string) => {
    const ok = saveData();
    setMessage(
      ok
        ? msg
        : msg +
            ' Warning: the browser could not store it, so it will be lost on reload.'
    );
  };

  const productReviews = product
    ? data.reviews.filter((r) => r.productId === product.id)
    : [];

  return (
    <div
      className="pt-[108px] pb-24 min-h-screen space-y-8"
      style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
    >
      <div>
        <h1
          className="font-serif-display m-0 text-ink"
          style={{ fontSize: 'clamp(30px, 3vw, 44px)' }}
        >
          Admin
        </h1>
        <p className="text-[14px] text-muted mt-1 mb-0">
          Changes are saved in this browser only.{' '}
          {isEdited()
            ? 'You are viewing edited data.'
            : 'You are viewing the original dataset.'}
        </p>
        {message && (
          <p role="status" className="text-[13.5px] font-semibold text-highlight mt-2 mb-0">
            {message}
          </p>
        )}
      </div>

      {/* Product Editor */}
      <div className="editorial-card p-6 space-y-4">
        <h2 className="font-serif-display text-[22px] text-ink m-0">
          Products
        </h2>
        <label className="block text-[13px] font-medium text-muted max-w-sm">
          Choose a product to edit
          <select
            value={selectedId}
            onChange={(e) => selectProduct(e.target.value)}
            className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
          >
            <option value="">New product</option>
            {data.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = cleanProduct({
              id: product?.id,
              image: product?.image,
              name: pName,
              category: pCat,
              description: pDesc,
              price: pPrice,
            });
            if (res.error || !res.item) {
              setMessage(res.error || 'Invalid product');
              return;
            }
            upsert(data.products, res.item);
            addCategory(data, res.item.category);
            selectProduct(res.item.id);
            persist('Product saved.');
          }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <label className="text-[13px] font-medium text-muted">
            Name
            <input
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
            />
          </label>
          <label className="text-[13px] font-medium text-muted">
            Category
            <input
              required
              value={pCat}
              onChange={(e) => setPCat(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
            />
          </label>
          <label className="text-[13px] font-medium text-muted">
            Description
            <input
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
            />
          </label>
          <label className="text-[13px] font-medium text-muted">
            Price (optional)
            <input
              type="number"
              step="0.01"
              min="0"
              value={pPrice}
              onChange={(e) => setPPrice(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
            />
          </label>
          <div className="md:col-span-2 flex flex-wrap gap-3">
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-accent text-on-accent text-[13.5px] font-semibold border-0 cursor-pointer hover:bg-accent-strong transition-colors"
            >
              {product ? 'Save product' : 'Add product'}
            </button>
            {product && (
              <button
                type="button"
                onClick={() => {
                  data.products = data.products.filter(
                    (x) => x.id !== product.id
                  );
                  data.reviews = data.reviews.filter(
                    (r) => r.productId !== product.id
                  );
                  selectProduct('');
                  persist('Product deleted.');
                }}
                className="px-4 py-2 rounded-full border border-[#fca5a5]/40 text-danger text-[13px] font-medium bg-transparent cursor-pointer hover:bg-[#7f1d1d]/50"
              >
                Delete product and its reviews
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Review Editor */}
      {product && (
        <div className="editorial-card p-6 space-y-4">
          <h2 className="font-serif-display text-[22px] text-ink m-0">
            Reviews of {product.name}
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = cleanReview(
                {
                  id: editingReview?.id,
                  productId: product.id,
                  text: rText,
                  sentiment: rSent,
                  positivity: rPos,
                  fakeProbability: rFake,
                  rating: rRating,
                  date: rDate,
                },
                data
              );
              if (res.error || !res.item) {
                setMessage(res.error || 'Invalid review');
                return;
              }
              upsert(data.reviews, res.item);
              setEditingReview(null);
              setRText('');
              setRPos('');
              setRFake('');
              setRRating('');
              setRDate('');
              persist('Review saved.');
            }}
            className="space-y-4"
          >
            <label className="block text-[13px] font-medium text-muted">
              Review text
              <input
                required
                value={rText}
                onChange={(e) => setRText(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-[14px] text-ink"
              />
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <label className="text-[12.5px] font-medium text-muted">
                Sentiment
                <select
                  value={rSent}
                  onChange={(e) => setRSent(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-2.5 py-2 text-[13.5px] text-ink"
                >
                  {data.sentimentClasses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[12.5px] font-medium text-muted">
                Positivity (0-100)
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  required
                  value={rPos}
                  onChange={(e) => setRPos(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-2.5 py-2 text-[13.5px] text-ink"
                />
              </label>
              <label className="text-[12.5px] font-medium text-muted">
                Fake probability (0-1)
                <input
                  type="number"
                  min={0}
                  max={1}
                  step="any"
                  required
                  value={rFake}
                  onChange={(e) => setRFake(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-2.5 py-2 text-[13.5px] text-ink"
                />
              </label>
              <label className="text-[12.5px] font-medium text-muted">
                Rating (1-5)
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={rRating}
                  onChange={(e) => setRRating(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-2.5 py-2 text-[13.5px] text-ink"
                />
              </label>
              <label className="text-[12.5px] font-medium text-muted">
                Date
                <input
                  type="date"
                  value={rDate}
                  onChange={(e) => setRDate(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-line bg-field px-2.5 py-2 text-[13.5px] text-ink"
                />
              </label>
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-accent text-on-accent text-[13.5px] font-semibold border-0 cursor-pointer"
            >
              {editingReview ? 'Save review' : 'Add review'}
            </button>
          </form>

          <ul className="list-none m-0 p-0 divide-y divide-line max-h-96 overflow-y-auto">
            {productReviews.map((r) => (
              <li
                key={r.id}
                className="py-3 flex flex-wrap justify-between gap-3 text-[13.5px]"
              >
                <span className="flex-1 min-w-[220px]">{r.text}</span>
                <span className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditReview(r)}
                    className="px-3 py-1 rounded-full border border-line-strong text-[12px] bg-transparent cursor-pointer hover:bg-accent hover:text-on-accent"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      data.reviews = data.reviews.filter((x) => x.id !== r.id);
                      setEditingReview(null);
                      persist('Review deleted.');
                    }}
                    className="px-3 py-1 rounded-full border border-[#fca5a5]/30 text-danger text-[12px] bg-transparent cursor-pointer hover:bg-[#7f1d1d]/60"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* CSV Import */}
      <div className="editorial-card p-6 space-y-3">
        <h2 className="font-serif-display text-[22px] text-ink m-0">
          Import CSV
        </h2>
        <p className="text-[13px] text-muted m-0">
          Products columns: <code>id,name,category,description,price</code>
          <br />
          Reviews columns:{' '}
          <code>
            id,productId,text,rating,date,sentiment,positivity,fakeProbability
          </code>
        </p>
        <div className="flex flex-wrap gap-4 items-end">
          <label className="text-[13px] font-medium text-muted">
            Type
            <select
              value={csvKind}
              onChange={(e) =>
                setCsvKind(e.target.value as 'products' | 'reviews')
              }
              className="mt-1 block rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
            >
              <option value="products">Products</option>
              <option value="reviews">Reviews</option>
            </select>
          </label>
          <label className="text-[13px] font-medium text-muted">
            CSV file
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const res = importCSV(await file.text(), csvKind, data);
                if (res.error) setMessage(res.error);
                else {
                  selectProduct('');
                  persist(`Imported ${res.count} row(s).`);
                }
              }}
              className="mt-1 block text-[13.5px]"
            />
          </label>
        </div>
      </div>

      {/* Export & Reset */}
      <div className="editorial-card p-6 space-y-3">
        <h2 className="font-serif-display text-[22px] text-ink m-0">
          Export and reset
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              const head = data.isExample
                ? '// EXAMPLE DATA, NOT MODEL RESULTS\n'
                : '';
              downloadFile(
                'products.js',
                head + 'window.TS_DATA = ' + JSON.stringify(data, null, 2) + ';\n',
                'text/javascript'
              );
            }}
            className="px-4 py-2 rounded-full border border-line-strong text-[13px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
          >
            Download products.js
          </button>
          <button
            type="button"
            onClick={() => {
              resetData();
              selectProduct('');
              setMessage('Reset to the original data.');
            }}
            className="px-4 py-2 rounded-full border border-[#fca5a5]/40 text-danger text-[13px] font-medium bg-transparent hover:bg-[#7f1d1d]/60 transition-colors cursor-pointer"
          >
            Reset to the original data
          </button>
        </div>
      </div>
    </div>
  );
}
