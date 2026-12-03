import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { applyDarkClass, getInitialDarkPreference } from "../lib/theme";
import { FlashcardStage } from "./FlashcardStage";
import { SparkMascot, type SparkMood } from "./SparkMascot";
import { ThemeToggle } from "./ThemeToggle";

interface AuthLayoutProps {
  mode: "login" | "register" | "onboarding";
  title: string;
  subtitle?: string;
  mascotMood?: SparkMood;
  mascotLabel?: string;
  gazeX?: number;
  gazeY?: number;
  welcomeActive?: boolean;
  onThemeChange?: (isDark: boolean) => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Shared split "Flashcard Stage + Frosted Glass Panel" layout for Login, Register, and Onboarding.
 */
export function AuthLayout({
  mode,
  title,
  subtitle,
  mascotMood = "idle",
  mascotLabel,
  gazeX = 0,
  gazeY = 0,
  welcomeActive = false,
  onThemeChange,
  children,
  footer,
}: AuthLayoutProps) {
  const [isDark, setIsDark] = useState<boolean>(() => getInitialDarkPreference());
  const [pointerNorm, setPointerNorm] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleToggleTheme = useCallback(
    (nextDark: boolean) => {
      applyDarkClass(nextDark);
      setIsDark(nextDark);
      onThemeChange?.(nextDark);
    },
    [onThemeChange],
  );

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setPointerNorm({ x, y });
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPointerNorm({ x: 0, y: 0 })}
      className="auth-theme-fade relative min-h-screen w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-[1.18fr_1fr]"
    >
      {/* Top-right theme switch in header landmark */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-end p-4 sm:p-6">
        <div className="pointer-events-auto">
          <ThemeToggle isDark={isDark} onToggle={handleToggleTheme} />
        </div>
      </header>

      {/* LEFT / TOP: The Flashcard Stage (decorative visual showcase) */}
      <aside
        aria-label="LexiSprint product preview"
        className="relative flex min-h-[220px] flex-col justify-between border-b border-[var(--border-subtle)]/60 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r"
      >
        <FlashcardStage welcomeFly={welcomeActive} pointerNorm={pointerNorm} />
      </aside>

      {/* RIGHT / BOTTOM SHEET: Frosted-Glass Auth Form Panel */}
      <main className="relative z-10 -mt-4 flex flex-1 items-center justify-center rounded-t-3xl bg-[var(--bg-canvas)] px-4 pt-8 pb-10 sm:px-8 lg:mt-0 lg:rounded-none lg:px-10 lg:pt-20 lg:pb-12">
        {/* Subtle ambient accent behind frosted-glass panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(circle at 52% 46%, rgba(255, 176, 32, 0.08), transparent 58%)",
          }}
        />
        {/* Welcome ambient glow */}
        {welcomeActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 animate-pulse opacity-60"
            style={{
              background:
                "radial-gradient(circle at center, rgba(255,176,32,0.22), transparent 65%)",
            }}
          />
        )}

        <div
          className={`auth-glass-panel w-full rounded-3xl p-6 sm:p-8 ${
            mode === "onboarding" ? "max-w-xl" : "max-w-md"
          } animate-sheet-up`}
        >
          {/* Logo Mark & Wordmark */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-saffron)] text-base font-black text-[var(--text-on-saffron)] shadow-xs"
              >
                ⚡
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)]">
                LexiSprint
              </span>
            </div>
            <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Vocabulary
            </span>
          </div>

          {/* Spark + Title */}
          <div className="mt-5 flex flex-col items-center text-center">
            <SparkMascot
              mood={mascotMood}
              size={64}
              label={mascotLabel}
              gazeX={gazeX || pointerNorm.x * 0.65}
              gazeY={gazeY || pointerNorm.y * 0.65}
            />
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[26px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>

          {/* Animated Login / Register segmented switch */}
          {mode !== "onboarding" && (
            <nav
              aria-label="Authentication mode"
              className="mt-5 grid grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-1"
            >
              <Link
                to="/login"
                aria-current={mode === "login" ? "page" : undefined}
                className={`inline-flex min-h-[38px] items-center justify-center rounded-xl text-sm font-semibold transition-all duration-200 ${
                  mode === "login"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                aria-current={mode === "register" ? "page" : undefined}
                className={`inline-flex min-h-[38px] items-center justify-center rounded-xl text-sm font-semibold transition-all duration-200 ${
                  mode === "register"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Create account
              </Link>
            </nav>
          )}

          {/* Main form content */}
          <div className="mt-6 animate-pop-in" key={mode}>
            {children}
          </div>

          {footer && <div className="mt-5">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
