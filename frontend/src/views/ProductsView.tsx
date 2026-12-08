import { useMemo, useState } from 'react';
import { Footprints, Headphones, LayoutGrid, Sparkles, Watch } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { summary, type TrueScoreData } from '../lib/scoring';

interface ProductsViewProps {
  data: TrueScoreData;
  initialCategory?: string;
  exampleLabel: string;
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onOpenProduct: (id: string, rect: DOMRect, imgSrc: string) => void;
}

const CAT_ICON: Record<string, typeof LayoutGrid> = {
  all: LayoutGrid,
  audio: Headphones,
  watches: Watch,
  beauty: Sparkles,
  footwear: Footprints,
};

export function ProductsView({
  data,
  initialCategory = 'all',
  exampleLabel,
  savedIds,
  onToggleSave,
  onOpenProduct,
}: ProductsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory || 'all');
  const [sortBy, setSortBy] = useState<'true' | 'count' | 'name'>('true');

  const categoryName = (id: string) =>
    data.categories.find((c) => c.id === id)?.name || id;

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = data.products
      .filter(
        (p) =>
          (category === 'all' || p.category === category) &&
          (p.name + ' ' + p.description).toLowerCase().includes(q)
      )
      .map((p) => {
        const reviews = data.reviews.filter((r) => r.productId === p.id);
        return { p, reviews, s: summary(reviews) };
      });

    items.sort((a, b) => {
      if (sortBy === 'name') return a.p.name.localeCompare(b.p.name);
      if (sortBy === 'count') return b.s.count - a.s.count;
      return (b.s.trueScore ?? -1) - (a.s.trueScore ?? -1);
    });
    return items;
  }, [category, data, query, sortBy]);

  return (
    <div
      className="pt-[108px] pb-24 min-h-screen"
      style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1
            className="font-serif-display m-0 text-ink"
            style={{ fontSize: 'clamp(30px, 3vw, 44px)' }}
          >
            Products
          </h1>
          {exampleLabel && (
            <p className="text-[12.5px] text-highlight font-medium mt-1 mb-0">
              {exampleLabel}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
            <span>Search</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or description"
              className="rounded-[12px] border border-line bg-field px-3.5 py-2 text-[14px] text-ink min-w-[220px]"
            />
          </label>
          <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
            <span>Sort by</span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'true' | 'count' | 'name')
              }
              className="rounded-[12px] border border-line bg-field px-3.5 py-2 text-[14px] text-ink"
            >
              <option value="true">Highest TrueScore</option>
              <option value="count">Most reviews</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Category icon tabs */}
      <div
        role="group"
        aria-label="Category"
        className="flex gap-6 overflow-x-auto border-b border-line mb-6"
      >
        {[{ id: 'all', name: 'All' }, ...data.categories].map((c) => {
          const Icon = CAT_ICON[c.id] || LayoutGrid;
          const active = c.id === category;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCategory(c.id)}
              className={`flex flex-col items-center gap-1.5 pb-3 px-2 bg-transparent border-0 border-b-[2.5px] cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'border-accent text-ink font-semibold'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              <Icon className="w-6 h-6" strokeWidth={1.5} />
              <span className="text-[13px]">{c.name}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[13.5px] text-muted mb-5" aria-live="polite">
        {list.length} product(s)
      </p>

      {list.length ? (
        <div
          className="grid grid-cols-4 max-[1000px]:grid-cols-2"
          style={{ gap: 'clamp(14px, 2.2vw, 30px)' }}
        >
          {list.map(({ p, reviews }, idx) => (
            <ProductCard
              key={p.id}
              product={p}
              categoryName={categoryName(p.category)}
              reviews={reviews}
              isSaved={savedIds.includes(p.id)}
              index={idx}
              onToggleSave={onToggleSave}
              onOpenProduct={onOpenProduct}
            />
          ))}
        </div>
      ) : (
        <div className="editorial-card p-12 text-center text-muted">
          No products match. Try another search or category.
        </div>
      )}
    </div>
  );
}
