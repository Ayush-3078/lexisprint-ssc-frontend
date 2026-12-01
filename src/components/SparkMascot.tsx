export type SparkMood = "idle" | "happy" | "oops" | "sleepy";

interface SparkMascotProps {
  mood?: SparkMood;
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Spark — LexiSprint's pocket lightning-bolt mascot. Pure inline SVG, zero external assets.
 */
export function SparkMascot({
  mood = "idle",
  size = 56,
  className = "",
  label,
}: SparkMascotProps) {
  const auraColor =
    mood === "happy"
      ? "var(--accent-mint)"
      : mood === "oops"
        ? "var(--accent-coral)"
        : "var(--accent-saffron)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`shrink-0 ${className}`}
    >
      {/* Soft rounded badge backdrop */}
      <circle
        cx="32"
        cy="32"
        r="29"
        fill="var(--accent-saffron-soft)"
        stroke={auraColor}
        strokeWidth="2"
      />

      {/* Top electric crest */}
      <path
        d="M35 8L20 33H31L27 56L45 29H34L35 8Z"
        fill="#FFB020"
        stroke="#0B0F1A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Inner highlight facet */}
      <path d="M33.5 14L24.5 30.5H31.5L33.5 14Z" fill="#FFE08A" opacity="0.7" />

      {/* Eyes + mouth expression */}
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
          <path d="M29 35C30.5 33 33.5 33 35 35" stroke="#0B0F1A" strokeWidth="2" strokeLinecap="round" />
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
          {/* Little celebration stars */}
          <circle cx="14" cy="18" r="2.2" fill="var(--accent-mint)" />
          <circle cx="50" cy="17" r="2.5" fill="var(--accent-violet)" />
        </>
      ) : (
        <>
          <circle cx="28" cy="27.5" r="2" fill="#0B0F1A" />
          <circle cx="36" cy="27.5" r="2" fill="#0B0F1A" />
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
