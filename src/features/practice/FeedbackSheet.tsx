import { useEffect } from "react";
import type { PracticeAnswerResponse, PracticeTrack } from "../../api/types";
import { Button } from "../../components/Button";
import { CelebrationBurst } from "../../components/CelebrationBurst";
import { LearningBlock } from "./LearningBlock";
import { displayLevel } from "./trackMeta";

interface FeedbackSheetProps {
  result: PracticeAnswerResponse;
  track: PracticeTrack;
  selectedOptionLabel: string | null;
  wasInMistakeBankBefore: boolean;
  isBookmarked: boolean;
  isBookmarkPending: boolean;
  onToggleBookmark: () => void;
  onContinue: () => void;
}

export function FeedbackSheet({
  result,
  track,
  selectedOptionLabel,
  wasInMistakeBankBefore,
  isBookmarked,
  isBookmarkPending,
  onToggleBookmark,
  onContinue,
}: FeedbackSheetProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onContinue();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onContinue]);

  const { feedback, correct } = result;
  const celebrate = Boolean(result.level_up || result.goal_just_reached);
  const clearedFromBank = wasInMistakeBankBefore && !result.in_mistake_bank_after;

  return (
    <section
      aria-live="polite"
      aria-label={correct ? "Correct answer feedback" : "Incorrect answer feedback"}
      className={`animate-sheet-up relative rounded-2xl border-2 p-4 shadow-[var(--shadow-sheet)] sm:p-6 ${
        correct
          ? "border-[var(--accent-mint)] bg-[var(--bg-surface)]"
          : "border-[var(--accent-coral)] bg-[var(--bg-surface)]"
      }`}
    >
      <CelebrationBurst active={celebrate} />

      {/* Top verdict strip */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold ${
              correct
                ? "bg-[var(--accent-mint-soft)] text-[var(--accent-mint-text)]"
                : "bg-[var(--accent-coral-soft)] text-[var(--accent-coral-text)]"
            }`}
          >
            {correct ? "✓" : "✕"}
          </span>
          <div>
            <p
              className={`text-base font-bold ${
                correct
                  ? "text-[var(--accent-mint-text)]"
                  : "text-[var(--accent-coral-text)]"
              }`}
            >
              {correct ? "Spot on!" : "Not quite — locked in to review"}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[var(--accent-saffron-text)]">
                +{result.xp_gained} XP
              </span>
              {result.in_mistake_bank_after && !correct && (
                <span className="rounded-full bg-[var(--accent-coral-soft)] px-2 py-0.5 font-semibold text-[var(--accent-coral-text)]">
                  Added to Mistake Bank
                </span>
              )}
              {result.in_mistake_bank_after && correct && (
                <span className="rounded-full bg-[var(--accent-mint-soft)] px-2 py-0.5 font-semibold text-[var(--accent-mint-text)]">
                  Mistake Bank streak updated (3 in a row clears it)
                </span>
              )}
              {clearedFromBank && (
                <span className="rounded-full bg-[var(--accent-mint-soft)] px-2 py-0.5 font-semibold text-[var(--accent-mint-text)]">
                  Cleared from Mistake Bank!
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onToggleBookmark}
            disabled={isBookmarkPending}
            aria-pressed={isBookmarked}
          >
            {isBookmarked ? "★ Bookmarked" : "☆ Bookmark"}
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={onContinue}
            data-testid="practice-continue"
          >
            Continue (Enter)
          </Button>
        </div>
      </div>

      {/* Level up & Daily goal celebrations */}
      {(result.level_up || result.goal_just_reached) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {result.level_up && (
            <div className="rounded-xl border border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-saffron-text)]">
              🎉 Level up! You reached Level {displayLevel(result.level.level)}!
            </div>
          )}
          {result.goal_just_reached && (
            <div className="rounded-xl border border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-mint-text)]">
              🎯 Daily XP goal complete ({result.today_xp} XP today)!
            </div>
          )}
        </div>
      )}

      {/* Why not <your pick>? */}
      {!correct && feedback.distractor_explanation && (
        <div className="mt-3 rounded-xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] p-3 text-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-coral-text)]">
            {selectedOptionLabel
              ? `Why not "${selectedOptionLabel}"?`
              : "Why that choice doesn't fit"}
          </p>
          <p className="mt-1 text-[var(--text-primary)]">
            {feedback.distractor_explanation}
          </p>
        </div>
      )}

      {/* Rich Learning Block */}
      <div className="mt-4">
        <LearningBlock
          compact
          track={track}
          headword={feedback.headword}
          emoji={feedback.emoji}
          meaning={feedback.meaning}
          simpleExplanation={feedback.simple_explanation}
          hindiGloss={feedback.hindi_gloss}
          exampleSentences={feedback.example_sentences}
          mnemonic={feedback.mnemonic}
          usageNote={feedback.usage_note}
          synonyms={feedback.synonyms}
          antonyms={feedback.antonyms}
        />
      </div>
    </section>
  );
}
