import { type AuthSparkMood, clampGaze } from "../features/auth/authValidation";

export type SparkMood = AuthSparkMood;

interface SparkMascotProps {
  mood?: SparkMood;
  size?: number;
  className?: string;
  label?: string;
  gazeX?: number;
  gazeY?: number;
}

/**
 * Spark — LexiSprint's pocket lightning-bolt mascot. Pure inline SVG + CSS (< 5 kB).
 */
export function SparkMascot({
  mood = "idle",
  size = 56,
  className = "",
  label,
  gazeX = 0,
  gazeY = 0,
}: SparkMascotProps) {
  const auraColor =
    mood === "happy"
      ? "var(--accent-mint)"
      : mood === "oops"
        ? "var(--accent-coral)"
        : "var(--accent-saffron)";

  const dx = mood === "watching" ? clampGaze(gazeX) * 2.1 : 0;
  const dy = mood === "watching" ? clampGaze(gazeY) * 1.4 : 0;

  const wrapperAnim =
    mood === "happy"
      ? "animate-spark-hop"
      : mood === "oops"
        ? "animate-field-shake"
        : mood === "idle"
          ? "animate-spark-bob"
          : "";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      data-testid="spark-mascot"
      data-mood={mood}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`shrink-0 ${wrapperAnim} ${className}`}
    >
      {/* Soft circular badge backdrop */}
      <circle
        cx="32"
        cy="32"
        r="29"
        fill="var(--accent-saffron-soft)"
        stroke={auraColor}
        strokeWidth="2"
      />

      {/* Lightning body */}
      <path
        d="M35 8L20 33H31L27 56L45 29H34L35 8Z"
        fill="#FFB020"
        stroke="#0B0F1A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner highlight facet */}
      <path d="M33.5 14L24.5 30.5H31.5L33.5 14Z" fill="#FFE08A" opacity="0.72" />

      {/* Expression layer */}
      {mood === "sleepy" ? (
        <>
          <path d="M26 28C27 29.5 29 29.5 30 28" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
          <path d="M34 28C35 29.5 37 29.5 38 28" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
          <circle cx="32" cy="34" r="1.6" fill="#0B0F1A" />
        </>
      ) : mood === "oops" ? (
        <>
          <path d="M26 26L29.5 29.5M29.5 26L26 29.5" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
          <path d="M34.5 26L38 29.5M38 26L34.5 29.5" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
          <path d="M29 35.5C30.5 33 33.5 33 35 35.5" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
          {/* Sweat drop */}
          <path
            d="M46 18C46 18 49.5 22 49.5 24.2C49.5 26.1 47.9 27.5 46 27.5C44.1 27.5 42.5 26.1 42.5 24.2C42.5 22 46 18 46 18Z"
            fill="#60A5FA"
            stroke="#0B0F1A"
            strokeWidth="1.4"
          />
        </>
      ) : mood === "happy" ? (
        <>
          <path d="M25.5 28.5C26.5 26 29.5 26 30.5 28.5" stroke="#0B0F1A" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M33.5 28.5C34.5 26 37.5 26 38.5 28.5" stroke="#0B0F1A" strokeWidth="2.1" strokeLinecap="round" />
          <path
            d="M27.5 33.5C29 37 35 37 36.5 33.5"
            stroke="#0B0F1A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="14" cy="18" r="2.2" fill="var(--accent-mint)" />
          <circle cx="50" cy="17" r="2.5" fill="var(--accent-violet)" />
          <circle cx="49" cy="44" r="1.8" fill="var(--accent-saffron)" />
        </>
      ) : mood === "shy" ? (
        <>
          <path
            d="M29 34.5C30.8 35.8 33.2 35.8 35 34.5"
            stroke="#0B0F1A"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {/* Rounded paws covering eyes */}
          <rect x="22" y="24" width="9" height="7" rx="3.5" fill="#FFE08A" stroke="#0B0F1A" strokeWidth="1.8" />
          <rect x="33" y="24" width="9" height="7" rx="3.5" fill="#FFE08A" stroke="#0B0F1A" strokeWidth="1.8" />
        </>
      ) : mood === "peeking" ? (
        <>
          {/* Left eye peeks, right eye still covered */}
          <circle cx="28" cy="27.5" r="2.1" fill="#0B0F1A" />
          <circle cx="28.6" cy="26.8" r="0.6" fill="#FFFFFF" />
          <path
            d="M29 34.5C30.8 36 33.2 36 35 34.5"
            stroke="#0B0F1A"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <rect x="22" y="29.5" width="8.5" height="5.5" rx="2.75" fill="#FFE08A" stroke="#0B0F1A" strokeWidth="1.6" />
          <rect x="33" y="24" width="9" height="7" rx="3.5" fill="#FFE08A" stroke="#0B0F1A" strokeWidth="1.8" />
        </>
      ) : (
        <>
          <g className={mood === "idle" ? "animate-spark-blink" : undefined}>
            <circle
              cx={28 + dx}
              cy={27.5 + dy}
              r="2.1"
              fill="#0B0F1A"
              style={{ transition: "cx 120ms ease-out, cy 120ms ease-out" }}
            />
            <circle
              cx={36 + dx}
              cy={27.5 + dy}
              r="2.1"
              fill="#0B0F1A"
              style={{ transition: "cx 120ms ease-out, cy 120ms ease-out" }}
            />
          </g>
          <path
            d="M28.5 33.5C30.5 35.5 33.5 35.5 35.5 33.5"
            stroke="#0B0F1A"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
