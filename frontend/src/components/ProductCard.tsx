import { useEffect, useRef, useState } from 'react';
import { Heart, MapPin, Star } from 'lucide-react';
import type { Product, Review } from '../lib/scoring';
import { summary } from '../lib/scoring';
import { isStudioImage, PHOTO_FILTER, resolveProductImage } from '../lib/store';

interface ProductCardProps {
  product: Product;
  categoryName: string;
  reviews: Review[];
  isSaved: boolean;
  scoreMode?: 'true' | 'raw';
  index?: number;
  onToggleSave: (productId: string) => void;
  onOpenProduct: (productId: string, sourceRect: DOMRect, imgSrc: string) => void;
}

export function ProductCard({
  product,
  categoryName,
  reviews,
  isSaved,
  scoreMode = 'true',
  index = 0,
  onToggleSave,
  onOpenProduct,
}: ProductCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const imgBoxRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [popping, setPopping] = useState(false);

  const s = summary(reviews);
  const imgSrc = resolveProductImage(product);
  const displayedScore =
    scoreMode === 'raw' ? s.unweighted : s.trueScore;
  // Stars follow the TrueScore (0-100 shown on a 5-star scale)
  const stars = s.enough && s.trueScore !== null ? Math.round(s.trueScore / 20) : 0;

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleOpen = () => {
    const rect = (imgBoxRef.current || cardRef.current)?.getBoundingClientRect();
    if (rect) {
      onOpenProduct(product.id, rect, imgSrc);
    }
  };

  return (
    <article
      ref={cardRef}
      onClick={handleOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      className="ts-product-card group relative aspect-[203/268] overflow-hidden cursor-pointer select-none bg-surface"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(40px)',
        transition: `opacity 0.75s cubic-bezier(0.16, 1, 0.3, 1) ${(index % 4) * 90}ms, transform 0.75s cubic-bezier(0.16, 1, 0.3, 1) ${(index % 4) * 90}ms, box-shadow 0.55s cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {/* Full-bleed studio backdrop + product photo */}
      <div
        ref={imgBoxRef}
        className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_38%,#f5f5f7_0%,#dedee3_72%,#c6c6ce_100%)]"
      >
        {isStudioImage(imgSrc) ? (
          <img
            src={imgSrc}
            alt={product.name}
            className="ts-card-img w-[82%] h-[78%] object-contain -translate-y-4 drop-shadow-[0_18px_24px_rgba(0,0,0,0.18)]"
          />
        ) : (
          <img
            src={imgSrc}
            alt={product.name}
            loading="lazy"
            className="ts-card-img absolute inset-0 w-full h-full object-cover"
            style={{ filter: PHOTO_FILTER }}
          />
        )}
      </div>

      {/* Bottom darkening gradient for crisp legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(22,22,24,0.10) 0%, rgba(22,22,24,0.04) 30%, rgba(22,22,24,0.35) 58%, rgba(22,22,24,0.92) 100%)',
        }}
      />

      {/* Top-left frosted score/price badge */}
      <div
        className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-[6px] border border-white/15 text-[11.5px] font-semibold text-white tabular-nums"
        style={{
          backgroundColor: 'rgba(28, 28, 31, 0.72)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }}
      >
        {s.enough && displayedScore !== null ? (
          <>
            <span>{scoreMode === 'raw' ? 'Raw' : 'TrueScore'} {displayedScore.toFixed(0)}</span>
            <span className="opacity-60 font-normal">
              {product.price ? ` · $${product.price}` : '/100'}
            </span>
          </>
        ) : (
          <span>{s.count} reviews</span>
        )}
      </div>

      {/* Top-right 30px white heart save button */}
      <button
        type="button"
        aria-pressed={isSaved}
        aria-label={`Save ${product.name}`}
        onClick={(e) => {
          e.stopPropagation();
          setPopping(true);
          window.setTimeout(() => setPopping(false), 380);
          onToggleSave(product.id);
        }}
        className={`absolute top-3 right-3 z-10 w-[30px] h-[30px] rounded-full bg-[#1c1c1f]/70 backdrop-blur-sm border border-white/15 flex items-center justify-center cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.3)] transition-transform ${
          popping ? 'heart-pop' : ''
        }`}
      >
        <Heart
          className="w-4 h-4 transition-colors"
          strokeWidth={1.8}
          color={isSaved ? '#ff4d5e' : '#f4f4f6'}
          fill={isSaved ? '#ff4d5e' : 'none'}
        />
      </button>

      {/* Bottom-left metadata & star rating */}
      <div className="absolute inset-x-3.5 bottom-3.5 z-10 text-white">
        <h3 className="m-0 text-[15.5px] font-semibold leading-snug truncate">
          {product.name}
        </h3>
        <div className="mt-1 flex items-center gap-1 text-[12px] text-white/85">
          <MapPin className="w-3 h-3 shrink-0 opacity-85" strokeWidth={1.75} />
          <span className="truncate">
            {categoryName} · {s.count} reviews
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-1.5">
          <div
            className="flex items-center gap-0.5"
            role="img"
            aria-label={`${stars} out of 5 stars`}
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className="w-3 h-3"
                fill={i < stars ? '#f7c325' : 'none'}
                color={i < stars ? '#f7c325' : 'rgba(255,255,255,0.45)'}
              />
            ))}
          </div>
          <span className="text-[11.5px] font-medium text-white/95 tabular-nums">
            {s.enough && s.trueScore !== null && s.unweighted !== null
              ? `${s.trueScore.toFixed(0)} vs ${s.unweighted.toFixed(0)} raw`
              : 'Needs 5+ reviews'}
          </span>
        </div>
      </div>
    </article>
  );
}
