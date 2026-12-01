import { Fragment, useState } from "react";
import type { PracticeTrack, VocabItemType } from "../../api/types";
import { MeaningMap } from "./MeaningMap";
import { resolveIconEmoji } from "./trackMeta";

interface LearningBlockProps {
  headword: string;
  meaning: string;
  simpleExplanation?: string;
  hindiGloss?: string;
  exampleSentences?: string[];
  exampleSentence?: string;
  mnemonic?: string;
  usageNote?: string;
  synonyms?: string[];
  antonyms?: string[];
  itemType?: VocabItemType;
  track?: PracticeTrack;
  emoji?: string;
  compact?: boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedSentence({
  sentence,
  headword,
}: {
  sentence: string;
  headword: string;
}) {
  const cleanHeadword = headword.trim();
  if (!cleanHeadword) {
    return <>{sentence}</>;
  }
  const regex = new RegExp(`(${escapeRegExp(cleanHeadword)})`, "gi");
  const parts = sentence.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanHeadword.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-[var(--accent-saffron-soft)] px-1 py-0.5 font-semibold text-[var(--accent-saffron-text)]"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function LearningBlock({
  headword,
  meaning,
  simpleExplanation,
  hindiGloss,
  exampleSentences,
  exampleSentence,
  mnemonic,
  usageNote,
  synonyms = [],
  antonyms = [],
  itemType,
  track,
  emoji,
  compact = false,
}: LearningBlockProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const canSpeak =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const icon = resolveIconEmoji(emoji, track ?? itemType ?? "synonyms");
  const cleanSimple = (simpleExplanation ?? "").trim();
  const sayItSimplyText = cleanSimple || meaning.trim();

  // Combine exampleSentences + fallback exampleSentence without duplicates, max 3
  const rawSentences = [
    ...(exampleSentences ?? []),
    ...(exampleSentence ? [exampleSentence] : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const sentences = Array.from(new Set(rawSentences)).slice(0, 3);

  const cleanMnemonic = (mnemonic ?? "").trim();
  const cleanUsage = (usageNote ?? "").trim();
  const cleanHindi = (hindiGloss ?? "").trim();

  function handleSpeak(text: string) {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }

  async function handleCopy(text: string, idx: number) {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {/* Word header + Say it simply */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-saffron-soft)] text-lg"
            >
              {icon}
            </span>
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                {headword}
              </h3>
              {cleanHindi && (
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Hindi: {cleanHindi}
                </p>
              )}
            </div>
          </div>
          {canSpeak && (
            <button
              type="button"
              onClick={() => handleSpeak(headword)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
            >
              <span aria-hidden="true">🔊</span>
              <span>Pronounce</span>
            </button>
          )}
        </div>

        <div className="mt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
            Say it simply
          </p>
          <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
            {sayItSimplyText}
          </p>
          {cleanSimple && cleanSimple !== meaning.trim() && meaning.trim() && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Exam definition: {meaning.trim()}
            </p>
          )}
        </div>
      </div>

      {/* Meaning Map SVG */}
      <MeaningMap
        headword={headword}
        meaning={meaning}
        itemType={itemType}
        track={track}
        emoji={emoji}
        synonyms={synonyms}
        antonyms={antonyms}
      />

      {/* Examples (up to 3) */}
      {sentences.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            In real sentences
          </p>
          <ul className="mt-2 space-y-2">
            {sentences.map((sentence, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 rounded-lg bg-[var(--bg-elevated)]/65 px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <span className="leading-relaxed">
                  <HighlightedSentence sentence={sentence} headword={headword} />
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {canSpeak && (
                    <button
                      type="button"
                      onClick={() => handleSpeak(sentence)}
                      aria-label={`Listen to example ${idx + 1}`}
                      className="rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                    >
                      🔊
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(sentence, idx)}
                    aria-label={`Copy example ${idx + 1}`}
                    className="rounded-md px-2 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
                  >
                    {copiedIndex === idx ? "Copied" : "Copy"}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Memory trick & Usage note */}
      {(cleanMnemonic || cleanUsage) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {cleanMnemonic && (
            <div className="rounded-xl border border-[var(--accent-violet)]/35 bg-[var(--accent-violet-soft)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
                Memory trick
              </p>
              <p className="mt-1 text-sm text-[var(--text-primary)]">{cleanMnemonic}</p>
            </div>
          )}
          {cleanUsage && (
            <div className="rounded-xl border border-[var(--accent-mint)]/35 bg-[var(--accent-mint-soft)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                Usage & exam trap note
              </p>
              <p className="mt-1 text-sm text-[var(--text-primary)]">{cleanUsage}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
