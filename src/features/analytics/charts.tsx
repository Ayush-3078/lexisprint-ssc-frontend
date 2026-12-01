import { useMemo } from "react";

export interface HeatmapPoint {
  date: string;
  count: number;
}

function toIstDateIso(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function heatCellClass(count: number): string {
  if (count <= 0) return "bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700";
  if (count <= 3) return "bg-emerald-200 border-emerald-300 dark:bg-emerald-950 dark:border-emerald-800";
  if (count <= 8) return "bg-emerald-400 border-emerald-500 dark:bg-emerald-800 dark:border-emerald-700";
  return "bg-emerald-600 border-emerald-700 dark:bg-emerald-500 dark:border-emerald-400";
}

export function ActivityHeatmap({ data }: { data: HeatmapPoint[] }) {
  const { weeks, maxCount, totalCount } = useMemo(() => {
    const map = new Map(data.map((d) => [d.date, d.count]));
    const today = new Date();
    const days: Array<{ date: string; count: number }> = [];
    let maxVal = 0;
    let total = 0;

    for (let offset = 83; offset >= 0; offset--) {
      const dt = new Date(today.getTime() - offset * 86_400_000);
      const iso = toIstDateIso(dt);
      const c = map.get(iso) ?? 0;
      if (c > maxVal) maxVal = c;
      total += c;
      days.push({ date: iso, count: c });
    }

    const cols: Array<Array<{ date: string; count: number }>> = [];
    for (let w = 0; w < 12; w++) {
      cols.push(days.slice(w * 7, w * 7 + 7));
    }
    return { weeks: cols, maxCount: maxVal, totalCount: total };
  }, [data]);

  return (
    <div className="space-y-3">
      <div
        role="img"
        aria-label={`Study activity heatmap over the last 12 weeks showing ${totalCount} total reviews, peak ${maxCount} in a day.`}
        className="overflow-x-auto pb-1"
      >
        <div className="inline-flex gap-1.5" aria-hidden="true">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((day) => (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.count} review(s)`}
                  className={`h-4 w-4 rounded-sm border ${heatCellClass(day.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300">
        Last 12 weeks (84 IST days): <span className="font-mono font-semibold">{totalCount}</span>{" "}
        review(s), peak <span className="font-mono font-semibold">{maxCount}</span>/day.
      </p>
    </div>
  );
}

export interface LineSeriesPoint {
  label: string;
  value: number;
}

export function SvgLineChart({
  title,
  ariaLabel,
  points,
  unit = "",
  strokeClass = "stroke-indigo-600 dark:stroke-indigo-400",
}: {
  title: string;
  ariaLabel: string;
  points: LineSeriesPoint[];
  unit?: string;
  strokeClass?: string;
}) {
  const width = 480;
  const height = 160;
  const padX = 28;
  const padY = 18;

  if (points.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-300">
        No data recorded in this period yet.
      </p>
    );
  }

  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const minVal = 0;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1
        ? padX + plotW / 2
        : padX + (i / (points.length - 1)) * plotW;
    const y = padY + plotH - ((pt.value - minVal) / (maxVal - minVal || 1)) * plotH;
    return { x, y, ...pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className="h-44 w-full overflow-visible text-slate-500 dark:text-slate-400"
      >
        <title>{title}</title>
        <line
          x1={padX}
          y1={padY + plotH}
          x2={width - padX}
          y2={padY + plotH}
          className="stroke-slate-200 dark:stroke-slate-700"
          strokeWidth={1}
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          className="stroke-slate-100 dark:stroke-slate-800"
          strokeWidth={1}
          strokeDasharray="4 4"
        />
        <text x={4} y={padY + 4} className="fill-current font-mono text-[10px]">
          {Math.round(maxVal)}
          {unit}
        </text>
        <text x={4} y={padY + plotH} className="fill-current font-mono text-[10px]">
          0
        </text>
        {coords.length > 1 && (
          <polyline
            fill="none"
            className={strokeClass}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polyline}
          />
        )}
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={3.5}
            className="fill-indigo-600 dark:fill-indigo-400"
          >
            <title>
              {c.label}: {c.value}
              {unit}
            </title>
          </circle>
        ))}
      </svg>

      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-indigo-700 hover:underline dark:text-indigo-300">
          View data table ({points.length} entries)
        </summary>
        <div className="mt-2 max-h-40 overflow-y-auto rounded border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-1.5">Date / Session</th>
                <th className="px-2.5 py-1.5 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {points.map((pt, idx) => (
                <tr key={idx}>
                  <td className="px-2.5 py-1 font-mono">{pt.label}</td>
                  <td className="px-2.5 py-1 text-right font-mono">
                    {pt.value}
                    {unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export interface BarSeriesPoint {
  label: string;
  value: number;
  displayValue?: string;
}

export function SvgBarChart({
  title,
  ariaLabel,
  points,
  maxOverride,
  barClass = "fill-indigo-600 dark:fill-indigo-400",
}: {
  title: string;
  ariaLabel: string;
  points: BarSeriesPoint[];
  maxOverride?: number;
  barClass?: string;
}) {
  const width = 480;
  const height = 160;
  const padX = 24;
  const padTop = 18;
  const padBottom = 26;

  if (points.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-300">
        No data recorded yet.
      </p>
    );
  }

  const maxVal = maxOverride ?? Math.max(1, ...points.map((p) => p.value));
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / points.length;
  const barW = Math.max(8, Math.min(44, slotW * 0.65));

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className="h-44 w-full text-slate-600 dark:text-slate-300"
      >
        <title>{title}</title>
        <line
          x1={padX}
          y1={padTop + plotH}
          x2={width - padX}
          y2={padTop + plotH}
          className="stroke-slate-200 dark:stroke-slate-700"
          strokeWidth={1}
        />
        {points.map((pt, i) => {
          const h = Math.max(2, (pt.value / (maxVal || 1)) * plotH);
          const x = padX + i * slotW + (slotW - barW) / 2;
          const y = padTop + plotH - h;
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={h} rx={3} className={barClass}>
                <title>
                  {pt.label}: {pt.displayValue ?? pt.value}
                </title>
              </rect>
              {points.length <= 14 && (
                <text
                  x={x + barW / 2}
                  y={padTop + plotH + 14}
                  textAnchor="middle"
                  className="fill-current font-mono text-[9px]"
                >
                  {pt.label.length > 6 ? pt.label.slice(5) : pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-indigo-700 hover:underline dark:text-indigo-300">
          View data table ({points.length} entries)
        </summary>
        <div className="mt-2 max-h-40 overflow-y-auto rounded border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <tr>
                <th className="px-2.5 py-1.5">Category / Date</th>
                <th className="px-2.5 py-1.5 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {points.map((pt, idx) => (
                <tr key={idx}>
                  <td className="px-2.5 py-1 font-mono">{pt.label}</td>
                  <td className="px-2.5 py-1 text-right font-mono">
                    {pt.displayValue ?? pt.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
