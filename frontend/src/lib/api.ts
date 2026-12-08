// All backend (FastAPI) calls live in this file. Change the base URL or the
// paths here and nothing else in the site needs to change.
//
// Base URL: set VITE_API_URL in a .env.local file, for example
//   VITE_API_URL=http://${window.location.hostname}:8000
import type { Category, Product, Review, TrueScoreData } from './scoring';
import type { TrueScoreResults } from '../data/resultsData';

const BASE: string =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_URL ?? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? 'http://127.0.0.1:8000' : '') : '')).replace(/\/$/, '');

export const ENDPOINTS = {
  products: '/products', // GET -> Product[]
  reviews: '/reviews', // GET -> Review[]
  categories: '/categories', // GET -> Category[]   (optional, see below)
  modelResults: '/model-results', // GET -> TrueScoreResults (see data/resultsData.ts)
};

// The classes your sentiment model predicts. Use ['negative', 'positive'] if it has no neutral class.
export const SENTIMENT_CLASSES = ['negative', 'neutral', 'positive'];

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return (await res.json()) as T;
}

const titleCase = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export async function fetchData(): Promise<TrueScoreData> {
  const [products, reviews] = await Promise.all([
    get<Product[]>(ENDPOINTS.products),
    get<Review[]>(ENDPOINTS.reviews),
  ]);

  // /categories is optional: if it is missing, categories are built from the products.
  let categories: Category[];
  try {
    categories = await get<Category[]>(ENDPOINTS.categories);
  } catch {
    categories = [...new Set(products.map((p) => p.category))].map((id) => ({
      id,
      name: titleCase(id),
    }));
  }

  return {
    isExample: false,
    sentimentClasses: SENTIMENT_CLASSES,
    categories,
    products,
    // Make sure the two model outputs are numbers, whatever the backend sends.
    reviews: reviews.map((r) => ({
      ...r,
      positivity: Number(r.positivity),
      fakeProbability: Number(r.fakeProbability),
    })),
  };
}

export async function fetchResults(): Promise<TrueScoreResults> {
  const r = await get<TrueScoreResults>(ENDPOINTS.modelResults);
  return { ...r, isExample: false };
}

export interface LiveAnalyseResponse {
  sentiment: 'negative' | 'neutral' | 'positive';
  positivity: number;
  fakeProbability: number;
  isFake: boolean;
  trueScoreContribution: number;
}

export async function analyseReview(text: string): Promise<LiveAnalyseResponse> {
  const res = await fetch(`${BASE}/analyse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`/analyse returned ${res.status}`);
  return (await res.json()) as LiveAnalyseResponse;
}


