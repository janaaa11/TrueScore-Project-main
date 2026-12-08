import type { Category, Product, Review, TrueScoreData } from './scoring';

export function downloadFile(name: string, content: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href =
    typeof content === 'string' && content.startsWith('data:')
      ? content
      : URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
}

export function toCSV(
  head: string[],
  rows: (string | number | null | undefined)[][],
  exampleLabel = ''
): string {
  const cell = (v: string | number | null | undefined) => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const lines = [head, ...rows].map((r) => r.map(cell).join(','));
  if (exampleLabel) lines.unshift(cell(exampleLabel));
  return lines.join('\r\n');
}

// Small CSV reader that understands quotes and line breaks inside quotes
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const cleaned = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < cleaned.length; i++) {
    const c = cleaned[i];
    if (quoted) {
      if (c === '"' && cleaned[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const newId = (prefix: string) =>
  prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function cleanProduct(
  f: Record<string, string | number | undefined>
): { item?: Product; error?: string } {
  const name = String(f.name || '').trim();
  const category = slug(String(f.category || ''));
  if (!name || !category) return { error: 'name and category are required' };
  const item: Product = {
    id: String(f.id || '').trim() || newId('p'),
    name,
    category,
    description: String(f.description || '').trim(),
  };
  if (f.price !== undefined && String(f.price).trim() !== '') {
    if (!(Number(f.price) >= 0)) return { error: 'price must be a number' };
    item.price = Number(f.price);
  }
  if (f.image) item.image = String(f.image).trim();
  return { item };
}

export function cleanReview(
  f: Record<string, string | number | undefined>,
  data: TrueScoreData
): { item?: Review; error?: string } {
  const text = String(f.text || '').trim();
  const sentiment = String(f.sentiment || '').trim().toLowerCase();
  const toNum = (v: string | number | undefined) =>
    String(v ?? '').trim() === '' ? NaN : Number(v);
  const positivity = toNum(f.positivity);
  const fakeProbability = toNum(f.fakeProbability);
  if (!data.products.some((p) => p.id === f.productId))
    return { error: 'unknown productId' };
  if (!text) return { error: 'text is required' };
  if (!data.sentimentClasses.includes(sentiment))
    return {
      error: 'sentiment must be one of ' + data.sentimentClasses.join(', '),
    };
  if (!(positivity >= 0 && positivity <= 100))
    return { error: 'positivity must be 0 to 100' };
  if (!(fakeProbability >= 0 && fakeProbability <= 1))
    return { error: 'fakeProbability must be 0 to 1' };
  const item: Review = {
    id: String(f.id || '').trim() || newId('r'),
    productId: String(f.productId),
    text,
    sentiment,
    positivity,
    fakeProbability,
  };
  if (String(f.rating ?? '').trim() !== '') {
    const rating = Number(f.rating);
    if (!(rating >= 1 && rating <= 5))
      return { error: 'rating must be 1 to 5' };
    item.rating = rating;
  }
  const date = String(f.date || '').trim();
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
      return { error: 'date must be YYYY-MM-DD' };
    item.date = date;
  }
  return { item };
}

export function upsert<T extends { id: string }>(list: T[], item: T) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) list.push(item);
  else list[i] = item;
}

export function addCategory(data: TrueScoreData, id: string) {
  if (!data.categories.some((c: Category) => c.id === id)) {
    data.categories.push({
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
    });
  }
}

export function importCSV(
  text: string,
  kind: 'products' | 'reviews',
  data: TrueScoreData
): { count?: number; error?: string } {
  const [head, ...rows] = parseCSV(text);
  if (!head || !rows.length) return { error: 'The file has no data rows.' };
  const keys = head.map((h) => h.trim());
  const items: (Product | Review)[] = [];
  for (let i = 0; i < rows.length; i++) {
    const fields = Object.fromEntries(keys.map((k, j) => [k, rows[i][j] ?? '']));
    const result =
      kind === 'products' ? cleanProduct(fields) : cleanReview(fields, data);
    if (result.error)
      return { error: `Row ${i + 2}: ${result.error}. Nothing was imported.` };
    if (result.item) items.push(result.item);
  }
  items.forEach((item) => {
    if (kind === 'products') {
      const p = item as Product;
      upsert(data.products, p);
      addCategory(data, p.category);
    } else {
      upsert(data.reviews, item as Review);
    }
  });
  return { count: items.length };
}
