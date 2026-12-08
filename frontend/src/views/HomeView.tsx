import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CinematicHero, type HeroSearchState } from '../components/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { CHART_COLORS, ChartCard } from '../components/ChartCard';
import {
  fakeRisk,
  riskLevel,
  summary,
  type TrueScoreData,
} from '../lib/scoring';
import { resolveProductImage, type HistoryItem, type SessionUser } from '../lib/store';

interface HomeViewProps {
  data: TrueScoreData;
  isExample: boolean;
  exampleLabel: string;
  savedIds: string[];
  history: HistoryItem[];
  user: SessionUser | null;
  onToggleSave: (id: string) => void;
  onOpenProduct: (id: string, rect: DOMRect, imgSrc: string) => void;
  onNavigate: (hash: string) => void;
}

export function HomeView({
  data,
  isExample,
  exampleLabel,
  savedIds,
  history,
  user,
  onToggleSave,
  onOpenProduct,
  onNavigate,
}: HomeViewProps) {
  const staysRef = useRef<HTMLElement>(null);
  const [searchState, setSearchState] = useState<HeroSearchState>({
    query: '',
    category: 'all',
    scoreMode: 'true',
    riskFilter: 'all',
  });

  // Stats for all products with enough reviews
  const stats = useMemo(
    () =>
      data.products
        .map((p) => ({
          p,
          reviews: data.reviews.filter((r) => r.productId === p.id),
          ...summary(data.reviews.filter((r) => r.productId === p.id)),
        }))
        .filter((x) => x.enough && x.trueScore !== null),
    [data]
  );

  // Hero product: the one where weighting changes the score the most
  const heroProduct = useMemo(
    () =>
      [...stats].sort(
        (a, b) =>
          Math.abs((b.trueScore ?? 0) - (b.unweighted ?? 0)) -
          Math.abs((a.trueScore ?? 0) - (a.unweighted ?? 0))
      )[0],
    [stats]
  );

  const topProducts = useMemo(
    () =>
      [...stats]
        .sort((a, b) => (b.trueScore ?? 0) - (a.trueScore ?? 0))
        .slice(0, 4),
    [stats]
  );

  // Filtered product grid (shows all 8 products matching hero search bar)
  const filteredProducts = useMemo(() => {
    const q = searchState.query.trim().toLowerCase();
    return data.products
      .map((p) => {
        const allReviews = data.reviews.filter((r) => r.productId === p.id);
        const scopedReviews =
          searchState.riskFilter === 'all'
            ? allReviews
            : allReviews.filter(
                (r) =>
                  riskLevel(fakeRisk(r.fakeProbability)).toLowerCase() ===
                  searchState.riskFilter
              );
        return { p, reviews: scopedReviews };
      })
      .filter(({ p }) => {
        const matchCat =
          searchState.category === 'all' || p.category === searchState.category;
        const matchQ =
          !q || (p.name + ' ' + p.description).toLowerCase().includes(q);
        return matchCat && matchQ;
      });
  }, [data, searchState]);

  // Interactive Unweighted / TrueScore weight demo
  const [demoWeighted, setDemoWeighted] = useState(false);
  const [animatedScore, setAnimatedScore] = useState<number>(
    heroProduct?.unweighted ?? 0
  );

  useEffect(() => {
    if (!heroProduct) return;
    const target = demoWeighted
      ? heroProduct.trueScore ?? 0
      : heroProduct.unweighted ?? 0;
    let current = animatedScore;
    const timer = window.setInterval(() => {
      current += (target - current) * 0.25;
      if (Math.abs(target - current) < 0.35) {
        setAnimatedScore(target);
        window.clearInterval(timer);
      } else {
        setAnimatedScore(current);
      }
    }, 30);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoWeighted, heroProduct?.p.id]);

  useEffect(() => {
    if (heroProduct) {
      setAnimatedScore(
        demoWeighted
          ? heroProduct.trueScore ?? 0
          : heroProduct.unweighted ?? 0
      );
    }
  }, [heroProduct, demoWeighted]);

  const sampleReviews = useMemo(() => {
    if (!heroProduct) return [];
    const sorted = [...heroProduct.reviews].sort(
      (a, b) => b.fakeProbability - a.fakeProbability
    );
    return [...sorted.slice(0, 3), ...sorted.slice(-3)];
  }, [heroProduct]);

  const categoryName = (id: string) =>
    data.categories.find((c) => c.id === id)?.name || id;

  // Chart previews data
  const fiveChanged = useMemo(
    () =>
      [...stats]
        .sort(
          (a, b) =>
            Math.abs((b.trueScore ?? 0) - (b.unweighted ?? 0)) -
            Math.abs((a.trueScore ?? 0) - (a.unweighted ?? 0))
        )
        .slice(0, 5),
    [stats]
  );

  const riskCounts = useMemo(() => {
    const levels: ('Low' | 'Medium' | 'High')[] = ['Low', 'Medium', 'High'];
    return levels.map(
      (l) =>
        data.reviews.filter(
          (r) => riskLevel(fakeRisk(r.fakeProbability)) === l
        ).length
    );
  }, [data.reviews]);

  const round1 = (v: number | null) => (v === null ? null : +v.toFixed(1));

  return (
    <div className="w-full">
      {/* 1. Full-Bleed Cinematic 3-Slide Hero with Clouds & Search Bar */}
      <CinematicHero
        categories={data.categories}
        searchState={searchState}
        onChangeSearch={setSearchState}
        onSubmitSearch={() => {
          staysRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* 2. Products Grid pulled up into the hero peach fade (-17vh, -8vh mobile) */}
      <section
        ref={staysRef}
        className="relative z-10 -mt-[17vh] max-[640px]:-mt-[8vh] pb-16"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <h2
              className="font-serif-display m-0 font-normal text-ink leading-tight"
              style={{ fontSize: 'clamp(26px, 2.45vw, 36px)' }}
            >
              Recommended Products by TrueScore
            </h2>
            {isExample && (
              <p className="mt-1 mb-0 text-[12.5px] text-muted">
                {exampleLabel} · {data.products.length} products · {data.reviews.length} reviews
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('#/products')}
            className="px-5 py-2 rounded-[20px] border-[1.4px] border-accent bg-transparent text-ink text-[13.5px] font-medium cursor-pointer transition-colors duration-250 hover:bg-accent hover:text-on-accent whitespace-nowrap shrink-0"
          >
            See All
          </button>
        </div>

        {filteredProducts.length ? (
          <div
            className="grid grid-cols-4 max-[1000px]:grid-cols-2"
            style={{ gap: 'clamp(14px, 2.2vw, 30px)' }}
          >
            {filteredProducts.map(({ p, reviews }, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                categoryName={categoryName(p.category)}
                reviews={reviews}
                isSaved={savedIds.includes(p.id)}
                scoreMode={searchState.scoreMode}
                index={idx}
                onToggleSave={onToggleSave}
                onOpenProduct={onOpenProduct}
              />
            ))}
          </div>
        ) : (
          <div className="editorial-card p-10 text-center text-muted">
            No products match your search.{' '}
            <button
              type="button"
              onClick={() =>
                setSearchState({
                  query: '',
                  category: 'all',
                  scoreMode: 'true',
                  riskFilter: 'all',
                })
              }
              className="underline font-semibold text-highlight bg-transparent border-0 cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* 3. Interactive Weighting Showcase ("Watch suspicious reviews lose weight") */}
      <div
        className="space-y-14 pb-20"
        style={{ paddingInline: 'clamp(20px, 9.5vw, 170px)' }}
      >
        {heroProduct && (
          <section className="editorial-card p-6 sm:p-9">
            <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1.4fr] gap-8 items-center">
              <div>
                <p className="m-0 text-[12px] uppercase tracking-[0.12em] text-highlight font-semibold">
                  Interactive Weighting Proof
                </p>
                <h2
                  className="font-serif-display mt-2 mb-3 text-ink"
                  style={{ fontSize: 'clamp(24px, 2.2vw, 32px)' }}
                >
                  Watch suspicious reviews lose weight
                </h2>
                <p className="text-[14.5px] text-muted leading-relaxed mb-5">
                  Switch between the plain average and TrueScore on{' '}
                  <strong className="text-ink font-semibold">
                    {heroProduct.p.name}
                  </strong>
                  . Reviews with a fake probability of 0.65 or higher fade as
                  their weight drops to 1 minus fake probability.
                </p>

                <div className="flex flex-wrap items-center gap-5 p-5 rounded-[16px] bg-surface-2 border border-line">
                  <div className="flex items-center gap-4">
                    <img
                      src={resolveProductImage(heroProduct.p)}
                      alt={heroProduct.p.name}
                      className="w-16 h-16 object-contain rounded-[12px] bg-surface-2 p-1.5"
                    />
                    <div>
                      <div
                        className="text-[44px] font-bold leading-none text-ink tabular-nums"
                        aria-live="polite"
                      >
                        {animatedScore.toFixed(0)}
                      </div>
                      <div className="text-[12.5px] text-muted mt-1">
                        {demoWeighted
                          ? 'Suspicious reviews count less'
                          : `Plain average of ${heroProduct.count} reviews`}
                      </div>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label="Score calculation mode"
                    className="inline-flex rounded-full bg-surface-2 p-1 border border-line ml-auto"
                  >
                    <button
                      type="button"
                      aria-pressed={!demoWeighted}
                      onClick={() => setDemoWeighted(false)}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
                        !demoWeighted
                          ? 'bg-accent text-on-accent'
                          : 'bg-transparent text-muted hover:text-ink'
                      }`}
                    >
                      Unweighted
                    </button>
                    <button
                      type="button"
                      aria-pressed={demoWeighted}
                      onClick={() => setDemoWeighted(true)}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-semibold border-0 cursor-pointer transition-colors ${
                        demoWeighted
                          ? 'bg-accent text-on-accent'
                          : 'bg-transparent text-muted hover:text-ink'
                      }`}
                    >
                      TrueScore
                    </button>
                  </div>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `#/product/${encodeURIComponent(heroProduct.p.id)}`
                      )
                    }
                    className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink bg-transparent border-0 p-0 cursor-pointer hover:text-highlight transition-colors"
                  >
                    <span>All reviews of {heroProduct.p.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <ul
                className={`list-none m-0 p-0 divide-y divide-line fade-list ${
                  demoWeighted ? 'weighted' : ''
                }`}
              >
                {sampleReviews.map((r) => {
                  const risk = fakeRisk(r.fakeProbability);
                  const level = riskLevel(risk);
                  const isHigh = risk >= 65;
                  return (
                    <li
                      key={r.id}
                      className={`py-3.5 flex items-start justify-between gap-4 ${
                        isHigh ? 'suspicious' : ''
                      }`}
                    >
                      <span className="text-[14px] text-ink leading-relaxed">
                        {r.text}
                      </span>
                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${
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
                })}
              </ul>
            </div>
          </section>
        )}

        {/* 4. How TrueScore Works */}
        <section>
          <h2
            className="font-serif-display m-0 mb-6 text-ink"
            style={{ fontSize: 'clamp(24px, 2.2vw, 32px)' }}
          >
            How TrueScore works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              [
                '01. Read each review',
                'Every review stores a sentiment value (0 to 100 positivity) alongside a fake probability (0 to 1).',
              ],
              [
                '02. Weigh by trust',
                'A review counts as 1 minus its fake probability, so suspicious hype or spam naturally carries less weight.',
              ],
              [
                '03. Compare openly',
                'Inspect the unweighted plain average next to TrueScore across products, categories, and monthly trends.',
              ],
            ].map(([title, body]) => (
              <div key={title} className="editorial-card p-6">
                <h3 className="text-[17px] font-semibold text-ink mb-2">
                  {title}
                </h3>
                <p className="text-[14px] text-muted leading-relaxed m-0">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Two Live Chart Previews */}
        <section>
          <div className="text-center max-w-2xl mx-auto mb-8">
            <p className="font-serif-display text-[clamp(22px,2.3vw,30px)] text-ink leading-snug m-0">
              The scores are only the start.{' '}
              <button
                type="button"
                onClick={() => onNavigate('#/analysis')}
                className="underline decoration-highlight underline-offset-4 bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer hover:text-highlight"
              >
                Explore the analysis
              </button>{' '}
              or{' '}
              <button
                type="button"
                onClick={() => onNavigate('#/models')}
                className="underline decoration-highlight underline-offset-4 bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer hover:text-highlight"
              >
                compare the models
              </button>{' '}
              behind them.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              defaultNote={exampleLabel}
              spec={{
                title: 'Largest score changes',
                file: 'home_score_changes',
                xTitle: 'Product',
                yTitle: 'Score (0-100)',
                max: 100,
                takeaway: heroProduct
                  ? `${heroProduct.p.name} changes most: ${heroProduct.unweighted?.toFixed(0)} unweighted, ${heroProduct.trueScore?.toFixed(0)} weighted.`
                  : 'Score comparison across top products.',
                labels: fiveChanged.map((x) => x.p.name),
                datasets: [
                  {
                    label: 'Unweighted',
                    data: fiveChanged.map((x) => round1(x.unweighted)),
                    color: CHART_COLORS.unweighted,
                  },
                  {
                    label: 'TrueScore',
                    data: fiveChanged.map((x) => round1(x.trueScore)),
                    color: CHART_COLORS.trueScore,
                  },
                ],
              }}
            />

            <ChartCard
              defaultNote={exampleLabel}
              spec={{
                title: 'Reviews by fake-risk level',
                file: 'home_risk_levels',
                xTitle: 'Risk level',
                yTitle: 'Reviews (count)',
                takeaway: `${riskCounts[2]} of ${data.reviews.length} reviews are in the high-risk group.`,
                labels: ['Low', 'Medium', 'High'],
                datasets: [
                  {
                    label: 'Reviews',
                    data: riskCounts,
                    colors: [
                      CHART_COLORS.Low,
                      CHART_COLORS.Medium,
                      CHART_COLORS.High,
                    ],
                  },
                ],
              }}
            />
          </div>
        </section>

        {/* 6. Feature Portals (Analysis & Models) with Product Collage */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="editorial-card p-7 pb-0 overflow-hidden flex flex-col justify-between">
            <div>
              <h3 className="font-serif-display text-[24px] text-ink m-0 mb-2">
                Explore the analysis
              </h3>
              <p className="text-[14px] text-muted m-0 mb-4">
                Interactive filters, distributions, monthly trends, product
                rankings, and key findings.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('#/analysis')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-line-strong bg-transparent text-[13px] font-semibold text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
              >
                <span>Open Analysis</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex gap-3 -rotate-6 translate-x-2 translate-y-6 mt-5">
              {topProducts.slice(0, 3).map((x) => (
                <img
                  key={x.p.id}
                  src={resolveProductImage(x.p)}
                  alt=""
                  className="w-[31%] aspect-square object-contain rounded-[12px] bg-[radial-gradient(circle,#fafafb_0%,#dadade_100%)] p-2 shadow-md"
                />
              ))}
            </div>
          </div>

          <div className="editorial-card p-7 pb-0 overflow-hidden flex flex-col justify-between">
            <div>
              <h3 className="font-serif-display text-[24px] text-ink m-0 mb-2">
                Compare models
              </h3>
              <p className="text-[14px] text-muted m-0 mb-4">
                Evaluation metrics, confusion matrices, ROC &amp; PR curves,
                influential words, and error analysis.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('#/models')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-line-strong bg-transparent text-[13px] font-semibold text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
              >
                <span>Open Models</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex gap-3 -rotate-6 translate-x-2 translate-y-6 mt-5">
              {topProducts
                .slice(1, 4)
                .reverse()
                .map((x) => (
                  <img
                    key={x.p.id}
                    src={resolveProductImage(x.p)}
                    alt=""
                    className="w-[31%] aspect-square object-contain rounded-[12px] bg-[radial-gradient(circle,#fafafb_0%,#dadade_100%)] p-2 shadow-md"
                  />
                ))}
            </div>
          </div>
        </section>

        {/* 7. Recent Tests */}
        <section className="editorial-card p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
            <h2 className="font-serif-display text-[24px] text-ink m-0">
              Your recent tests
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('#/test')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent text-on-accent text-[13px] font-semibold border-0 cursor-pointer hover:bg-accent-strong transition-colors"
            >
              <span>Test a review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {history.length ? (
            <ul className="list-none m-0 p-0 divide-y divide-line">
              {history.slice(0, 4).map((h, i) => (
                <li
                  key={i}
                  className="py-3 flex flex-wrap justify-between gap-3 text-[13.5px]"
                >
                  <span className="text-ink">{(h.text || '').slice(0, 120)}</span>
                  <span className="text-muted tabular-nums">
                    ML model · Fake Risk {h.risk}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-[14px] text-muted">
              {user
                ? 'No tests yet. Try the live review tester.'
                : 'Log in to keep a history of your live review tests.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
