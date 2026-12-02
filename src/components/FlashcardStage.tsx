import { useEffect, useRef, useState } from "react";

interface StageCardEntry {
  trackLabel: string;
  trackIcon: string;
  headword: string;
  pos: string;
  meaning: string;
  synonyms: string[];
  antonyms: string[];
  example: string;
}

const STAGE_CARDS: StageCardEntry[] = [
  {
    trackLabel: "Synonyms",
    trackIcon: "≈",
    headword: "Benevolent",
    pos: "Adj.",
    meaning: "Well-meaning and kindly disposed toward others",
    synonyms: ["Altruistic", "Humane", "Charitable"],
    antonyms: ["Malevolent", "Cruel"],
    example: "Her benevolent guidance helped every newcomer settle in.",
  },
  {
    trackLabel: "Antonyms",
    trackIcon: "⇄",
    headword: "Ephemeral",
    pos: "Adj.",
    meaning: "Lasting for only a very short time",
    synonyms: ["Fleeting", "Transient"],
    antonyms: ["Enduring", "Perpetual", "Permanent"],
    example: "Fame from a single viral post is often ephemeral.",
  },
  {
    trackLabel: "Synonyms",
    trackIcon: "≈",
    headword: "Candid",
    pos: "Adj.",
    meaning: "Truthful and straightforward without hiding faults",
    synonyms: ["Frank", "Outspoken", "Sincere"],
    antonyms: ["Evasive", "Deceitful"],
    example: "He gave a candid assessment of our preparation plan.",
  },
  {
    trackLabel: "Antonyms",
    trackIcon: "⇄",
    headword: "Obdurate",
    pos: "Adj.",
    meaning: "Stubbornly refusing to change one's opinion or course",
    synonyms: ["Stubborn", "Inflexible"],
    antonyms: ["Yielding", "Compliant", "Amenable"],
    example: "Despite clear evidence, he remained obdurate in his view.",
  },
  {
    trackLabel: "Idioms",
    trackIcon: "❝",
    headword: "Break the ice",
    pos: "Idiom",
    meaning: "Say or do something to relieve tension at a first meeting",
    synonyms: ["Warm up", "Open conversation"],
    antonyms: ["Freeze out"],
    example: "A quick question broke the ice before the group discussion.",
  },
  {
    trackLabel: "One-Word",
    trackIcon: "1",
    headword: "Bibliophile",
    pos: "Noun",
    meaning: "A person who collects or has a deep love of books",
    synonyms: ["Booklover", "Collector"],
    antonyms: ["Philistine"],
    example: "Every shelf in the bibliophile's study held annotated editions.",
  },
  {
    trackLabel: "Synonyms",
    trackIcon: "≈",
    headword: "Alacrity",
    pos: "Noun",
    meaning: "Brisk and cheerful readiness to act",
    synonyms: ["Eagerness", "Zeal", "Promptness"],
    antonyms: ["Apathy", "Reluctance"],
    example: "She accepted the tougher practice round with alacrity.",
  },
];

const ORBIT_BADGES = [
  { icon: "≈", label: "Synonyms", pos: "-top-5 left-0", anim: "animate-orbit-a", tone: "var(--accent-violet-soft)", text: "var(--accent-violet-text)" },
  { icon: "⇄", label: "Antonyms", pos: "-top-3 right-0", anim: "animate-orbit-b", tone: "var(--accent-coral-soft)", text: "var(--accent-coral-text)" },
  { icon: "❝", label: "Idioms", pos: "-bottom-3 left-0", anim: "animate-orbit-b", tone: "var(--accent-saffron-soft)", text: "var(--accent-saffron-text)" },
  { icon: "1", label: "One-Word", pos: "-bottom-2 right-0", anim: "animate-orbit-a", tone: "var(--accent-mint-soft)", text: "var(--accent-mint-text)" },
] as const;

const FEATURE_PILLS = [
  "Spaced repetition",
  "SSC-style timed quizzes",
  "Mistake Bank",
] as const;

interface FlashcardStageProps {
  compact?: boolean;
  welcomeFly?: boolean;
  pointerNorm?: { x: number; y: number };
}

/**
 * Pure CSS 3D Flashcard Stage — editorial backdrop, orbiting category pills,
 * auto-flipping real word cards, and gentle capped cursor parallax.
 */
export function FlashcardStage({
  compact = false,
  welcomeFly = false,
  pointerNorm = { x: 0, y: 0 },
}: FlashcardStageProps) {
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    Boolean(
      typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
    ),
  );
  const tiltRef = useRef<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const cardLayerRef = useRef<HTMLDivElement | null>(null);
  const shadowLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Auto-flip every ~4s and advance card when returning to front
  useEffect(() => {
    if (prefersReducedMotion || isPaused) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setFlipped((prev) => {
        if (prev) {
          setCardIndex((idx) => (idx + 1) % STAGE_CARDS.length);
          return false;
        }
        return true;
      });
    }, 4000);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion, isPaused]);

  // Smooth eased pointer tilt (transform-only via rAF, capped at +/- 7 deg)
  useEffect(() => {
    if (prefersReducedMotion || welcomeFly) {
      if (cardLayerRef.current) {
        cardLayerRef.current.style.transform = "";
      }
      return;
    }

    let rafId = 0;
    const targetRx = -pointerNorm.y * 6.5;
    const targetRy = pointerNorm.x * 7.5;

    const tick = () => {
      const cur = tiltRef.current;
      cur.rx += (targetRx - cur.rx) * 0.14;
      cur.ry += (targetRy - cur.ry) * 0.14;

      if (cardLayerRef.current) {
        cardLayerRef.current.style.transform = `rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      }
      if (shadowLayerRef.current) {
        const sx = (-cur.ry * 1.1).toFixed(1);
        shadowLayerRef.current.style.transform = `translate3d(${sx}px, 0, 0) scaleX(${(1 - Math.abs(cur.ry) * 0.01).toFixed(3)})`;
      }

      if (
        Math.abs(targetRx - cur.rx) > 0.05 ||
        Math.abs(targetRy - cur.ry) > 0.05
      ) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [pointerNorm.x, pointerNorm.y, prefersReducedMotion, welcomeFly]);

  const card = STAGE_CARDS[cardIndex];

  return (
    <div
      aria-hidden="true"
      className="auth-theme-fade relative flex h-full w-full flex-col justify-between overflow-hidden px-5 py-6 sm:px-8 lg:px-12 lg:py-10"
      style={{ background: "var(--auth-stage-bg)" }}
    >
      {/* Subtle dot grid + fine grain */}
      <div className="auth-dot-grid pointer-events-none absolute inset-0 opacity-85" />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.04] dark:opacity-[0.06]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="auth-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#auth-grain)" />
      </svg>

      {/* Top headline copy */}
      <div className="relative z-10 max-w-lg">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--auth-chip-bg)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
          <span>⚡</span>
          <span>Active Recall Stage</span>
        </p>
        <h2 className="mt-3 font-display text-2xl font-bold leading-[1.12] tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
          Make every word stick.
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
          Crisp meanings, synonym webs, everyday idioms, and timed sprints tuned for daily memory.
        </p>
      </div>

      {/* Centrepiece 3D Flashcard Stack + Orbiting Badges */}
      <div
        className={`relative z-10 mx-auto flex w-full max-w-[440px] flex-col items-center justify-center ${
          compact
            ? "my-3 min-h-[156px]"
            : "my-3 min-h-[156px] lg:my-6 lg:min-h-[320px]"
        }`}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Orbiting chips (hidden on tiny compact mobile to prevent crowding) */}
        <div className="pointer-events-none hidden lg:block">
          {ORBIT_BADGES.map((badge) => (
            <span
              key={badge.label}
              className={`absolute ${badge.pos} ${badge.anim} inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md`}
              style={{ backgroundColor: badge.tone, color: badge.text }}
            >
              <span>{badge.icon}</span>
              <span>{badge.label}</span>
            </span>
          ))}
        </div>

        {/* 3D perspective stage */}
        <div
          className={`perspective-1000 relative w-full ${
            compact ? "max-w-[300px]" : "max-w-[300px] lg:max-w-[348px]"
          } ${welcomeFly ? "animate-card-welcome-fly" : "animate-stage-float"}`}
        >
          {/* Stacked depth cards underneath */}
          <div
            className="pointer-events-none absolute inset-0 translate-x-2.5 translate-y-2.5 rotate-[2.2deg] rounded-3xl border border-[var(--border-subtle)] opacity-60"
            style={{ background: "var(--auth-card-back)" }}
          />
          <div
            className="pointer-events-none absolute inset-0 -translate-x-2 translate-y-4 -rotate-[1.8deg] rounded-3xl border border-[var(--border-subtle)] opacity-35"
            style={{ background: "var(--auth-card-back)" }}
          />

          {/* Interactive/parallax top flashcard */}
          <div
            ref={cardLayerRef}
            className="preserve-3d relative w-full transition-transform duration-200 ease-out"
          >
            <div
              data-testid="flashcard-stage-card"
              data-flipped={flipped ? "true" : "false"}
              className={`preserve-3d relative w-full rounded-3xl transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                compact ? "min-h-[144px]" : "min-h-[144px] lg:min-h-[224px]"
              } ${flipped ? "rotate-y-180" : ""}`}
            >
              {/* FRONT FACE */}
              <div
                className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-[var(--border-strong)]/75 p-4 sm:p-5 lg:p-6"
                style={{
                  background: "var(--auth-card-front)",
                  boxShadow: "var(--auth-card-shadow)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-violet-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-violet-text)]">
                    <span>{card.trackIcon}</span>
                    <span>{card.trackLabel}</span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                    {card.pos}
                  </span>
                </div>

                <div className="my-auto py-1 text-center lg:py-2">
                  <p
                    className={`font-display font-bold tracking-tight text-[var(--text-primary)] ${
                      compact ? "text-2xl" : "text-2xl lg:text-4xl"
                    }`}
                  >
                    {card.headword}
                  </p>
                  {!compact && (
                    <p className="mt-2 hidden font-mono text-[11px] uppercase tracking-widest text-[var(--text-muted)] lg:block">
                      Recall meaning before flip
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="font-mono">
                    {cardIndex + 1}/{STAGE_CARDS.length}
                  </span>
                  <span className="font-mono">FSRS Active</span>
                </div>
              </div>

              {/* BACK FACE */}
              <div
                className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-[var(--accent-saffron)]/50 p-4 sm:p-5 lg:p-6"
                style={{
                  background: "var(--auth-card-back)",
                  boxShadow: "var(--auth-card-shadow)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[var(--text-primary)]">
                      {card.headword}
                    </span>
                    <span className="rounded-full bg-[var(--accent-saffron-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-saffron-text)]">
                      {card.pos}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium leading-snug text-[var(--text-primary)] sm:text-sm">
                    {card.meaning}
                  </p>
                </div>

                {!compact && (
                  <div className="hidden space-y-2 py-2 lg:block">
                    <div className="flex flex-wrap gap-1.5">
                      {card.synonyms.slice(0, 3).map((syn) => (
                        <span
                          key={syn}
                          className="rounded-lg bg-[var(--accent-violet-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-violet-text)]"
                        >
                          ≈ {syn}
                        </span>
                      ))}
                      {card.antonyms.slice(0, 2).map((ant) => (
                        <span
                          key={ant}
                          className="rounded-lg bg-[var(--accent-coral-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-coral-text)]"
                        >
                          ⇄ {ant}
                        </span>
                      ))}
                    </div>
                    <p className="rounded-xl bg-[var(--bg-surface)]/75 px-3 py-1.5 text-[11px] italic text-[var(--text-muted)]">
                      &ldquo;{card.example}&rdquo;
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between font-mono text-[10px] text-[var(--accent-mint-text)]">
                  <span>✓ Syn / Ant Web</span>
                  <span>+10 XP</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contact shadow under stack */}
        <div
          ref={shadowLayerRef}
          className="mt-5 h-3.5 w-48 rounded-full opacity-75 blur-md transition-transform duration-200"
          style={{ backgroundColor: "var(--auth-contact-shadow)" }}
        />
      </div>

      {/* Bottom 3 Truthful Feature Pills (desktop/tablet) */}
      <div className="relative z-10 hidden flex-wrap items-center gap-2 lg:flex">
        {FEATURE_PILLS.map((pill) => (
          <span
            key={pill}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--auth-chip-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] backdrop-blur-sm"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-saffron)]" />
            <span>{pill}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
