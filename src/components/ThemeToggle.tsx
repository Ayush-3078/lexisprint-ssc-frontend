interface ThemeToggleProps {
  isDark: boolean;
  onToggle: (nextDark: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible sun/moon theme switch with smooth transform morph.
 */
export function ThemeToggle({
  isDark,
  onToggle,
  disabled = false,
  className = "",
}: ThemeToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(!isDark)}
      disabled={disabled}
      aria-pressed={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to warm paper theme" : "Switch to midnight ink theme"}
      data-testid="auth-theme-toggle"
      className={`group inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--accent-saffron)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:opacity-50 ${className}`}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 items-center justify-center transition-transform duration-300 ease-out"
        style={{ transform: isDark ? "rotate(0deg) scale(1)" : "rotate(90deg) scale(1)" }}
      >
        {isDark ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"
              fill="var(--accent-saffron)"
              stroke="var(--accent-saffron)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="4.5" fill="var(--accent-saffron)" />
            <path
              d="M12 2.5V5M12 19V21.5M4.93 4.93L6.7 6.7M17.3 17.3L19.07 19.07M2.5 12H5M19 12H21.5M4.93 19.07L6.7 17.3M17.3 6.7L19.07 4.93"
              stroke="var(--accent-saffron-text)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      <span className="hidden sm:inline">{isDark ? "Midnight" : "Paper"}</span>
    </button>
  );
}
