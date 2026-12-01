type StatAccent = "default" | "primary" | "success" | "warning" | "danger";

interface StatTileProps {
  label: string;
  value: string | number;
  subtext?: string;
  accent?: StatAccent;
}

const ACCENT_VALUE_CLASSES: Record<StatAccent, string> = {
  default: "text-slate-900 dark:text-slate-100",
  primary: "text-indigo-600 dark:text-indigo-400",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-rose-600 dark:text-rose-400",
};

export function StatTile({ label, value, subtext, accent = "default" }: StatTileProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400">
        {label}
      </p>
      <p
        className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${ACCENT_VALUE_CLASSES[accent]}`}
      >
        {value}
      </p>
      {subtext && (
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{subtext}</p>
      )}
    </div>
  );
}
