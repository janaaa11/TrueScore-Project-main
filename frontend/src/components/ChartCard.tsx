import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { downloadFile, toCSV } from '../lib/csv';

// Chart.js defaults so every chart matches the dark theme
Chart.defaults.font.family = '"Urbanist", system-ui, sans-serif';
Chart.defaults.color = '#b9b9c1';

export const CHART_COLORS = {
  unweighted: '#9096ad',
  trueScore: '#8794f3',
  neutralBar: '#9096ad',
  positive: '#3fb89b',
  neutral: '#9298b0',
  negative: '#da79ba',
  Low: '#3fb27a',
  Medium: '#e09a3a',
  High: '#ec706b',
  series: ['#8794f3', '#e09a3a', '#3fb89b', '#da79ba', '#5f9be8'],
};

const POINTS = ['circle', 'rect', 'triangle', 'rectRot', 'star'] as const;
const DASHES = [[], [7, 4], [2, 3], [10, 3, 2, 3], [4, 4]];

function stripedPattern(color: string): CanvasPattern | string {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const g = c.getContext('2d');
  if (!g) return color;
  g.fillStyle = color;
  g.fillRect(0, 0, 8, 8);
  g.strokeStyle = '#fdf0e799';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 8);
  g.lineTo(8, 0);
  g.stroke();
  return g.createPattern(c, 'repeat') || color;
}

export function saveCanvasPNG(
  source: HTMLCanvasElement,
  title: string,
  note: string,
  file: string
) {
  const k = source.width / (source.clientWidth || source.width);
  const out = document.createElement('canvas');
  out.width = Math.max(source.width, 520 * k);
  out.height = source.height + 66 * k;
  const g = out.getContext('2d');
  if (!g) return;
  g.fillStyle = '#1c1c1f';
  g.fillRect(0, 0, out.width, out.height);
  g.fillStyle = '#f4f4f6';
  g.font = `bold ${15 * k}px sans-serif`;
  g.fillText(title, 10 * k, 24 * k);
  g.font = `${12 * k}px sans-serif`;
  g.fillStyle = '#b9b9c1';
  g.fillText(note, 10 * k, 46 * k);
  g.drawImage(source, 0, 66 * k);
  downloadFile(file + '.png', out.toDataURL('image/png'));
}

export interface ChartDatasetSpec {
  label: string;
  data: (number | null | { x: number; y: number })[];
  color?: string;
  colors?: string[];
}

export interface ChartSpec {
  title: string;
  takeaway: string;
  file: string;
  type?: 'bar' | 'line' | 'scatter' | 'doughnut';
  labels: string[];
  datasets: ChartDatasetSpec[];
  xTitle?: string;
  yTitle?: string;
  horizontal?: boolean;
  stacked?: boolean;
  max?: number;
  height?: number;
  head?: string[];
  rows?: (string | number | null)[][];
  note?: string;
  options?: Record<string, unknown>;
}

interface ChartCardProps {
  spec: ChartSpec;
  defaultNote: string;
  className?: string;
}

export function ChartCard({ spec, defaultNote, className = '' }: ChartCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showTable, setShowTable] = useState(false);

  const noteText = spec.note ?? defaultNote;
  const head = spec.head || [
    (spec.horizontal ? spec.yTitle : spec.xTitle) || 'Item',
    ...spec.datasets.map((d) => d.label),
  ];
  const rows =
    spec.rows ||
    spec.labels.map((l, i) => [
      l,
      ...spec.datasets.map((d) => {
        const val = d.data[i];
        if (val === null || val === undefined) return 'Not available';
        if (typeof val === 'object') return `${val.x}, ${val.y}`;
        return val;
      }),
    ]);

  const empty = !spec.datasets.some((d) =>
    d.data.some((v) => v !== null && v !== undefined)
  );

  useEffect(() => {
    if (empty || !canvasRef.current) return;
    const line = spec.type === 'line' || spec.type === 'scatter';
    const round = spec.type === 'doughnut';

    const datasets = spec.datasets.map((d, i) => {
      const fill = d.colors || d.color || CHART_COLORS.series[i % 5];
      const bg =
        !line && !round && spec.datasets.length > 1 && i % 2 && !d.colors && typeof fill === 'string'
          ? stripedPattern(fill)
          : fill;
      return {
        label: d.label,
        data: d.data,
        backgroundColor: bg,
        borderColor: round ? '#232326' : fill,
        borderWidth: line ? 2.5 : round ? 2 : 0,
        pointStyle: POINTS[i % 5],
        pointRadius: spec.type === 'scatter' ? 2.5 : 4,
        borderDash: line ? DASHES[i % 5] : [],
        showLine: true,
        spanGaps: false,
      };
    });

    const axis = (title: string | undefined, isValue: boolean) => ({
      title: { display: !!title, text: title, color: '#b9b9c1' },
      stacked: !!spec.stacked,
      ...(isValue ? { beginAtZero: true, max: spec.max } : {}),
      ticks: { autoSkip: !spec.horizontal, color: '#b9b9c1' },
      grid: { color: 'rgba(255, 255, 255, 0.08)' },
    });

    const scalesOptions = round
      ? {}
      : {
          indexAxis: spec.horizontal ? ('y' as const) : ('x' as const),
          scales: {
            x: {
              ...axis(spec.xTitle, Boolean(spec.horizontal || spec.type === 'scatter')),
              ...(spec.type === 'scatter' ? { type: 'linear' as const } : {}),
            },
            y: axis(spec.yTitle, !spec.horizontal),
          },
        };

    const chart = new Chart(canvasRef.current, {
      type: spec.type || 'bar',
      data: { labels: spec.labels, datasets: datasets as never },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 300 },
        ...scalesOptions,
        plugins: {
          legend: {
            display: spec.datasets.length > 1 || round,
            labels: { usePointStyle: line, color: '#f4f4f6' },
          },
        },
        ...(spec.options || {}),
      },
    });

    return () => {
      chart.destroy();
    };
  }, [empty, spec]);

  return (
    <section className={`editorial-card p-6 flex flex-col gap-2.5 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-[18px] font-semibold text-ink leading-snug">
          {spec.title}
        </h3>
        {noteText && (
          <span className="text-[11.5px] font-medium text-highlight tracking-[0.01em]">
            {noteText}
          </span>
        )}
      </div>

      <p className="text-[13.5px] text-muted leading-relaxed m-0">{spec.takeaway}</p>

      {empty ? (
        <div className="py-10 text-center text-[13.5px] text-faint">
          No data for these filters.
        </div>
      ) : (
        <div className="relative w-full mt-1" style={{ height: `${spec.height || 300}px` }}>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`${spec.title}. ${spec.takeaway}`}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <button
          type="button"
          onClick={() => setShowTable((s) => !s)}
          aria-expanded={showTable}
          className="px-3 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
        >
          {showTable ? 'Hide table' : 'View as table'}
        </button>
        <button
          type="button"
          disabled={empty}
          onClick={() => {
            if (canvasRef.current) {
              saveCanvasPNG(canvasRef.current, spec.title, noteText, spec.file);
            }
          }}
          className="px-3 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors disabled:opacity-40 cursor-pointer"
        >
          Download PNG
        </button>
        <button
          type="button"
          onClick={() =>
            downloadFile(spec.file + '.csv', toCSV(head, rows, noteText))
          }
          className="px-3 py-1.5 rounded-full border border-line-strong text-[12px] font-medium text-ink hover:bg-accent hover:text-on-accent transition-colors cursor-pointer"
        >
          Download CSV
        </button>
      </div>

      {showTable && (
        <div className="overflow-x-auto mt-2 border-t border-line pt-3">
          <table className="w-full text-[13px] border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                {head.map((h, idx) => (
                  <th key={idx} className="py-2 px-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="border-b border-line">
                  {r.map((v, cIdx) => (
                    <td key={cIdx} className="py-2 px-2.5 text-ink">
                      {v ?? 'Not available'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
