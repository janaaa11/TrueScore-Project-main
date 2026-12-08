// All score formulas and the demo rules live here. No AI model is used.
export interface Review {
  id: string;
  productId: string;
  text: string;
  rating?: number;
  date?: string;
  sentiment: string;
  positivity: number;
  fakeProbability: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  price?: number;
  image?: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface TrueScoreData {
  isExample: boolean;
  sentimentClasses: string[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}

export interface ProductSummary {
  count: number;
  enough: boolean;
  unweighted: number | null;
  trueScore: number | null;
  highShare: number | null;
  positiveShare: number | null;
}

export const MIN_REVIEWS = 5;

export function avg(list: number[]): number | null {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
}

// Fake Risk (0-100) = fake probability x 100, rounded
export function fakeRisk(p: number): number {
  return Math.round(p * 100);
}

// Low 0-34, Medium 35-64, High 65-100
export function riskLevel(risk: number): 'Low' | 'Medium' | 'High' {
  return risk >= 65 ? 'High' : risk >= 35 ? 'Medium' : 'Low';
}

export function reviewTrust(risk: number): number {
  return 100 - risk;
}

// Plain average of positivity
export function unweighted(reviews: Review[]): number | null {
  return avg(reviews.map((r) => r.positivity));
}

// Average positivity weighted by (1 - fake probability)
export function trueScore(reviews: Review[]): number | null {
  let top = 0;
  let bottom = 0;
  for (const r of reviews) {
    const w = 1 - r.fakeProbability;
    top += r.positivity * w;
    bottom += w;
  }
  return bottom > 0 ? top / bottom : null;
}

// Everything a page needs about one group of reviews
export function summary(reviews: Review[]): ProductSummary {
  const n = reviews.length;
  const enough = n >= MIN_REVIEWS;
  const share = (test: (r: Review) => boolean) =>
    n ? (100 * reviews.filter(test).length) / n : null;
  return {
    count: n,
    enough,
    unweighted: enough ? unweighted(reviews) : null,
    trueScore: enough ? trueScore(reviews) : null,
    highShare: share((r) => riskLevel(fakeRisk(r.fakeProbability)) === 'High'),
    positiveShare: share((r) => r.sentiment === 'positive'),
  };
}

// ---------- Words ----------
const STOP = new Set(
  (
    'a an and are as at be but by for from had has have i if in is it its my of on or so that the this to ' +
    'was were with you your they them he she we me am been than then there very just can will would one also only too'
  ).split(' ')
);

export function words(text: string): string[] {
  return String(text).toLowerCase().match(/[a-z0-9']+/g) || [];
}

export function keywords(text: string): string[] {
  return words(text).filter((w) => w.length > 2 && !STOP.has(w));
}

// ---------- Demo rules for the live tester (not a model) ----------
const POSITIVE = new Set(
  'good great love loved excellent happy nice solid reliable perfect amazing best recommend easy comfortable incredible works fine better quality enjoy fantastic wonderful awesome like liked well'.split(
    ' '
  )
);
const NEGATIVE = new Set(
  'bad poor terrible worst broke broken faulty disappointing disappointed cheap loose slow scam awful hate hated return returned stopped useless waste damaged problem horrible fail failed difficult noisy'.split(
    ' '
  )
);
const NEGATORS = new Set([
  'not',
  'no',
  'never',
  "don't",
  "doesn't",
  "didn't",
  "isn't",
  "wasn't",
  "won't",
  "can't",
]);
const HYPE = [
  'best ever',
  'worst ever',
  'must buy',
  'do not buy',
  'changed my life',
  'ruined my life',
  '100%',
  'buy now',
  'total scam',
  'everyone needs',
  'amazing',
  'incredible',
  'terrible',
  'horrible',
  'perfect',
];
const PROMO = [
  'http',
  'www.',
  'discount code',
  'promo code',
  'click here',
  'buy now',
  'visit our',
  'free gift',
];
const DETAIL =
  /\b(after|for) (a|one|two|three|four|five|six|half|\d+)\b|\b\d+ ?(days?|weeks?|months?|years?|hours?|cm|mm|kg)\b|\b(battery|lid|cable|handle|strap|hinge|button|motor|filter|keys|screen|scent|bottle|dropper|sole|laces|stitching|buckle)\b/i;
const COMMON = new Set(
  'the a is it and to of i this not was for but my very with in on good bad great product works'.split(
    ' '
  )
);

function checkText(text: string): string | null {
  const t = text.trim();
  if (!t) return 'Please type or paste a review first.';
  const letters = t.match(/\p{L}/gu) || [];
  const latin = t.match(/\p{Script=Latin}/gu) || [];
  if (letters.length && latin.length / letters.length < 0.7) {
    return 'This looks like non-English text. The demo rules only work with English.';
  }
  const w = words(t);
  if (w.length < 3) return 'This review is too short to score. Write at least 3 words.';
  const known = w.filter((x) => COMMON.has(x) || POSITIVE.has(x) || NEGATIVE.has(x)).length;
  if (w.length >= 5 && known === 0) {
    return 'This may not be English. The demo rules only work with English.';
  }
  return null;
}

export interface TextMark {
  term: string;
  type: 'pos' | 'neg' | 'fake';
}

export interface RiskEffect {
  label: string;
  points: number;
}

export interface AnalyseResult {
  problem?: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
  positivity?: number;
  risk?: number;
  level?: 'Low' | 'Medium' | 'High';
  trust?: number;
  base?: number;
  effects?: RiskEffect[];
  marks?: TextMark[];
  note?: string;
}

export function analyseText(input: string): AnalyseResult {
  const problem = checkText(input);
  if (problem) return { problem };
  const long = input.length > 5000;
  const text = input.slice(0, 5000);
  const lower = text.toLowerCase();
  const w = words(text);
  const marks: TextMark[] = [];
  const effects: RiskEffect[] = [];
  const add = (label: string, points: number) => {
    if (points) effects.push({ label, points: Math.round(points) });
  };

  let pos = 0;
  let neg = 0;
  w.forEach((word, i) => {
    let dir = POSITIVE.has(word) ? 1 : NEGATIVE.has(word) ? -1 : 0;
    if (!dir) return;
    if (NEGATORS.has(w[i - 1]) || NEGATORS.has(w[i - 2])) dir = -dir;
    if (dir > 0) pos++;
    else neg++;
    marks.push({ term: word, type: dir > 0 ? 'pos' : 'neg' });
  });

  const positivity = Math.round(50 + (50 * (pos - neg)) / (pos + neg + 1));
  const sentiment =
    positivity >= 60 ? 'positive' : positivity <= 40 ? 'negative' : 'neutral';

  const base = 15;
  add('Exclamation marks', Math.min(25, 5 * (text.match(/!/g) || []).length));
  const caps = text.match(/\b[A-Z]{3,}\b/g) || [];
  add('Words in capital letters', Math.min(20, 7 * caps.length));
  caps.forEach((c) => marks.push({ term: c.toLowerCase(), type: 'fake' }));

  const hype = HYPE.filter((h) => lower.includes(h));
  add('Extreme wording', Math.min(30, 12 * hype.length));
  const promo = PROMO.filter((h) => lower.includes(h));
  add('Promotional wording or links', Math.min(35, 20 * promo.length));
  [...hype, ...promo].forEach((term) => marks.push({ term, type: 'fake' }));

  const counts: Record<string, number> = {};
  keywords(text).forEach((k) => {
    counts[k] = (counts[k] || 0) + 1;
  });
  const repeated = Object.keys(counts).filter(
    (k) =>
      counts[k] >= 3 ||
      new RegExp('\\b' + k + '\\W+' + k + '\\b', 'i').test(text)
  );
  add('Repeated words', Math.min(24, 12 * repeated.length));
  repeated.forEach((term) => marks.push({ term, type: 'fake' }));
  if (w.length < 7) add('Very short and general', 10);
  if (DETAIL.test(text)) add('Concrete details (time, part, size)', -10);

  const risk = Math.max(
    0,
    Math.min(100, base + effects.reduce((s, e) => s + e.points, 0))
  );
  return {
    sentiment,
    positivity,
    risk,
    level: riskLevel(risk),
    trust: reviewTrust(risk),
    base,
    effects,
    marks,
    note: long ? 'Only the first 5,000 characters were scored.' : '',
  };
}

// ---------- Recommendations: TF-IDF word similarity ----------
function tfidf(products: Product[]): Record<string, number>[] {
  const docs = products.map((p) => keywords(p.name + ' ' + p.description));
  const df: Record<string, number> = {};
  docs.forEach((d) =>
    new Set(d).forEach((t) => {
      df[t] = (df[t] || 0) + 1;
    })
  );
  return docs.map((d) => {
    const v: Record<string, number> = {};
    d.forEach((t) => {
      v[t] = (v[t] || 0) + (Math.log((1 + docs.length) / (1 + df[t])) + 1);
    });
    return v;
  });
}

function cosine(
  a: Record<string, number>,
  b: Record<string, number>
): { value: number; shared: string[] } {
  let dot = 0;
  const shared: string[] = [];
  for (const t in a) {
    if (b[t]) {
      dot += a[t] * b[t];
      shared.push(t);
    }
  }
  const len = (v: Record<string, number>) =>
    Math.sqrt(Object.values(v).reduce((s, x) => s + x * x, 0));
  const denom = len(a) * len(b);
  return { value: dot && denom ? dot / denom : 0, shared };
}

export interface Recommendation {
  product: Product;
  score: number;
  own: number;
  value: number;
  shared: string[];
}

export function recommend(
  product: Product,
  products: Product[],
  reviews: Review[],
  limit = 3
): Recommendation[] {
  const score = (p: Product) =>
    summary(reviews.filter((r) => r.productId === p.id)).trueScore;
  const own = score(product);
  if (own === null) return [];
  const vectors = tfidf(products);
  const mine = vectors[products.findIndex((p) => p.id === product.id)];
  return products
    .map((p, i) => ({
      product: p,
      score: score(p),
      ...cosine(mine, vectors[i]),
    }))
    .filter(
      (x): x is { product: Product; score: number; value: number; shared: string[] } =>
        x.product.id !== product.id &&
        x.product.category === product.category &&
        x.score !== null &&
        x.score > own
    )
    .sort((a, b) => b.value - a.value || b.score - a.score)
    .slice(0, limit)
    .map((x) => ({ ...x, own }));
}
