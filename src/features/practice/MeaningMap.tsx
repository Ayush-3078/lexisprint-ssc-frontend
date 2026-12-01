import type { PracticeTrack, VocabItemType } from "../../api/types";
import { resolveIconEmoji, trackFromItemType } from "./trackMeta";

interface MeaningMapProps {
  headword: string;
  meaning: string;
  itemType?: VocabItemType;
  track?: PracticeTrack;
  emoji?: string;
  synonyms?: string[];
  antonyms?: string[];
}

function truncateLabel(text: string, max = 18): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export function MeaningMap({
  headword,
  meaning,
  itemType,
  track,
  emoji,
  synonyms = [],
  antonyms = [],
}: MeaningMapProps) {
  const activeTrack: PracticeTrack =
    track ?? (itemType ? trackFromItemType(itemType) : "synonyms");
  const cleanSyn = synonyms.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const cleanAnt = antonyms.map((a) => a.trim()).filter(Boolean).slice(0, 4);
  const glyph = resolveIconEmoji(emoji, activeTrack);

  // Idioms mode: Literal words vs Real meaning
  if (activeTrack === "idioms") {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Meaning Map — Literal vs Real
        </p>
        <svg
          viewBox="0 0 460 118"
          className="h-auto w-full max-w-lg"
          role="img"
          aria-label={`Idiom meaning map: "${headword}" does not mean its literal words; it means ${meaning}`}
        >
          <rect
            x="8"
            y="14"
            width="186"
            height="88"
            rx="14"
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <text
            x="24"
            y="38"
            fontSize="11"
            fontWeight="700"
            fill="var(--text-muted)"
          >
            LITERAL PICTURE
          </text>
          <text
            x="24"
            y="66"
            fontSize="14"
            fontWeight="700"
            fill="var(--text-primary)"
          >
            {glyph} {truncateLabel(headword, 20)}
          </text>

          {/* Contrast arrow */}
          <line
            x1="200"
            y1="58"
            x2="258"
            y2="58"
            stroke="var(--accent-saffron)"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />
          <circle
            cx="230"
            cy="58"
            r="14"
            fill="var(--accent-saffron)"
          />
          <text
            x="230"
            y="63"
            textAnchor="middle"
            fontSize="13"
            fontWeight="800"
            fill="#0B0F1A"
          >
            ≠
          </text>

          <rect
            x="264"
            y="14"
            width="188"
            height="88"
            rx="14"
            fill="var(--accent-saffron-soft)"
            stroke="var(--accent-saffron)"
            strokeWidth="2"
          />
          <text
            x="280"
            y="38"
            fontSize="11"
            fontWeight="700"
            fill="var(--accent-saffron-text)"
          >
            REAL MEANING
          </text>
          <text
            x="280"
            y="64"
            fontSize="13"
            fontWeight="700"
            fill="var(--text-primary)"
          >
            {truncateLabel(meaning, 23)}
          </text>
          {meaning.length > 23 && (
            <text
              x="280"
              y="83"
              fontSize="12"
              fill="var(--text-muted)"
            >
              {truncateLabel(meaning.slice(22), 25)}
            </text>
          )}
        </svg>
        <p className="sr-only">
          Literal idiom phrase {headword} actually means: {meaning}.
        </p>
      </div>
    );
  }

  // One-Word Substitution mode: Phrase -> Crisp 1-Word answer
  if (activeTrack === "ows") {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Meaning Map — Phrase to One Word
        </p>
        <svg
          viewBox="0 0 460 110"
          className="h-auto w-full max-w-lg"
          role="img"
          aria-label={`Phrase "${meaning}" compresses to one word: ${headword}`}
        >
          <rect
            x="8"
            y="14"
            width="210"
            height="82"
            rx="14"
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <text
            x="24"
            y="36"
            fontSize="11"
            fontWeight="700"
            fill="var(--text-muted)"
          >
            FULL PHRASE
          </text>
          <text
            x="24"
            y="60"
            fontSize="13"
            fontWeight="600"
            fill="var(--text-primary)"
          >
            {truncateLabel(meaning, 26)}
          </text>
          {meaning.length > 26 && (
            <text x="24" y="79" fontSize="12" fill="var(--text-muted)">
              {truncateLabel(meaning.slice(25), 28)}
            </text>
          )}

          <line
            x1="224"
            y1="55"
            x2="268"
            y2="55"
            stroke="var(--accent-mint)"
            strokeWidth="3"
          />
          <polygon points="266,48 280,55 266,62" fill="var(--accent-mint)" />

          <rect
            x="284"
            y="18"
            width="168"
            height="74"
            rx="16"
            fill="var(--accent-mint-soft)"
            stroke="var(--accent-mint)"
            strokeWidth="2"
          />
          <text
            x="368"
            y="42"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="var(--accent-mint-text)"
          >
            ONE WORD
          </text>
          <text
            x="368"
            y="68"
            textAnchor="middle"
            fontSize="16"
            fontWeight="800"
            fill="var(--text-primary)"
          >
            {truncateLabel(headword, 16)}
          </text>
        </svg>
        <p className="sr-only">
          Phrase "{meaning}" means {headword}.
        </p>
      </div>
    );
  }

  // No synonyms or antonyms? Render compact Word <-> Meaning map cleanly
  if (cleanSyn.length === 0 && cleanAnt.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Meaning Map
        </p>
        <svg
          viewBox="0 0 420 84"
          className="h-auto w-full max-w-md"
          role="img"
          aria-label={`${headword} means ${meaning}`}
        >
          <rect
            x="8"
            y="14"
            width="160"
            height="56"
            rx="14"
            fill="var(--accent-saffron-soft)"
            stroke="var(--accent-saffron)"
            strokeWidth="2"
          />
          <text
            x="88"
            y="47"
            textAnchor="middle"
            fontSize="15"
            fontWeight="800"
            fill="var(--text-primary)"
          >
            {truncateLabel(headword, 16)}
          </text>
          <line
            x1="172"
            y1="42"
            x2="210"
            y2="42"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
          />
          <rect
            x="212"
            y="14"
            width="200"
            height="56"
            rx="14"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="312"
            y="47"
            textAnchor="middle"
            fontSize="13"
            fontWeight="600"
            fill="var(--text-primary)"
          >
            {truncateLabel(meaning, 24)}
          </text>
        </svg>
      </div>
    );
  }

  // Synonyms & Antonyms radial/columns SVG map (supports synonyms-only, antonyms-only, or both)
  const rowCount = Math.max(cleanSyn.length, cleanAnt.length, 1);
  const svgHeight = Math.max(118, 40 + rowCount * 38);
  const centerY = svgHeight / 2;
  const hasSyn = cleanSyn.length > 0;
  const hasAnt = cleanAnt.length > 0;
  const centerX = hasSyn && hasAnt ? 230 : hasSyn ? 110 : 350;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Meaning Map
        </p>
        <div className="flex items-center gap-3 text-[11px] font-medium">
          {hasSyn && (
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-violet-text)]">
              <span className="inline-block h-0.5 w-3 bg-[var(--accent-violet)]" />
              Same sense
            </span>
          )}
          {hasAnt && (
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-coral-text)]">
              <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-[var(--accent-coral)]" />
              Opposite
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 460 ${svgHeight}`}
        className="h-auto w-full max-w-lg"
        role="img"
        aria-label={`Meaning map for ${headword}. ${hasSyn ? `Synonyms: ${cleanSyn.join(", ")}. ` : ""}${hasAnt ? `Antonyms: ${cleanAnt.join(", ")}.` : ""}`}
      >
        {/* Syn connectors (violet solid lines) */}
        {cleanSyn.map((syn, idx) => {
          const y = 26 + ((svgHeight - 52) / Math.max(cleanSyn.length, 1)) * (idx + 0.5);
          const targetX = hasSyn && hasAnt ? 140 : 280;
          const lineStartX = hasSyn && hasAnt ? centerX - 66 : centerX + 66;
          return (
            <g key={`syn-${syn}-${idx}`}>
              <path
                d={`M ${lineStartX} ${centerY} C ${(lineStartX + targetX) / 2} ${centerY}, ${(lineStartX + targetX) / 2} ${y}, ${targetX} ${y}`}
                fill="none"
                stroke="var(--accent-violet)"
                strokeWidth="2"
              />
              <rect
                x={hasSyn && hasAnt ? 12 : 280}
                y={y - 15}
                width={128}
                height={30}
                rx={10}
                fill="var(--accent-violet-soft)"
                stroke="var(--accent-violet)"
                strokeWidth="1.5"
              />
              <text
                x={hasSyn && hasAnt ? 76 : 344}
                y={y + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="var(--accent-violet-text)"
              >
                {truncateLabel(syn, 15)}
              </text>
            </g>
          );
        })}

        {/* Ant connectors (coral dashed lines) */}
        {cleanAnt.map((ant, idx) => {
          const y = 26 + ((svgHeight - 52) / Math.max(cleanAnt.length, 1)) * (idx + 0.5);
          const targetX = hasSyn && hasAnt ? 320 : 180;
          const lineStartX = hasSyn && hasAnt ? centerX + 66 : centerX - 66;
          return (
            <g key={`ant-${ant}-${idx}`}>
              <path
                d={`M ${lineStartX} ${centerY} C ${(lineStartX + targetX) / 2} ${centerY}, ${(lineStartX + targetX) / 2} ${y}, ${targetX} ${y}`}
                fill="none"
                stroke="var(--accent-coral)"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <rect
                x={hasSyn && hasAnt ? 320 : 52}
                y={y - 15}
                width={128}
                height={30}
                rx={10}
                fill="var(--accent-coral-soft)"
                stroke="var(--accent-coral)"
                strokeWidth="1.5"
              />
              <text
                x={hasSyn && hasAnt ? 384 : 116}
                y={y + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="var(--accent-coral-text)"
              >
                {truncateLabel(ant, 15)}
              </text>
            </g>
          );
        })}

        {/* Center headword node */}
        <rect
          x={centerX - 66}
          y={centerY - 24}
          width={132}
          height={48}
          rx={16}
          fill="var(--accent-saffron)"
          stroke="var(--accent-saffron-shadow)"
          strokeWidth="2"
        />
        <text
          x={centerX}
          y={centerY + 5}
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill="#0B0F1A"
        >
          {truncateLabel(headword, 14)}
        </text>
      </svg>

      {/* Text-accessible companion list for screen readers */}
      <div className="sr-only">
        {hasSyn && <p>Synonyms of {headword}: {cleanSyn.join(", ")}</p>}
        {hasAnt && <p>Antonyms of {headword}: {cleanAnt.join(", ")}</p>}
      </div>
    </div>
  );
}
