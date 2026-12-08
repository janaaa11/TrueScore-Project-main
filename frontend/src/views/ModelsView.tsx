import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CHART_COLORS, ChartCard, saveCanvasPNG } from '../components/ChartCard';
import { SortableTable, type TableColumn } from '../components/SortableTable';
import { TS_RESULTS, type ModelEntry } from '../data/resultsData';
import { downloadFile, toCSV } from '../lib/csv';

const METRICS: [keyof ModelEntry['metrics'], string][] = [
  ['accuracy', 'Accuracy'],
  ['precision', 'Precision'],
  ['recall', 'Recall'],
  ['f1', 'F1'],
  ['rocAuc', 'ROC-AUC'],
];

const num3 = (v: number | undefined | null) =>
  typeof v === 'number' ? v.toFixed(3) : 'Not available';

export function ModelsView() {
  const [task, setTask] = useState<'fake' | 'sentiment'>('fake');
  const note = TS_RESULTS.isExample ? 'Example data, not model results' : '';

  const models = TS_RESULTS.models.filter((m) => m.task === task);
  const modelColor = (id: string) =>
    CHART_COLORS.series[models.findIndex((x) => x.id === id) % 5];

  const chosen = TS_RESULTS.chosen[task];
  const pick = chosen && models.find((m) => m.id === chosen.modelId);
  const bestModel = [...models].sort((a, b) => b.metrics.f1 - a.metrics.f1)[0];
  const dataset = TS_RESULTS.datasets[task];

  const columns: TableColumn<ModelEntry>[] = [
    { title: 'Model', value: (m) => m.name },
    ...METRICS.map(([k, title]): TableColumn<ModelEntry> => ({
      title,
      value: (m) => m.metrics[k] ?? null,
      render: (m) => num3(m.metrics[k]),
      best: 'max',
    })),
    {
      title: 'Training time (s)',
      value: (m) => m.metrics.trainSeconds ?? null,
      best: 'min',
    },
  ];

  const matrixPNG = (model: ModelEntry) => {
    if (!model.confusion) return;
    const { labels, matrix } = model.confusion;
    const n = labels.length;
    const w = 130;
    const h = 62;
    const canvas = document.createElement('canvas');
    canvas.width = w * (n + 1);
    canvas.height = h * (n + 1);
    const g = canvas.getContext('2d');
    if (!g) return;
    g.fillStyle = '#1c1c1f';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.font = '13px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#f4f4f6';
    g.strokeStyle = 'rgba(197, 203, 246, 0.35)';
    g.fillText('Actual \\ Predicted', w / 2, h / 2);
    labels.forEach((l, i) => {
      g.fillText(l, w * (i + 1.5), h / 2);
      g.fillText(l, w / 2, h * (i + 1.5));
    });
    matrix.forEach((row, i) => {
      const sum = row.reduce((a, b) => a + b, 0);
      row.forEach((v, j) => {
        g.strokeRect(w * (j + 1), h * (i + 1), w, h);
        g.fillText(
          `${v} (${((100 * v) / sum || 0).toFixed(1)}%)`,
          w * (j + 1.5),
          h * (i + 1.5) + 4
        );
      });
    });
    saveCanvasPNG(
      canvas,
      'Confusion matrix: ' + model.name,
      note,
      'confusion_' + model.id
    );
  };

  const rocModels = models.filter((m) => m.roc?.length);
  const prModels = models.filter((m) => m.pr?.length);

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
          Models
        </h1>
        <p className="text-[14.5px] text-muted mt-1.5 mb-1">
          Fake-review models and sentiment models are compared separately.
        </p>
        {note && (
          <span className="text-[12px] font-medium text-highlight">{note}</span>
        )}
      </div>

      {/* Pipeline */}
      <div className="editorial-card p-6">
        <h2 className="font-serif-display text-[22px] text-ink m-0 mb-4">
          Pipeline
        </h2>
        <div className="flex flex-wrap items-center gap-2.5 text-[13.5px] font-semibold">
          <span className="px-3.5 py-2 rounded-[10px] border border-line-strong bg-surface-2">
            Review text
          </span>
          <ArrowRight className="w-4 h-4 text-muted" />
          <span className="px-3.5 py-2 rounded-[10px] border border-line-strong bg-surface-2">
            Cleaning
          </span>
          <ArrowRight className="w-4 h-4 text-muted" />
          <span className="px-3.5 py-2 rounded-[10px] border border-line-strong bg-surface-2">
            Vectorizer
          </span>
          <ArrowRight className="w-4 h-4 text-muted" />
          <div className="flex flex-col gap-1.5">
            <span className="px-3.5 py-1.5 rounded-[10px] border border-line-strong bg-surface-2">
              Sentiment model
            </span>
            <span className="px-3.5 py-1.5 rounded-[10px] border border-line-strong bg-surface-2">
              Fake-review model
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-muted" />
          <span className="px-4 py-2 rounded-[10px] bg-accent text-on-accent">
            TrueScore
          </span>
        </div>
      </div>

      {/* Task Toggle */}
      <div role="group" aria-label="Model type" className="flex flex-wrap gap-3">
        <button
          type="button"
          aria-pressed={task === 'fake'}
          onClick={() => setTask('fake')}
          className={`px-5 py-2.5 rounded-full text-[13.5px] font-semibold border cursor-pointer transition-colors ${
            task === 'fake'
              ? 'bg-accent text-on-accent border-accent'
              : 'bg-surface-2 text-ink border-line-strong hover:bg-hover'
          }`}
        >
          Fake-review models
        </button>
        <button
          type="button"
          aria-pressed={task === 'sentiment'}
          onClick={() => setTask('sentiment')}
          className={`px-5 py-2.5 rounded-full text-[13.5px] font-semibold border cursor-pointer transition-colors ${
            task === 'sentiment'
              ? 'bg-accent text-on-accent border-accent'
              : 'bg-surface-2 text-ink border-line-strong hover:bg-hover'
          }`}
        >
          Sentiment models
        </button>
      </div>

      {!models.length && (
        <div className="editorial-card p-6 text-[14px] text-muted">
          No model results yet for this task.
        </div>
      )}

      {/* Chosen Model */}
      {pick && (
        <div className="editorial-card p-6 border-accent/40">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="font-serif-display text-[24px] text-ink m-0">
              Chosen model: {pick.name}
            </h2>
            {note && (
              <span className="text-[11.5px] font-medium text-highlight">
                {note}
              </span>
            )}
          </div>
          <p className="text-[14px] text-ink m-0 mb-1.5 tabular-nums">
            <strong>Deciding metric:</strong>{' '}
            {(METRICS.find((m) => m[0] === chosen.metric) || [0, chosen.metric])[1]}{' '}
            = {num3(pick.metrics[chosen.metric])}
          </p>
          <p className="text-[14px] text-muted m-0">
            <strong>Trade-off:</strong> {chosen.tradeOff}
          </p>
        </div>
      )}

      {/* Comparison Table */}
      <div className="editorial-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-[24px] text-ink m-0">
            Comparison table
          </h2>
          {note && (
            <span className="text-[11.5px] font-medium text-highlight">
              {note}
            </span>
          )}
        </div>
        <p className="text-[13.5px] text-muted m-0">
          ★ marks the best value in each column. For training time, lower is
          better.
          {task === 'sentiment'
            ? ' Precision, recall and F1 are macro averages.'
            : ' Precision, recall and F1 refer to the "fake" class.'}
        </p>
        <SortableTable columns={columns} rows={models} />
        <button
          type="button"
          onClick={() =>
            downloadFile(
              `models_${task}.csv`,
              toCSV(
                columns.map((c) => c.title),
                models.map((m) =>
                  columns.map((c) => c.value(m) ?? 'Not available')
                ),
                note
              )
            )
          }
          className="px-3.5 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
        >
          Download CSV
        </button>
      </div>

      {/* Metrics Grouped Bar */}
      {bestModel && (
        <ChartCard
          defaultNote={note}
          spec={{
            title: 'Metrics by model',
            file: 'metrics_' + task,
            note,
            xTitle: 'Metric',
            yTitle: 'Value (0 to 1)',
            max: 1,
            height: 340,
            takeaway: `${bestModel.name} has the highest F1 (${num3(
              bestModel.metrics.f1
            )}).`,
            labels: METRICS.map((m) => m[1]),
            datasets: models.map((m) => ({
              label: m.name,
              color: modelColor(m.id),
              data: METRICS.map(([k]) => m.metrics[k] ?? null),
            })),
          }}
        />
      )}

      {/* Confusion Matrices */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-[26px] text-ink m-0">
          Confusion matrices
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {models.map((m) => {
            if (!m.confusion) return null;
            const { labels, matrix } = m.confusion;
            const sums = matrix.map((r) => r.reduce((a, b) => a + b, 0));
            const all = sums.reduce((a, b) => a + b, 0);
            const correct = matrix.reduce((s, r, i) => s + r[i], 0);
            return (
              <div key={m.id} className="editorial-card p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold m-0">{m.name}</h3>
                  {note && (
                    <span className="text-[11.5px] text-highlight font-medium">
                      {note}
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] text-muted m-0">
                  {correct} of {all} test reviews are classified correctly.
                  Percentages are per actual class.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] border-collapse tabular-nums">
                    <thead>
                      <tr>
                        <th className="p-2.5 border border-line text-center">
                          Actual ↓ Predicted →
                        </th>
                        {labels.map((l) => (
                          <th
                            key={l}
                            className="p-2.5 border border-line text-center"
                          >
                            {l}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, i) => (
                        <tr key={i}>
                          <th className="p-2.5 border border-line text-center">
                            {labels[i]}
                          </th>
                          {row.map((v, j) => {
                            const share = sums[i] ? v / sums[i] : 0;
                            return (
                              <td
                                key={j}
                                className="p-2.5 border border-line text-center"
                                style={{
                                  backgroundColor: `rgba(197, 203, 246, ${(
                                    share * 0.75
                                  ).toFixed(2)})`,
                                  color: share > 0.72 ? '#1c1c1f' : '#f4f4f6',
                                }}
                              >
                                <strong>{v}</strong>
                                <br />
                                {(100 * share).toFixed(1)}%
                                {i === j ? ' ✓' : ''}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => matrixPNG(m)}
                    className="px-3 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
                  >
                    Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        `confusion_${m.id}.csv`,
                        toCSV(
                          ['actual', 'predicted', 'count', 'percent of actual'],
                          matrix.flatMap((row, i) =>
                            row.map((v, j) => [
                              labels[i],
                              labels[j],
                              v,
                              +((100 * v) / sums[i] || 0).toFixed(1),
                            ])
                          ),
                          note
                        )
                      )
                    }
                    className="px-3 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
                  >
                    Download CSV
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ROC & PR Curves */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-[26px] text-ink m-0">
          ROC and precision-recall curves
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {rocModels.length ? (
            <ChartCard
              defaultNote={note}
              spec={{
                title: 'ROC curves',
                takeaway: 'A curve nearer the top left is better.',
                note,
                file: `roc_${task}`,
                type: 'scatter',
                xTitle: 'False positive rate (0 to 1)',
                yTitle: 'True positive rate (0 to 1)',
                max: 1,
                labels: [],
                head: [
                  'Model',
                  'False positive rate (0 to 1)',
                  'True positive rate (0 to 1)',
                ],
                rows: rocModels.flatMap((m) =>
                  (m.roc || []).map((p) => [m.name, p[0], p[1]])
                ),
                datasets: rocModels.map((m) => ({
                  label: m.name,
                  color: modelColor(m.id),
                  data: (m.roc || []).map((p) => ({ x: p[0], y: p[1] })),
                })),
              }}
            />
          ) : (
            <div className="editorial-card p-6 text-muted">
              <h3 className="text-[18px] font-semibold text-ink m-0 mb-2">
                ROC curves
              </h3>
              Not provided for these models.
            </div>
          )}

          {prModels.length ? (
            <ChartCard
              defaultNote={note}
              spec={{
                title: 'Precision-recall curves',
                takeaway: 'A curve nearer the top right is better.',
                note,
                file: `pr_${task}`,
                type: 'scatter',
                xTitle: 'Recall (0 to 1)',
                yTitle: 'Precision (0 to 1)',
                max: 1,
                labels: [],
                head: ['Model', 'Recall (0 to 1)', 'Precision (0 to 1)'],
                rows: prModels.flatMap((m) =>
                  (m.pr || []).map((p) => [m.name, p[0], p[1]])
                ),
                datasets: prModels.map((m) => ({
                  label: m.name,
                  color: modelColor(m.id),
                  data: (m.pr || []).map((p) => ({ x: p[0], y: p[1] })),
                })),
              }}
            />
          ) : (
            <div className="editorial-card p-6 text-muted">
              <h3 className="text-[18px] font-semibold text-ink m-0 mb-2">
                Precision-recall curves
              </h3>
              Not provided for these models.
            </div>
          )}
        </div>
      </section>

      {/* Influential Words */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-[26px] text-ink m-0">
          Most influential words
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {models.map((m) =>
            !m.topWords ? (
              <div key={m.id} className="editorial-card p-6 text-muted">
                <h3 className="text-[18px] font-semibold text-ink m-0 mb-2">
                  {m.name}
                </h3>
                This model provides no word list.
              </div>
            ) : (
              Object.entries(m.topWords).map(([cls, list]) => (
                <ChartCard
                  key={`${m.id}-${cls}`}
                  defaultNote={note}
                  spec={{
                    title: `${m.name}: words for "${cls}"`,
                    note,
                    file: `words_${m.id}_${cls}`,
                    horizontal: true,
                    height: 220,
                    xTitle: 'Weight (model units)',
                    yTitle: 'Word',
                    takeaway: `"${list[0]?.[0]}" has the largest weight.`,
                    labels: list.map((w) => w[0]),
                    datasets: [
                      {
                        label: 'Weight',
                        data: list.map((w) => w[1]),
                        color: modelColor(m.id),
                      },
                    ],
                  }}
                />
              ))
            )
          )}
        </div>
      </section>

      {/* Error Analysis */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-[26px] text-ink m-0">
          Error analysis
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {models.map((m) => {
            const kind = (e: { predicted: string }) =>
              task !== 'fake'
                ? 'Wrong class'
                : e.predicted === 'fake'
                  ? 'False positive'
                  : 'False negative';
            return (
              <div key={m.id} className="editorial-card p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold m-0">{m.name}</h3>
                  {note && (
                    <span className="text-[11.5px] text-highlight font-medium">
                      {note}
                    </span>
                  )}
                </div>
                <ul className="list-none m-0 p-0 divide-y divide-line">
                  {(m.errors || []).map((e, idx) => (
                    <li key={idx} className="py-3 text-[13.5px]">
                      <strong className="block text-ink">
                        {kind(e)}
                      </strong>
                      <span className="text-ink">“{e.text}”</span>
                      <span className="block text-[12px] text-muted mt-0.5">
                        actual: {e.actual} · predicted: {e.predicted}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `errors_${m.id}.csv`,
                      toCSV(
                        ['type', 'text', 'actual', 'predicted'],
                        (m.errors || []).map((e) => [
                          kind(e),
                          e.text,
                          e.actual,
                          e.predicted,
                        ]),
                        note
                      )
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
                >
                  Download CSV
                </button>
              </div>
            );
          })}
        </div>
        {task === 'fake' && (
          <p className="text-[13px] text-muted m-0">
            False positive: a genuine review marked as fake. False negative: a
            fake review that was missed.
          </p>
        )}
      </section>

      {/* Dataset Card */}
      {dataset && dataset.size > 0 && (
        <section className="editorial-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif-display text-[24px] text-ink m-0">
              Dataset card
            </h2>
            {note && (
              <span className="text-[11.5px] font-medium text-highlight">
                {note}
              </span>
            )}
          </div>
          <p className="text-[14.5px] text-ink m-0">
            <strong>{dataset.name}</strong>: {dataset.size} reviews ·{' '}
            {dataset.trainSize} for training · {dataset.testSize} for testing
          </p>
          <div>
            <h3 className="text-[15px] font-semibold mb-2">
              Preprocessing steps
            </h3>
            <ol className="m-0 pl-5 text-[14px] text-muted space-y-1">
              {dataset.preprocessing.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
          <ChartCard
            defaultNote={note}
            spec={{
              title: 'Class balance',
              note,
              file: 'class_balance_' + task,
              xTitle: 'Class',
              yTitle: 'Reviews (count)',
              height: 220,
              takeaway:
                Math.min(...Object.values(dataset.classBalance)) ===
                Math.max(...Object.values(dataset.classBalance))
                  ? 'The classes are the same size.'
                  : 'The classes differ in size.',
              labels: Object.keys(dataset.classBalance),
              datasets: [
                {
                  label: 'Reviews',
                  data: Object.values(dataset.classBalance),
                  color: CHART_COLORS.neutralBar,
                },
              ],
            }}
          />
        </section>
      )}
    </div>
  );
}
