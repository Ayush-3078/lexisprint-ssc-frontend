import { useEffect, useRef } from "react";
import type { ReviewRating, StudyCard } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ReactionTimerBadge } from "./ReactionTimerBadge";
import { SPEED_GATE_MS, type LastRatingFeedback } from "./sessionReducer";
import type { PauseableTimer } from "./timer";

const ITEM_TYPE_LABELS: Record<StudyCard["item_type"], string> = {
  synonym: "Synonym",
  antonym: "Antonym",
  idiom: "Idiom & Phrase",
  ows: "One-Word Substitution",
  confused: "Confusable Word",
  spelling: "Spelling",
};

interface FlashcardViewProps {
  card: StudyCard;
  phase: "front" | "back";
  timer: PauseableTimer;
  revealedReactionMs: number;
  bookmarkPending: boolean;
  ratingDisabled: boolean;
  lastFeedback: LastRatingFeedback | null;
  onReveal: () => void;
  onRate: (rating: ReviewRating) => void;
  onToggleBookmark: () => void;
}

function formatIntervalLabel(days: number): string {
  if (days <= 0) return "later today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

export function FlashcardView({
  card,
  phase,
  timer,
  revealedReactionMs,
  bookmarkPending,
  ratingDisabled,
  lastFeedback,
  onReveal,
  onRate,
  onToggleBookmark,
}: FlashcardViewProps) {
  const backRegionRef = useRef<HTMLDivElement | null>(null);
  const frontRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (phase === "back") {
      backRegionRef.current?.focus();
    } else {
      frontRegionRef.current?.focus();
    }
  }, [phase, card.id]);

  const isSlowRecall = phase === "back" && revealedReactionMs > SPEED_GATE_MS;
  const showAntonymsFirst = card.item_type === "antonym";

  return (
    <div className="space-y-4">
      <div
        aria-live="polite"
        className="sr-only"
      >
        {phase === "back"
          ? `Answer revealed for ${card.headword}. Meaning: ${card.meaning}`
          : `New card: ${card.headword}`}
      </div>

      {lastFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <span>
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {lastFeedback.headword}
            </strong>{" "}
            — Next review: <span className="font-medium">{formatIntervalLabel(lastFeedback.scheduledDays)}</span>{" "}
            ({lastFeedback.stateLabel})
          </span>
          <span className="flex items-center gap-2">
            {lastFeedback.speedGateApplied && (
              <span className="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Speed gate applied
              </span>
            )}
            {lastFeedback.isLeech && (
              <span className="rounded bg-rose-100 px-2 py-0.5 font-medium text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                Leech
              </span>
            )}
          </span>
        </div>
      )}

      <Card className="space-y-6 p-6 sm:p-8">
        {/* Card header metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              {ITEM_TYPE_LABELS[card.item_type]}
            </span>
            {card.is_new && (
              <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                New
              </span>
            )}
            {card.pyq_tags.map((tag, idx) => (
              <span
                key={`${tag.exam}-${tag.year}-${tag.tier}-${idx}`}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {tag.exam} {tag.year} {tag.tier}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <ReactionTimerBadge
              timer={timer}
              running={phase === "front"}
              frozenMs={revealedReactionMs}
            />
            <button
              type="button"
              onClick={onToggleBookmark}
              disabled={bookmarkPending}
              aria-pressed={card.is_bookmarked}
              aria-label={card.is_bookmarked ? "Remove bookmark (B)" : "Bookmark card (B)"}
              className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                card.is_bookmarked
                  ? "border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <span aria-hidden="true">{card.is_bookmarked ? "★" : "☆"}</span>
              <span className="ml-1 hidden sm:inline">B</span>
            </button>
          </div>
        </div>

        {/* Headword (always visible on both front & back) */}
        <div className="py-2 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
            {card.headword}
          </h2>
        </div>

        {phase === "front" ? (
          <div
            ref={frontRegionRef}
            tabIndex={-1}
            className="flex flex-col items-center gap-3 pt-2 focus:outline-none"
          >
            <Button
              size="lg"
              onClick={onReveal}
              className="w-full min-h-[48px] sm:w-auto sm:min-w-[220px]"
            >
              Show answer <span className="ml-1 font-mono text-xs opacity-80">(Space)</span>
            </Button>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Think of meaning, synonyms &amp; antonyms before revealing
            </p>
          </div>
        ) : (
          <div
            ref={backRegionRef}
            tabIndex={-1}
            className="space-y-5 border-t border-slate-200 pt-5 focus:outline-none dark:border-slate-800"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Meaning
              </p>
              <p className="mt-1 text-base font-medium text-slate-900 sm:text-lg dark:text-slate-100">
                {card.meaning}
              </p>
              {card.hindi_gloss && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {card.hindi_gloss}
                </p>
              )}
            </div>

            {/* Synonyms & Antonyms (relevant polarity first) */}
            {(card.synonyms.length > 0 || card.antonyms.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {showAntonymsFirst ? (
                  <>
                    <ChipGroup title="Antonyms" items={card.antonyms} variant="antonym" />
                    <ChipGroup title="Synonyms" items={card.synonyms} variant="synonym" />
                  </>
                ) : (
                  <>
                    <ChipGroup title="Synonyms" items={card.synonyms} variant="synonym" />
                    <ChipGroup title="Antonyms" items={card.antonyms} variant="antonym" />
                  </>
                )}
              </div>
            )}

            {card.example_sentence && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Example
                </p>
                <p className="mt-1 text-sm italic text-slate-700 dark:text-slate-300">
                  &ldquo;{card.example_sentence}&rdquo;
                </p>
              </div>
            )}

            {card.mnemonic && (
              <div className="rounded-lg border border-indigo-200/70 bg-indigo-50/60 px-4 py-3 dark:border-indigo-900 dark:bg-indigo-950/40">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                  Mnemonic Hook
                </p>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{card.mnemonic}</p>
              </div>
            )}

            {isSlowRecall && (
              <div
                role="note"
                className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
              >
                Slow recall: Easy will count as Good
              </div>
            )}

            {/* 4 FSRS Rating Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
              <button
                type="button"
                disabled={ratingDisabled}
                onClick={() => onRate(1)}
                className="flex min-h-[52px] flex-col items-center justify-center rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
              >
                <span className="text-sm font-semibold">
                  <span className="mr-1 font-mono text-xs">[1]</span>Again
                </span>
                <span className="text-[11px] opacity-80">Re-queue soon</span>
              </button>

              <button
                type="button"
                disabled={ratingDisabled}
                onClick={() => onRate(2)}
                className="flex min-h-[52px] flex-col items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
              >
                <span className="text-sm font-semibold">
                  <span className="mr-1 font-mono text-xs">[2]</span>Hard
                </span>
                <span className="text-[11px] opacity-80">Needed effort</span>
              </button>

              <button
                type="button"
                disabled={ratingDisabled}
                onClick={() => onRate(3)}
                className="flex min-h-[52px] flex-col items-center justify-center rounded-lg border border-indigo-400 bg-indigo-600 px-3 py-2 text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                <span className="text-sm font-semibold">
                  <span className="mr-1 font-mono text-xs">[3]</span>Good
                </span>
                <span className="text-[11px] opacity-90">Solid recall</span>
              </button>

              <button
                type="button"
                disabled={ratingDisabled}
                onClick={() => onRate(4)}
                className="flex min-h-[52px] flex-col items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
              >
                <span className="text-sm font-semibold">
                  <span className="mr-1 font-mono text-xs">[4]</span>Easy
                </span>
                <span className="text-[11px] opacity-85">
                  {isSlowRecall ? "counts as Good" : "Instant recall"}
                </span>
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function ChipGroup({
  title,
  items,
  variant,
}: {
  title: string;
  items: string[];
  variant: "synonym" | "antonym";
}) {
  if (items.length === 0) return null;
  const chipClasses =
    variant === "synonym"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800"
      : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800";

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((term) => (
          <span
            key={term}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${chipClasses}`}
          >
            {term}
          </span>
        ))}
      </div>
    </div>
  );
}
