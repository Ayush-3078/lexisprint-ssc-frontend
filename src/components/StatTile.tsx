interface StatTileProps {
  label: string;
  value: string | number;
  hint?: string;
  subtext?: string;
  accent?:
    | "indigo"
    | "emerald"
    | "amber"
    | "slate"
    | "saffron"
    | "mint"
    | "violet"
    | "coral"
    | "primary"
    | "success"
    | "warning"
    | "danger";
}

const ACCENT_CLASSES: Record<NonNullable<StatTileProps["accent"]>, string> = {
  indigo: "text-[var(--accent-violet-text)]",
  violet: "text-[var(--accent-violet-text)]",
  primary: "text-[var(--accent-saffron-text)]",
  emerald: "text-[var(--accent-mint-text)]",
  mint: "text-[var(--accent-mint-text)]",
  success: "text-[var(--accent-mint-text)]",
  amber: "text-[var(--accent-saffron-text)]",
  saffron: "text-[var(--accent-saffron-text)]",
  warning: "text-[var(--accent-saffron-text)]",
  coral: "text-[var(--accent-coral-text)]",
  danger: "text-[var(--accent-coral-text)]",
  slate: "text-[var(--text-primary)]",
};

export function StatTile({
  label,
  value,
  hint,
  subtext,
  accent = "slate",
}: StatTileProps) {
  const caption = hint ?? subtext;
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-card)] sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </p>
      <p
        className={`mt-2 font-mono text-2xl font-semibold tabular-nums sm:text-3xl ${ACCENT_CLASSES[accent]}`}
      >
        {value}
      </p>
      {caption && (
        <p className="mt-1 text-xs text-[var(--text-muted)]">{caption}</p>
      )}
    </div>
  );
}
