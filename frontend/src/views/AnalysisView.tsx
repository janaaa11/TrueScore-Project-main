import { useMemo, useState } from 'react';
import { CHART_COLORS, ChartCard } from '../components/ChartCard';
import { SortableTable, Sparkline, type TableColumn } from '../components/SortableTable';
import { downloadFile, toCSV } from '../lib/csv';
import {
  MIN_REVIEWS,
  avg,
  fakeRisk,
  keywords,
  riskLevel,
  summary,
  trueScore,
  unweighted,
  words,
  type Product,
  type Review,
  type TrueScoreData,
} from '../lib/scoring';

interface AnalysisViewProps {
  data: TrueScoreData;
  exampleLabel: string;
  onNavigate: (hash: string) => void;
}

const LEVELS: ('Low' | 'Medium' | 'High')[] = ['Low', 'Medium', 'High'];
const validDate = (r: Review) => /^\d{4}-\d{2}-\d{2}$/.test(r.date || '');
const round1 = (v: number | null) => (v === null ? null : +v.toFixed(1));
const pct = (part: number, all: number) => (all ? round1((100 * part) / all) : null);
const fmt0 = (v: number | null) =>
  v === null || Number.isNaN(v) ? 'Not available' : v.toFixed(0);
const scoreStr = (v: number | null) =>
  v === null ? 'Not enough reviews' : v.toFixed(0);

export function AnalysisView({
  data,
  exampleLabel,
  onNavigate,
}: AnalysisViewProps) {
  const [categoryFilter, setCategoryFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [tab, setTab] = useState<'total' | 'high' | 'positive' | 'score'>('total');
  const [compareIds, setCompareIds] = useState<[string, string, string] | null>(null);

  const hasDates = useMemo(() => data.reviews.some(validDate), [data.reviews]);
  const CLASSES = data.sentimentClasses;

  const productOptions = useMemo(
    () =>
      data.products.filter(
        (p) => !categoryFilter || p.category === categoryFilter
      ),
    [categoryFilter, data.products]
  );

  const filteredProducts = useMemo(
    () =>
      data.products.filter(
        (p) =>
          (!categoryFilter || p.category === categoryFilter) &&
          (!productFilter || p.id === productFilter)
      ),
    [categoryFilter, data.products, productFilter]
  );

  const filteredReviews = useMemo(() => {
    const ids = new Set(filteredProducts.map((p) => p.id));
    return data.reviews.filter(
      (r) =>
        ids.has(r.productId) &&
        (!fromDate || (validDate(r) && (r.date || '') >= fromDate)) &&
        (!toDate || (validDate(r) && (r.date || '') <= toDate))
    );
  }, [data.reviews, filteredProducts, fromDate, toDate]);

  const stats = useMemo(
    () =>
      filteredProducts
        .map((p) => {
          const list = filteredReviews.filter((r) => r.productId === p.id);
          const s = summary(list);
          return {
            p,
            list,
            ...s,
            change:
              s.enough && s.trueScore !== null && s.unweighted !== null
                ? s.trueScore - s.unweighted
                : null,
          };
        })
        .filter((x) => x.count > 0),
    [filteredProducts, filteredReviews]
  );

  const scored = useMemo(() => stats.filter((x) => x.change !== null), [stats]);
  const changes = useMemo(
    () =>
      [...scored].sort(
        (a, b) => Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0)
      ),
    [scored]
  );

  const months = useMemo(
    () =>
      [
        ...new Set(
          filteredReviews
            .filter(validDate)
            .map((r) => (r.date || '').slice(0, 7))
        ),
      ].sort(),
    [filteredReviews]
  );

  const inMonth = (m: string) =>
    filteredReviews.filter((r) => validDate(r) && (r.date || '').startsWith(m));

  const totalSummary = useMemo(
    () => summary(filteredReviews),
    [filteredReviews]
  );
  const avgTrue = useMemo(
    () =>
      avg(
        scored
          .map((x) => x.trueScore)
          .filter((v): v is number => v !== null)
      ),
    [scored]
  );

  const metrics = {
    total: {
      name: 'Total reviews',
      value: String(filteredReviews.length),
      unit: 'Reviews (count)',
      of: (list: Review[]) => list.length,
    },
    high: {
      name: 'High fake risk',
      value: fmt0(totalSummary.highShare) + '%',
      unit: 'High-risk reviews (%)',
      of: (list: Review[]) =>
        pct(
          list.filter(
            (r) => riskLevel(fakeRisk(r.fakeProbability)) === 'High'
          ).length,
          list.length
        ),
    },
    positive: {
      name: 'Positive',
      value: fmt0(totalSummary.positiveShare) + '%',
      unit: 'Positive reviews (%)',
      of: (list: Review[]) =>
        pct(
          list.filter((r) => r.sentiment === 'positive').length,
          list.length
        ),
    },
    score: {
      name: 'Average TrueScore',
      value: fmt0(avgTrue),
      unit: 'TrueScore (0-100)',
      of: (list: Review[]) =>
        list.length >= MIN_REVIEWS ? round1(trueScore(list)) : null,
    },
  };

  // Large tab chart groups
  const bigChartSpec = useMemo(() => {
    const m = metrics[tab];
    const byMonth = months.length > 1;
    const productById = new Map<string, Product>(
      data.products.map((p) => [p.id, p])
    );
    const groups: [string, Review[]][] = byMonth
      ? months.map((x) => [x, inMonth(x)])
      : data.categories
          .map(
            (c): [string, Review[]] => [
              c.name,
              filteredReviews.filter(
                (r) => productById.get(r.productId)?.category === c.id
              ),
            ]
          )
          .filter((g) => g[1].length > 0);

    const values = groups.map((g) => m.of(g[1]));
    const known = values
      .map((v, i) => ({ v, name: groups[i][0] }))
      .filter((x): x is { v: number; name: string } => x.v !== null)
      .sort((a, b) => b.v - a.v);

    return {
      title: `${tab === 'score' ? 'TrueScore of all reviews' : m.name} by ${
        byMonth ? 'month' : 'category'
      }`,
      file: 'analysis_key_' + tab,
      type: (byMonth ? 'line' : 'bar') as 'line' | 'bar',
      height: 340,
      xTitle: byMonth ? 'Month' : 'Category',
      yTitle: m.unit,
      max: tab === 'total' ? undefined : 100,
      takeaway: known.length
        ? `Highest: ${known[0].name} (${known[0].v}). Lowest: ${
            known[known.length - 1].name
          } (${known[known.length - 1].v}).`
        : 'Not enough reviews per group.',
      labels: groups.map((g) => g[0]),
      datasets: [
        {
          label: m.name,
          data: values,
          color:
            tab === 'score' ? CHART_COLORS.trueScore : CHART_COLORS.neutralBar,
        },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.categories, data.products, filteredReviews, months, tab]);

  const byLevel = useMemo(
    () =>
      LEVELS.map((l) =>
        filteredReviews.filter(
          (r) => riskLevel(fakeRisk(r.fakeProbability)) === l
        )
      ),
    [filteredReviews]
  );

  const positiveByLevel = useMemo(
    () =>
      byLevel.map((list) =>
        pct(list.filter((r) => r.sentiment === 'positive').length, list.length)
      ),
    [byLevel]
  );

  const categoryColor = (id: string) =>
    CHART_COLORS.series[
      Math.max(
        0,
        data.categories.findIndex((c) => c.id === id)
      ) % 5
    ];

  const cats = useMemo(
    () =>
      data.categories
        .map((c) => {
          const own = stats.filter((x) => x.p.category === c.id);
          const list = own.flatMap((x) => x.list);
          return {
            id: c.id,
            name: c.name,
            list,
            score: round1(
              avg(
                own
                  .filter((x) => x.change !== null)
                  .map((x) => x.trueScore)
                  .filter((v): v is number => v !== null)
              )
            ),
            high: pct(
              list.filter(
                (r) => riskLevel(fakeRisk(r.fakeProbability)) === 'High'
              ).length,
              list.length
            ),
          };
        })
        .filter((c) => c.list.length > 0),
    [data.categories, stats]
  );

  const periods = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < months.length; i += 3) out.push(months.slice(i, i + 3));
    return out;
  }, [months]);

  const effectiveCompare: [string, string, string] = useMemo(() => {
    if (compareIds) return compareIds;
    const first = changes[0]?.p.id || stats[0]?.p.id || '';
    const second = stats.find((x) => x.p.id !== first)?.p.id || '';
    return [first, second, ''];
  }, [changes, compareIds, stats]);

  const chosenCompare = useMemo(
    () =>
      [...new Set(effectiveCompare.filter(Boolean))]
        .map((id) => stats.find((x) => x.p.id === id))
        .filter((x): x is (typeof stats)[number] => Boolean(x)),
    [effectiveCompare, stats]
  );

  const findings = useMemo(() => {
    const out: string[] = [];
    out.push(
      `This selection has ${filteredReviews.length} reviews of ${stats.length} product(s).`
    );
    if (changes.length) {
      const lower = scored.filter((x) => (x.change ?? 0) < -0.5).length;
      const higher = scored.filter((x) => (x.change ?? 0) > 0.5).length;
      out.push(
        `After weighting, products scoring lower: ${lower}; higher: ${higher}; within half a point of their plain average: ${
          scored.length - lower - higher
        }.`
      );
      out.push(
        `The largest change is ${changes[0].p.name}: ${changes[0].unweighted?.toFixed(
          1
        )} unweighted and ${changes[0].trueScore?.toFixed(1)} TrueScore.`
      );
    }
    out.push(
      `${fmt0(totalSummary.highShare)}% of reviews are in the high-risk group and ${fmt0(
        totalSummary.positiveShare
      )}% are positive.`
    );
    if (positiveByLevel[0] !== null && positiveByLevel[2] !== null) {
      out.push(
        `The share of positive reviews is ${positiveByLevel[2]}% in the high-risk group and ${positiveByLevel[0]}% in the low-risk group.`
      );
    }
    const negative = filteredReviews.filter((r) => r.sentiment === 'negative');
    if (negative.length) {
      out.push(
        `${pct(
          negative.filter(
            (r) => riskLevel(fakeRisk(r.fakeProbability)) === 'Low'
          ).length,
          negative.length
        )}% of negative reviews are low risk, so a complaint is not treated as fake by itself.`
      );
    }
    return out;
  }, [
    changes,
    filteredReviews,
    positiveByLevel,
    scored,
    stats.length,
    totalSummary.highShare,
    totalSummary.positiveShare,
  ]);

  const bins = Array.from({ length: 20 }, (_, i) => [
    i * 5,
    i === 19 ? 100 : i * 5 + 4,
  ]);
  const binCounts = bins.map(
    ([lo, hi]) =>
      filteredReviews.filter((r) => {
        const v = fakeRisk(r.fakeProbability);
        return v >= lo && v <= hi;
      }).length
  );

  const sentCounts = CLASSES.map(
    (c) => filteredReviews.filter((r) => r.sentiment === c).length
  );
  const topClass = sentCounts.indexOf(Math.max(...sentCounts));

  const signed = (v: number | null) =>
    v === null ? 'Not available' : (v > 0 ? '+' : '') + v.toFixed(1);

  const changeColumns: TableColumn<(typeof changes)[number]>[] = [
    { title: 'Product', value: (x) => x.p.name },
    { title: 'Unweighted', value: (x) => round1(x.unweighted) },
    { title: 'TrueScore', value: (x) => round1(x.trueScore) },
    {
      title: 'Change (points)',
      value: (x) => round1(x.change),
      render: (x) => signed(x.change),
    },
    { title: 'High risk (%)', value: (x) => round1(x.highShare) },
  ];

  const spark = (x: (typeof stats)[number]) =>
    periods.map((ms) => {
      const l = x.list.filter(
        (r) => validDate(r) && ms.includes((r.date || '').slice(0, 7))
      );
      return l.length >= 2 ? trueScore(l) : null;
    });

  const rankingColumns: TableColumn<(typeof stats)[number]>[] = [
    {
      title: 'Product',
      value: (x) => x.p.name,
      render: (x) => (
        <button
          type="button"
          onClick={() =>
            onNavigate(`#/product/${encodeURIComponent(x.p.id)}`)
          }
          className="text-highlight underline font-medium bg-transparent border-0 p-0 cursor-pointer text-left"
        >
          {x.p.name}
        </button>
      ),
    },
    {
      title: 'TrueScore',
      value: (x) => (x.enough ? round1(x.trueScore) : null),
      render: (x) => (x.enough ? scoreStr(x.trueScore) : 'Not enough reviews'),
    },
    {
      title: 'Unweighted',
      value: (x) => (x.enough ? round1(x.unweighted) : null),
      render: (x) => (x.enough ? scoreStr(x.unweighted) : 'Not enough reviews'),
    },
    { title: 'High risk (%)', value: (x) => round1(x.highShare) },
    { title: 'Reviews', value: (x) => x.count },
  ];

  if (periods.length > 1) {
    rankingColumns.push({
      title: 'TrueScore trend (3-month steps)',
      value: (x) =>
        spark(x)
          .map((v) => (v === null ? '-' : v.toFixed(0)))
          .join(' / '),
      render: (x) => <Sparkline values={spark(x)} />,
    });
  }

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
          Analysis
        </h1>
        <p className="text-[14.5px] text-muted mt-1.5 mb-0">
          All charts and numbers follow the filters. Scores are estimates.
        </p>
      </div>

      {/* Sticky Filter Bar */}
      <div className="editorial-card bg-popover/90 p-5 sticky top-[86px] z-20">
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
            <span>Category</span>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setProductFilter('');
                setCompareIds(null);
              }}
              className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
            >
              <option value="">All categories</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
            <span>Product</span>
            <select
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setCompareIds(null);
              }}
              className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
            >
              <option value="">All products</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          {hasDates && (
            <>
              <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
                <span>From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setCompareIds(null);
                  }}
                  className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
                />
              </label>
              <label className="text-[12.5px] font-medium text-muted flex flex-col gap-1">
                <span>To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setCompareIds(null);
                  }}
                  className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
                />
              </label>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setCategoryFilter('');
              setProductFilter('');
              setFromDate('');
              setToDate('');
              setCompareIds(null);
            }}
            className="px-4 py-2 rounded-full border border-line-strong bg-transparent text-[13px] font-semibold text-ink cursor-pointer hover:bg-accent hover:text-on-accent transition-colors"
          >
            Reset filters
          </button>
        </div>
      </div>

      {!filteredReviews.length ? (
        <div className="editorial-card p-12 text-center text-muted">
          No reviews match these filters.
        </div>
      ) : (
        <div className="space-y-12">
          {/* 1. Key Numbers Tabs + Large Chart */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Key numbers
            </h2>
            {exampleLabel && (
              <div className="text-[12px] font-medium text-highlight">
                {exampleLabel}
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(Object.entries(metrics) as [keyof typeof metrics, typeof metrics.total][]).map(
                ([id, m]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tab === id}
                    onClick={() => setTab(id)}
                    className={`text-left p-4 rounded-[14px] bg-surface-2 border transition-all cursor-pointer ${
                      tab === id
                        ? 'border-accent border-b-[4px] shadow-[0_12px_30px_rgba(0,0,0,0.12)]'
                        : 'border-line hover:bg-hover'
                    }`}
                  >
                    <div className="text-[13px] text-muted">{m.name}</div>
                    <strong className="block text-[28px] font-bold text-ink tabular-nums mt-1">
                      {m.value}
                    </strong>
                  </button>
                )
              )}
            </div>
            <p className="text-[12.5px] text-muted m-0">
              Average TrueScore is the mean of the product scores (products
              with at least {MIN_REVIEWS} reviews).
            </p>
            <ChartCard spec={bigChartSpec} defaultNote={exampleLabel} />
          </section>

          {/* 2. Raw Score vs TrueScore */}
          <section className="space-y-6">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Raw score vs TrueScore
            </h2>
            <ChartCard
              defaultNote={exampleLabel}
              spec={{
                title: 'Unweighted score and TrueScore per product',
                file: 'analysis_raw_vs_truescore',
                horizontal: true,
                height: Math.max(220, scored.length * 34 + 70),
                xTitle: 'Score (0-100)',
                yTitle: 'Product',
                max: 100,
                takeaway: changes.length
                  ? `Weighting changes ${changes[0].p.name} the most, by ${Math.abs(
                      changes[0].change ?? 0
                    ).toFixed(1)} points. ${
                      stats.length - scored.length
                    } product(s) have too few reviews to score.`
                  : 'No product has enough reviews.',
                labels: scored.map((x) => x.p.name),
                datasets: [
                  {
                    label: 'Unweighted',
                    data: scored.map((x) => round1(x.unweighted)),
                    color: CHART_COLORS.unweighted,
                  },
                  {
                    label: 'TrueScore',
                    data: scored.map((x) => round1(x.trueScore)),
                    color: CHART_COLORS.trueScore,
                  },
                ],
              }}
            />

            <div className="editorial-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[18px] font-semibold m-0">
                  Biggest score changes after weighting
                </h3>
                {exampleLabel && (
                  <span className="text-[11.5px] text-highlight font-medium">
                    {exampleLabel}
                  </span>
                )}
              </div>
              <p className="text-[13.5px] text-muted m-0">
                A negative change means the weighted score is lower than the
                plain average.
              </p>
              <SortableTable
                columns={changeColumns}
                rows={changes.slice(0, 8)}
              />
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    'analysis_biggest_changes.csv',
                    toCSV(
                      changeColumns.map((c) => c.title),
                      changes
                        .slice(0, 8)
                        .map((r) =>
                          changeColumns.map(
                            (c) => c.value(r) ?? 'Not available'
                          )
                        ),
                      exampleLabel
                    )
                  )
                }
                className="px-3.5 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
              >
                Download CSV
              </button>
            </div>
          </section>

          {/* 3. Sentiment and Fake Risk Distributions */}
          <section className="space-y-6">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Sentiment and fake risk
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard
                defaultNote={exampleLabel}
                spec={{
                  title: 'Sentiment distribution',
                  file: 'analysis_sentiment',
                  xTitle: 'Sentiment',
                  yTitle: 'Reviews (count)',
                  takeaway: `The largest group is ${CLASSES[topClass]} (${pct(
                    sentCounts[topClass],
                    filteredReviews.length
                  )}% of reviews).`,
                  labels: CLASSES,
                  datasets: [
                    {
                      label: 'Reviews',
                      data: sentCounts,
                      colors: CLASSES.map(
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
                  title: 'Fake-risk histogram',
                  file: 'analysis_risk_histogram',
                  xTitle: 'Fake Risk (0-100)',
                  yTitle: 'Reviews (count)',
                  stacked: true,
                  takeaway: `${pct(
                    filteredReviews.filter(
                      (r) => riskLevel(fakeRisk(r.fakeProbability)) === 'Low'
                    ).length,
                    filteredReviews.length
                  )}% of reviews are low risk and ${fmt0(
                    totalSummary.highShare
                  )}% are high risk.`,
                  labels: bins.map((b) => b.join('-')),
                  datasets: LEVELS.map((l) => ({
                    label: l + ' risk',
                    color: CHART_COLORS[l],
                    data: bins.map((b, i) =>
                      riskLevel(b[0]) === l ? binCounts[i] : 0
                    ),
                  })),
                }}
              />

              <ChartCard
                className="lg:col-span-2"
                defaultNote={exampleLabel}
                spec={{
                  title: 'Sentiment split by risk level',
                  file: 'analysis_sentiment_by_risk',
                  xTitle: 'Risk level',
                  yTitle: 'Reviews in level (%)',
                  stacked: true,
                  max: 100,
                  takeaway:
                    positiveByLevel[0] !== null && positiveByLevel[2] !== null
                      ? `Positive reviews are ${positiveByLevel[2]}% of high-risk reviews and ${positiveByLevel[0]}% of low-risk reviews.`
                      : 'One of the risk groups is empty, so they cannot be compared.',
                  labels: LEVELS.map(
                    (l, i) => `${l} (n=${byLevel[i].length})`
                  ),
                  datasets: CLASSES.map((c) => ({
                    label: c,
                    color: CHART_COLORS[
                      c as keyof typeof CHART_COLORS
                    ] as string,
                    data: byLevel.map((list) =>
                      pct(
                        list.filter((r) => r.sentiment === c).length,
                        list.length
                      )
                    ),
                  })),
                }}
              />
            </div>
          </section>

          {/* 4. Trend Over Time */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Trend over time
            </h2>
            {months.length < 2 ? (
              <div className="editorial-card p-6 text-muted text-[14px]">
                Hidden: a trend needs review dates in at least two months, and{' '}
                {hasDates
                  ? 'this selection has fewer'
                  : 'the data has no dates'}
                .
              </div>
            ) : (
              (() => {
                const plain = months.map((m) => {
                  const l = inMonth(m);
                  return l.length >= MIN_REVIEWS
                    ? round1(unweighted(l))
                    : null;
                });
                const weighted = months.map((m) =>
                  metrics.score.of(inMonth(m))
                );
                const gaps = plain
                  .map((v, i) =>
                    v === null || weighted[i] === null
                      ? null
                      : Math.abs((weighted[i] as number) - v)
                  )
                  .filter((v): v is number => v !== null);
                return (
                  <ChartCard
                    defaultNote={exampleLabel}
                    spec={{
                      title: 'Monthly unweighted score and TrueScore',
                      file: 'analysis_trend',
                      type: 'line',
                      xTitle: 'Month',
                      yTitle: 'Score (0-100)',
                      max: 100,
                      takeaway: gaps.length
                        ? `The two lines differ by ${(avg(gaps) ?? 0).toFixed(
                            1
                          )} points on average. Months with fewer than ${MIN_REVIEWS} reviews are left blank.`
                        : 'No month has enough reviews.',
                      labels: months,
                      datasets: [
                        {
                          label: 'Unweighted',
                          data: plain,
                          color: CHART_COLORS.unweighted,
                        },
                        {
                          label: 'TrueScore',
                          data: weighted,
                          color: CHART_COLORS.trueScore,
                        },
                      ],
                    }}
                  />
                );
              })()
            )}
          </section>

          {/* 5. Category Comparison */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Category comparison
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {(
                [
                  [
                    'score',
                    'Average TrueScore by category',
                    'TrueScore (0-100)',
                    'highest average TrueScore',
                  ],
                  [
                    'high',
                    'High-risk reviews by category',
                    'High-risk reviews (%)',
                    'largest high-risk share',
                  ],
                ] as const
              ).map(([field, title, unit, labelPhrase]) => {
                const best = cats
                  .filter((c) => c[field] !== null)
                  .sort((a, b) => (b[field] ?? 0) - (a[field] ?? 0))[0];
                return (
                  <ChartCard
                    key={field}
                    defaultNote={exampleLabel}
                    spec={{
                      title,
                      file: 'analysis_category_' + field,
                      xTitle: 'Category',
                      yTitle: unit,
                      max: 100,
                      takeaway: best
                        ? `${best.name} has the ${labelPhrase} (${best[field]}).`
                        : 'Not enough reviews.',
                      labels: cats.map((c) => c.name),
                      datasets: [
                        {
                          label: unit,
                          data: cats.map((c) => c[field]),
                          colors: cats.map((c) => categoryColor(c.id)),
                        },
                      ],
                    }}
                  />
                );
              })}
            </div>
          </section>

          {/* 6. Review Length & Common Words */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Review length and common words
            </h2>
            {(() => {
              const lengths = byLevel.map((list) =>
                round1(avg(list.map((r) => words(r.text).length)))
              );
              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ChartCard
                    className="lg:col-span-2"
                    defaultNote={exampleLabel}
                    spec={{
                      title: 'Average review length by risk level',
                      file: 'analysis_length',
                      xTitle: 'Risk level',
                      yTitle: 'Words per review',
                      takeaway:
                        lengths[0] !== null && lengths[2] !== null
                          ? `High-risk reviews average ${lengths[2]} words and low-risk reviews ${lengths[0]}.`
                          : 'One of the risk groups is empty.',
                      labels: LEVELS,
                      datasets: [
                        {
                          label: 'Average words',
                          data: lengths,
                          colors: LEVELS.map((l) => CHART_COLORS[l]),
                        },
                      ],
                    }}
                  />

                  {[0, 2].map((i) => {
                    const list = byLevel[i];
                    const counts: Record<string, number> = {};
                    list.forEach((r) =>
                      new Set(keywords(r.text)).forEach(
                        (w) => (counts[w] = (counts[w] || 0) + 1)
                      )
                    );
                    const common = Object.entries(counts)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 10);
                    return (
                      <ChartCard
                        key={i}
                        defaultNote={exampleLabel}
                        spec={{
                          title: `Most common words: ${LEVELS[i].toLowerCase()} risk`,
                          file: 'analysis_words_' + LEVELS[i].toLowerCase(),
                          horizontal: true,
                          height: 340,
                          xTitle: 'Reviews containing the word (%)',
                          yTitle: 'Word',
                          max: 100,
                          takeaway: common.length
                            ? `"${common[0][0]}" appears in ${pct(
                                common[0][1],
                                list.length
                              )}% of these reviews.`
                            : 'No reviews in this group.',
                          labels: common.map((c) => c[0]),
                          datasets: [
                            {
                              label: 'Share of reviews (%)',
                              data: common.map((c) =>
                                pct(c[1], list.length)
                              ),
                              color: CHART_COLORS[LEVELS[i]],
                            },
                          ],
                        }}
                      />
                    );
                  })}
                </div>
              );
            })()}
          </section>

          {/* 7. Product Ranking Table */}
          <section className="editorial-card p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-display text-[26px] text-ink m-0">
                Product ranking
              </h2>
              {exampleLabel && (
                <span className="text-[11.5px] text-highlight font-medium">
                  {exampleLabel}
                </span>
              )}
            </div>
            <p className="text-[13.5px] text-muted m-0">
              Click a column title to sort. Trend points need at least 2 reviews
              and are only a rough guide.
            </p>
            <SortableTable
              columns={rankingColumns}
              rows={stats}
              defaultSort={1}
              defaultDir={-1}
            />
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  'analysis_ranking.csv',
                  toCSV(
                    rankingColumns.map((c) => c.title),
                    stats.map((r) =>
                      rankingColumns.map((c) => c.value(r) ?? 'Not available')
                    ),
                    exampleLabel
                  )
                )
              }
              className="px-3.5 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
            >
              Download CSV
            </button>
          </section>

          {/* 8. Compare Products */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-[26px] text-ink m-0">
              Compare products
            </h2>
            {stats.length < 2 ? (
              <div className="editorial-card p-6 text-muted">
                Choose filters that include at least two products to compare.
              </div>
            ) : (
              <>
                <div className="editorial-card p-5 flex flex-wrap gap-4">
                  {[0, 1, 2].map((i) => (
                    <label
                      key={i}
                      className="text-[12.5px] font-medium text-muted flex flex-col gap-1"
                    >
                      <span>
                        Product {i + 1}
                        {i === 2 ? ' (optional)' : ''}
                      </span>
                      <select
                        value={effectiveCompare[i]}
                        onChange={(e) => {
                          const next: [string, string, string] = [
                            ...effectiveCompare,
                          ] as [string, string, string];
                          next[i] = e.target.value;
                          setCompareIds(next);
                        }}
                        className="rounded-[10px] border border-line bg-field px-3 py-2 text-[13.5px] text-ink"
                      >
                        <option value="">None</option>
                        {stats.map((x) => (
                          <option key={x.p.id} value={x.p.id}>
                            {x.p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                {chosenCompare.length < 2 ? (
                  <div className="editorial-card p-6 text-muted">
                    Choose two or three different products.
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {(
                        [
                          [
                            'Scores compared',
                            'Score (0-100)',
                            ['Unweighted', 'TrueScore'],
                            (x: (typeof stats)[number]) => [
                              x.enough ? round1(x.unweighted) : null,
                              x.enough ? round1(x.trueScore) : null,
                            ],
                            'compare_scores',
                          ],
                          [
                            'Review shares compared',
                            'Reviews (%)',
                            ['Positive', 'High risk'],
                            (x: (typeof stats)[number]) => [
                              round1(x.positiveShare),
                              round1(x.highShare),
                            ],
                            'compare_shares',
                          ],
                        ] as const
                      ).map(([title, unit, labels, getVals, file]) => {
                        const lead = chosenCompare
                          .map((x) => ({ name: x.p.name, v: getVals(x)[1] }))
                          .filter(
                            (x): x is { name: string; v: number } =>
                              x.v !== null
                          )
                          .sort((a, b) => b.v - a.v)[0];
                        return (
                          <ChartCard
                            key={file}
                            defaultNote={exampleLabel}
                            spec={{
                              title,
                              file,
                              xTitle: 'Measure',
                              yTitle: unit,
                              max: 100,
                              takeaway: lead
                                ? `${lead.name} has the highest ${labels[1]} value (${lead.v}).`
                                : 'Not enough reviews.',
                              labels: [...labels],
                              datasets: chosenCompare.map((x, i) => ({
                                label: x.p.name,
                                color: CHART_COLORS.series[i],
                                data: getVals(x),
                              })),
                            }}
                          />
                        );
                      })}
                    </div>

                    <div className="editorial-card p-6 space-y-3">
                      <h3 className="text-[18px] font-semibold m-0">
                        Side by side
                      </h3>
                      <p className="text-[13.5px] text-muted m-0">
                        Values for the selected products.
                      </p>
                      <SortableTable
                        columns={[
                          { title: 'Product', value: (x) => x.p.name },
                          ...rankingColumns.slice(1, 5),
                          {
                            title: 'Positive (%)',
                            value: (x) => round1(x.positiveShare),
                          },
                        ]}
                        rows={chosenCompare}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 9. Key Findings */}
          <section className="editorial-card p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-display text-[26px] text-ink m-0">
                Key findings
              </h2>
              {exampleLabel && (
                <span className="text-[11.5px] text-highlight font-medium">
                  {exampleLabel}
                </span>
              )}
            </div>
            <ul className="list-none m-0 p-0 divide-y divide-line">
              {findings.map((f, i) => (
                <li key={i} className="py-3 text-[14.5px] text-ink">
                  {f}
                </li>
              ))}
            </ul>
            <p className="text-[12.5px] text-muted m-0">
              These sentences describe this data. They do not show causes.
            </p>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  'key_findings.csv',
                  toCSV(
                    ['Finding'],
                    findings.map((f) => [f]),
                    exampleLabel
                  )
                )
              }
              className="px-4 py-2 rounded-full border border-line-strong text-[13px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
            >
              Download findings (CSV)
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
