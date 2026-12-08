import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  ChevronRight,
  Heart,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { CHART_COLORS, ChartCard } from '../components/ChartCard';
import { ProductCard } from '../components/ProductCard';
import {
  MIN_REVIEWS,
  fakeRisk,
  recommend,
  reviewTrust,
  riskLevel,
  summary,
  type TrueScoreData,
} from '../lib/scoring';
import { isStudioImage, PHOTO_FILTER, resolveProductImage } from '../lib/store';

interface ProductDetailViewProps {
  productId: string;
  data: TrueScoreData;
  exampleLabel: string;
  savedIds: string[];
  isFlying: boolean;
  onToggleSave: (id: string) => void;
  onOpenProduct: (id: string, rect: DOMRect, imgSrc: string) => void;
  onNavigate: (hash: string) => void;
}

export function ProductDetailView({
  productId,
  data,
  exampleLabel,
  savedIds,
  isFlying,
  onToggleSave,
  onOpenProduct,
  onNavigate,
}: ProductDetailViewProps) {
  const reviewsRef = useRef<HTMLElement>(null);
  const [riskFilter, setRiskFilter] = useState('');
  const [sentFilter, setSentFilter] = useState('');
  const [scoreMode, setScoreMode] = useState<'true' | 'raw'>('true');
  const [verifiedAck, setVerifiedAck] = useState(false);

  const product = data.products.find((p) => p.id === productId);
  const reviews = useMemo(
    () => data.reviews.filter((r) => r.productId === productId),
    [data.reviews, productId]
  );

  const [popping, setPopping] = useState(false);

  useEffect(() => {
    setRiskFilter('');
    setSentFilter('');
    setVerifiedAck(false);
  }, [productId]);

  if (!product) {
    return (
      <div
        className="pt-28 pb-24 text-center"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        <div className="editorial-card p-12 max-w-lg mx-auto">
          <h1 className="font-serif-display text-3xl text-ink mb-3">
            Product not found
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('#/products')}
            className="px-5 py-2.5 rounded-full bg-accent text-on-accent text-sm font-semibold border-0 cursor-pointer"
          >
            See all products
          </button>
        </div>
      </div>
    );
  }

  const s = summary(reviews);
  const recs = recommend(product, data.products, data.reviews);
  const categoryName =
    data.categories.find((c) => c.id === product.category)?.name ||
    product.category;
  const imgSrc = resolveProductImage(product);
  const isSaved = savedIds.includes(product.id);

  const filteredReviews = reviews
    .filter(
      (r) =>
        (!riskFilter ||
          riskLevel(fakeRisk(r.fakeProbability)) === riskFilter) &&
        (!sentFilter || r.sentiment === sentFilter)
    )
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const activeScore =
    scoreMode === 'true' ? s.trueScore : s.unweighted;
  const avgTrust = reviews.length
    ? Math.round(
        reviews.reduce(
          (acc, r) => acc + reviewTrust(fakeRisk(r.fakeProbability)),
          0
        ) / reviews.length
      )
    : 0;

  return (
    <div className="relative min-h-screen text-ink">
      {/* 290px Peach Band at Top */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[380px] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(197,203,246,0.16),transparent)] pointer-events-none"
      />

      <div
        className="relative z-10 pt-[98px] pb-20"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted mb-6 detail-stagger"
          style={{ animationDelay: '200ms' }}
        >
          <button
            type="button"
            onClick={() => onNavigate('#/home')}
            className="bg-transparent border-0 p-0 text-ink font-medium hover:text-highlight cursor-pointer"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <button
            type="button"
            onClick={() => onNavigate('#/products')}
            className="bg-transparent border-0 p-0 text-ink font-medium hover:text-highlight cursor-pointer"
          >
            Products
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <button
            type="button"
            onClick={() =>
              onNavigate(`#/products/${encodeURIComponent(product.category)}`)
            }
            className="bg-transparent border-0 p-0 text-ink font-medium hover:text-highlight cursor-pointer"
          >
            {categoryName}
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <span className="text-faint">{product.name}</span>
        </nav>

        {/* 2-Column Hero Detail Grid (1.18fr / 1fr) */}
        <div className="grid grid-cols-1 min-[1001px]:grid-cols-[1.18fr_1fr] gap-10 items-start">
          {/* Left Column: Main photo target + 3 detail tiles */}
          <div>
            <div
              id="detail-hero-target"
              className="relative w-full aspect-[512/445] rounded-[10px] overflow-hidden flex items-center justify-center bg-[radial-gradient(circle_at_50%_38%,#f5f5f7_0%,#dedee3_72%,#c6c6ce_100%)] shadow-[0_18px_46px_rgba(0,0,0,0.16)]"
              style={{
                opacity: isFlying ? 0 : 1,
                transition: 'opacity 0.2s ease',
              }}
            >
              {isStudioImage(imgSrc) ? (
                <img
                  src={imgSrc}
                  alt={product.name}
                  className="w-[78%] h-[78%] object-contain drop-shadow-[0_22px_32px_rgba(0,0,0,0.18)]"
                />
              ) : (
                <img
                  src={imgSrc}
                  alt={product.name}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ filter: PHOTO_FILTER }}
                />
              )}
              <button
                type="button"
                aria-pressed={isSaved}
                aria-label={`Save ${product.name}`}
                onClick={() => {
                  setPopping(true);
                  window.setTimeout(() => setPopping(false), 380);
                  onToggleSave(product.id);
                }}
                className={`absolute top-4 right-4 w-9 h-9 rounded-full bg-[#1c1c1f]/70 backdrop-blur-sm border border-white/15 flex items-center justify-center cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.3)] ${
                  popping ? 'heart-pop' : ''
                }`}
              >
                <Heart
                  className="w-4 h-4"
                  strokeWidth={1.8}
                  color={isSaved ? '#ff4d5e' : '#f4f4f6'}
                  fill={isSaved ? '#ff4d5e' : 'none'}
                />
              </button>
            </div>

            {/* Three compact preview/metric tiles below main photo */}
            <div
              className="grid grid-cols-3 gap-4 mt-4 detail-stagger"
              style={{ animationDelay: '320ms' }}
            >
              <div className="rounded-[10px] bg-surface border border-line p-4 transition-transform duration-300 hover:-translate-y-1">
                <div className="text-[11.5px] text-faint uppercase tracking-wider">
                  TrueScore
                </div>
                <div className="text-[26px] font-bold text-ink tabular-nums mt-0.5">
                  {s.enough && s.trueScore !== null
                    ? s.trueScore.toFixed(0)
                    : '—'}
                </div>
                <div className="text-[12px] text-muted">Weighted / 100</div>
              </div>
              <div className="rounded-[10px] bg-surface border border-line p-4 transition-transform duration-300 hover:-translate-y-1">
                <div className="text-[11.5px] text-faint uppercase tracking-wider">
                  Plain Average
                </div>
                <div className="text-[26px] font-bold text-ink tabular-nums mt-0.5">
                  {s.enough && s.unweighted !== null
                    ? s.unweighted.toFixed(0)
                    : '—'}
                </div>
                <div className="text-[12px] text-muted">Unweighted</div>
              </div>
              <div className="rounded-[10px] bg-accent text-on-accent p-4 transition-transform duration-300 hover:-translate-y-1">
                <div className="text-[11.5px] text-on-accent/70 uppercase tracking-wider">
                  Reviews
                </div>
                <div className="text-[26px] font-bold tabular-nums mt-0.5">
                  {s.count}
                </div>
                <div className="text-[12px] text-on-accent/75">
                  {s.highShare !== null ? `${s.highShare.toFixed(0)}% high risk` : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Title, description, interactive score card, trust row, metrics */}
          <div className="space-y-6">
            <div
              className="detail-stagger"
              style={{ animationDelay: '250ms' }}
            >
              <h1
                className="font-serif-display m-0 text-ink leading-tight"
                style={{ fontSize: 'clamp(30px, 2.8vw, 40px)' }}
              >
                {product.name}
              </h1>
              <div className="mt-2 flex items-center gap-2 text-[13.5px] text-muted">
                <span>{categoryName}</span>
                {product.price !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-ink tabular-nums">
                      ${Number(product.price).toFixed(2)}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{s.count} reviews</span>
              </div>
            </div>

            <div
              className="detail-stagger"
              style={{ animationDelay: '320ms' }}
            >
              <h2 className="font-serif-display text-[20px] text-ink m-0 mb-1.5">
                About {product.name}
              </h2>
              <p className="text-[14.5px] text-muted leading-relaxed m-0">
                {product.description}
              </p>
            </div>

            {/* Interactive Score Card (Krung booking card aesthetic) */}
            <div
              className="editorial-card p-6 detail-stagger"
              style={{ animationDelay: '390ms' }}
            >
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <div className="tabular-nums">
                  <span className="text-[28px] font-bold text-ink">
                    {s.enough && activeScore !== null
                      ? activeScore.toFixed(0)
                      : '—'}
                  </span>
                  <span className="text-[14px] text-muted ml-1.5">
                    / 100 {scoreMode === 'true' ? 'TrueScore' : 'Unweighted'}
                  </span>
                </div>
                {exampleLabel && (
                  <span className="text-[11.5px] font-medium text-highlight">
                    Estimate
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-[12px] bg-surface mb-4">
                <button
                  type="button"
                  onClick={() => setScoreMode('true')}
                  className={`py-2.5 px-3 rounded-[9px] text-left border-0 cursor-pointer transition-all ${
                    scoreMode === 'true'
                      ? 'bg-accent/15 ring-1 ring-accent/40 text-ink'
                      : 'bg-transparent text-muted'
                  }`}
                >
                  <div className="text-[11px] uppercase tracking-wider opacity-70">
                    Weighted
                  </div>
                  <div className="text-[15px] font-semibold tabular-nums">
                    TrueScore {s.enough ? s.trueScore?.toFixed(0) : '—'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setScoreMode('raw')}
                  className={`py-2.5 px-3 rounded-[9px] text-left border-0 cursor-pointer transition-all ${
                    scoreMode === 'raw'
                      ? 'bg-accent/15 ring-1 ring-accent/40 text-ink'
                      : 'bg-transparent text-muted'
                  }`}
                >
                  <div className="text-[11px] uppercase tracking-wider opacity-70">
                    Plain Average
                  </div>
                  <div className="text-[15px] font-semibold tabular-nums">
                    Unweighted {s.enough ? s.unweighted?.toFixed(0) : '—'}
                  </div>
                </button>
              </div>

              {!s.enough && (
                <p className="text-[13px] text-danger mb-3">
                  Not enough reviews. At least {MIN_REVIEWS} are needed for a
                  score.
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setVerifiedAck(true);
                  reviewsRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full py-3 px-6 rounded-full text-[14.5px] font-semibold border-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: verifiedAck ? '#2f9e6f' : '#c5cbf6',
                  color: verifiedAck ? '#ffffff' : '#1c1c1f',
                }}
              >
                {verifiedAck ? (
                  <span className="inline-flex items-center gap-1.5">
                    Viewing {s.count} Reviews <Check className="w-4 h-4" />
                  </span>
                ) : (
                  'Inspect All Reviews'
                )}
              </button>
            </div>

            {/* Trust summary row between hairlines */}
            <div
              className="py-4 border-y border-line flex flex-wrap items-center justify-between gap-4 detail-stagger"
              style={{ animationDelay: '460ms' }}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[20px] font-bold text-ink tabular-nums">
                    {avgTrust}
                  </span>
                  <span className="text-[12.5px] text-muted">
                    avg Review Trust ({s.count} reviews)
                  </span>
                </div>
                <div
                  className="flex items-center gap-1 mt-1"
                  role="img"
                  aria-label={`Average review trust ${avgTrust} out of 100`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-3.5 h-3.5"
                      fill={i < Math.round(avgTrust / 20) ? '#8794f3' : 'none'}
                      color={i < Math.round(avgTrust / 20) ? '#8794f3' : 'rgba(255,255,255,0.3)'}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('#/test')}
                className="px-4 py-1.5 rounded-full border border-line-strong bg-transparent text-[12.5px] font-semibold text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
              >
                Test a review
              </button>
            </div>

            {/* 3x2 Thin-line summary indicators */}
            <div
              className="grid grid-cols-3 gap-4 detail-stagger"
              style={{ animationDelay: '520ms' }}
            >
              {[
                {
                  icon: ShieldCheck,
                  label: `${
                    s.highShare !== null ? (100 - s.highShare).toFixed(0) : '—'
                  }% Low/Med risk`,
                },
                {
                  icon: Sparkles,
                  label: `${
                    s.positiveShare !== null ? s.positiveShare.toFixed(0) : '—'
                  }% Positive`,
                },
                {
                  icon: TrendingUp,
                  label:
                    s.trueScore !== null && s.unweighted !== null
                      ? `${s.trueScore - s.unweighted >= 0 ? '+' : ''}${(
                          s.trueScore - s.unweighted
                        ).toFixed(1)} delta`
                      : 'No delta',
                },
                {
                  icon: Activity,
                  label: `${s.count} Total reviews`,
                },
                {
                  icon: Award,
                  label: `${recs.length} Higher matches`,
                },
                {
                  icon: Layers,
                  label: categoryName,
                },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2 text-[12.5px] text-muted"
                >
                  <Icon className="w-4 h-4 shrink-0 text-ink" strokeWidth={1.6} />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Product Charts */}
        <section className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {s.enough && s.trueScore !== null && s.unweighted !== null && (
            <ChartCard
              defaultNote={exampleLabel}
              spec={{
                title: 'TrueScore gauge',
                file: `product_${product.id}_gauge`,
                type: 'doughnut',
                height: 200,
                takeaway: `The weighted score is ${s.trueScore.toFixed(0)} out of 100.`,
                labels: ['TrueScore', 'Remaining to 100'],
                head: ['Measure', 'Score (0-100)'],
                rows: [
                  ['TrueScore', +s.trueScore.toFixed(1)],
                  ['Unweighted', +s.unweighted.toFixed(1)],
                ],
                datasets: [
                  {
                    label: 'Score',
                    data: [
                      +s.trueScore.toFixed(1),
                      +(100 - s.trueScore).toFixed(1),
                    ],
                    colors: [CHART_COLORS.trueScore, '#323237'],
                  },
                ],
                options: {
                  circumference: 180,
                  rotation: -90,
                  cutout: '68%',
                },
              }}
            />
          )}

          {reviews.length > 0 && (
            <>
              <ChartCard
                defaultNote={exampleLabel}
                spec={{
                  title: 'Sentiment of reviews',
                  file: `product_${product.id}_sentiment`,
                  xTitle: 'Sentiment',
                  yTitle: 'Reviews (count)',
                  height: 200,
                  takeaway: `${s.positiveShare?.toFixed(0)}% of reviews are positive.`,
                  labels: data.sentimentClasses,
                  datasets: [
                    {
                      label: 'Reviews',
                      data: data.sentimentClasses.map(
                        (c) => reviews.filter((r) => r.sentiment === c).length
                      ),
                      colors: data.sentimentClasses.map(
                        (c) =>
                          CHART_COLORS[c as keyof typeof CHART_COLORS] as string
                      ),
                    },
                  ],
                }}
              />

              <ChartCard
                defaultNote={exampleLabel}
                spec={{
                  title: 'Fake-risk levels',
                  file: `product_${product.id}_risk`,
                  xTitle: 'Risk level',
                  yTitle: 'Reviews (count)',
                  height: 200,
                  takeaway: `${s.highShare?.toFixed(0)}% of reviews are high risk.`,
                  labels: ['Low', 'Medium', 'High'],
                  datasets: [
                    {
                      label: 'Reviews',
                      data: (['Low', 'Medium', 'High'] as const).map(
                        (l) =>
                          reviews.filter(
                            (r) =>
                              riskLevel(fakeRisk(r.fakeProbability)) === l
                          ).length
                      ),
                      colors: [
                        CHART_COLORS.Low,
                        CHART_COLORS.Medium,
                        CHART_COLORS.High,
                      ],
                    },
                  ],
                }}
              />
            </>
          )}
        </section>

        {/* Filterable Reviews List */}
        <section
          ref={reviewsRef}
          className="mt-14 rounded-[18px] bg-surface p-6 sm:p-8 border border-line"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-serif-display text-[26px] text-ink m-0">
                Reviews
              </h2>
              {exampleLabel && (
                <p className="text-[12px] text-highlight mt-1 mb-0 font-medium">
                  {exampleLabel}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
                <span>Risk</span>
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
                >
                  <option value="">All</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </label>

              <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
                <span>Sentiment</span>
                <select
                  value={sentFilter}
                  onChange={(e) => setSentFilter(e.target.value)}
                  className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
                >
                  <option value="">All</option>
                  {data.sentimentClasses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <ul className="list-none m-0 p-0 divide-y divide-line">
            {filteredReviews.length ? (
              filteredReviews.map((r) => {
                const risk = fakeRisk(r.fakeProbability);
                const level = riskLevel(risk);
                return (
                  <li
                    key={r.id}
                    className="py-4 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="flex-1 min-w-[260px]">
                      <p className="m-0 text-[14.5px] text-ink leading-relaxed">
                        {r.text}
                      </p>
                      <div className="mt-1.5 text-[12px] text-muted tabular-nums">
                        {r.rating ? `${r.rating}/5 · ` : ''}
                        {r.date || 'No date'} · {r.sentiment} ({r.positivity}) ·
                        Review Trust {reviewTrust(risk)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                        level === 'High'
                          ? 'bg-[#7f1d1d] text-danger'
                          : level === 'Medium'
                            ? 'bg-[#78350f] text-[#fcd34d]'
                            : 'bg-[#064e3b] text-success'
                      }`}
                    >
                      {level} risk · {risk}
                    </span>
                  </li>
                );
              })
            ) : (
              <li className="py-6 text-[14px] text-faint">
                No reviews match these filters.
              </li>
            )}
          </ul>
        </section>

        {/* Similar Places / Recommendations (TF-IDF) */}
        <section className="mt-16">
          <h2 className="font-serif-display text-[28px] text-ink m-0 mb-2">
            Similar Products with Higher TrueScore
          </h2>
          <p className="text-[14px] text-muted m-0 mb-7">
            Same category, higher TrueScore, ordered by shared words in name and
            description (TF-IDF).
          </p>

          {recs.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 min-[1001px]:grid-cols-3 gap-7">
              {recs.map((rec, idx) => (
                <div key={rec.product.id} className="space-y-2.5">
                  <ProductCard
                    product={rec.product}
                    categoryName={
                      data.categories.find(
                        (c) => c.id === rec.product.category
                      )?.name || rec.product.category
                    }
                    reviews={data.reviews.filter(
                      (r) => r.productId === rec.product.id
                    )}
                    isSaved={savedIds.includes(rec.product.id)}
                    index={idx}
                    onToggleSave={onToggleSave}
                    onOpenProduct={onOpenProduct}
                  />
                  <p className="text-[12.5px] text-muted m-0 tabular-nums">
                    TrueScore {rec.score.toFixed(0)} compared with{' '}
                    {rec.own.toFixed(0)}. Text similarity{' '}
                    {(100 * rec.value).toFixed(0)}%
                    {rec.shared.length
                      ? ` (shared words: ${rec.shared.slice(0, 4).join(', ')})`
                      : ''}
                    .
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[14px] bg-surface p-8 text-center text-[14px] text-muted">
              {s.enough
                ? 'No product in this category has a higher TrueScore.'
                : 'This product needs more reviews before we can recommend alternatives.'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
