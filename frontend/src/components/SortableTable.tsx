import { type ReactNode, useMemo, useState } from 'react';

export interface TableColumn<T> {
  title: string;
  value: (row: T) => string | number | null;
  render?: (row: T) => ReactNode;
  best?: 'max' | 'min';
}

interface SortableTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  defaultSort?: number | null;
  defaultDir?: 1 | -1;
}

export function SortableTable<T>({
  columns,
  rows,
  defaultSort = null,
  defaultDir = -1,
}: SortableTableProps<T>) {
  const [sortCol, setSortCol] = useState<number | null>(defaultSort);
  const [dir, setDir] = useState<1 | -1>(defaultDir);

  const bestValues = useMemo(
    () =>
      columns.map((c) => {
        if (!c.best) return null;
        const nums = rows
          .map(c.value)
          .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
        if (!nums.length) return null;
        return c.best === 'max' ? Math.max(...nums) : Math.min(...nums);
      }),
    [columns, rows]
  );

  const sortedRows = useMemo(() => {
    const list = [...rows];
    if (sortCol === null) return list;
    const col = columns[sortCol];
    if (!col) return list;
    list.sort((a, b) => {
      const x = col.value(a);
      const y = col.value(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      if (typeof x === 'string' && typeof y === 'string') {
        return x.localeCompare(y) * dir;
      }
      return (Number(x) - Number(y)) * dir;
    });
    return list;
  }, [columns, dir, rows, sortCol]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13.5px] border-collapse tabular-nums">
        <thead>
          <tr className="border-b border-line text-left">
            {columns.map((c, i) => (
              <th
                key={c.title}
                aria-sort={
                  sortCol === i
                    ? dir > 0
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="py-2.5 px-3 font-semibold text-muted"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (sortCol === i) setDir((d) => (d === 1 ? -1 : 1));
                    else {
                      setSortCol(i);
                      setDir(-1);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-ink bg-transparent border-0 p-0 cursor-pointer text-left hover:text-highlight transition-colors"
                >
                  <span>{c.title}</span>
                  <span className="text-[11px] opacity-65">
                    {sortCol === i ? (dir > 0 ? '▲' : '▼') : '↕'}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((r, rIdx) => (
            <tr
              key={rIdx}
              className="border-b border-line hover:bg-hover transition-colors"
            >
              {columns.map((c, cIdx) => {
                const val = c.value(r);
                const isBest =
                  c.best &&
                  bestValues[cIdx] !== null &&
                  val === bestValues[cIdx];
                return (
                  <td
                    key={cIdx}
                    className={`py-2.5 px-3 align-middle ${
                      isBest
                        ? 'font-semibold bg-accent/10 text-ink'
                        : 'text-ink'
                    }`}
                  >
                    {c.render ? c.render(r) : val ?? 'Not available'}
                    {isBest ? ' ★ best' : ''}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Sparkline({ values }: { values: (number | null)[] }) {
  const pts = values
    .map((v, i) =>
      v === null
        ? null
        : `${((i * 80) / (values.length - 1 || 1) + 2).toFixed(1)},${(
            26 -
            v * 0.24
          ).toFixed(1)}`
    )
    .filter((x): x is string => Boolean(x));

  if (pts.length < 2) {
    return <span className="text-[12px] text-faint">Not enough data</span>;
  }

  return (
    <svg
      width="84"
      height="28"
      role="img"
      aria-label={`Trend: ${values
        .map((v) => (v === null ? 'none' : Math.round(v)))
        .join(', ')}`}
    >
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke="#c5cbf6"
        strokeWidth="2"
      />
    </svg>
  );
}
