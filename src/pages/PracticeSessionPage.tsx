import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError } from "../api/client";
import {
  fetchPracticeHome,
  fetchPracticeNext,
  fetchPracticeTracks,
  submitPracticeAnswer,
  toggleStudyBookmark,
} from "../api/endpoints";
import type {
  PracticeAnswerResponse,
  PracticeQuestionPrompt,
  PracticeTrackFilter,
} from "../api/types";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Skeleton } from "../components/Skeleton";
import { SparkMascot } from "../components/SparkMascot";
import { FeedbackSheet } from "../features/practice/FeedbackSheet";
import {
  isSoundEnabled,
  playCelebrationFanfare,
  playCorrectChime,
  playWrongThud,
  setSoundEnabled,
} from "../features/practice/soundEffects";
import {
  TRACK_META,
  displayLevel,
  getTrackMeta,
  isPracticeTrackFilter,
  resolveIconEmoji,
} from "../features/practice/trackMeta";

interface PracticeSessionPageProps {
  mistakesOnly?: boolean;
}

const OPTION_KEYS = ["1", "2", "3", "4"];
const OPTION_LETTERS = ["A", "B", "C", "D"];

async function submitWithBackoff(payload: {
  question_id: number;
  selected_index: number | null;
  time_ms: number;
  combo: number;
}): Promise<PracticeAnswerResponse> {
  const delays = [350, 900];
  let attempt = 0;
  while (true) {
    try {
      return await submitPracticeAnswer(payload);
    } catch (err) {
      // Never retry explicit 4xx validation/client errors
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      if (attempt >= delays.length) {
        throw err;
      }
      await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
      attempt += 1;
    }
  }
}

export function PracticeSessionPage({
  mistakesOnly = false,
}: PracticeSessionPageProps) {
  const { track: rawTrack } = useParams<{ track: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const rawListParam = searchParams.get("list");
  const listId =
    rawListParam && /^\d+$/.test(rawListParam) ? Number(rawListParam) : null;

  const validTrack: PracticeTrackFilter = isPracticeTrackFilter(rawTrack)
    ? rawTrack
    : "synonyms";
  const trackMeta = getTrackMeta(validTrack);

  const tracksQuery = useQuery({
    queryKey: ["practice", "tracks"],
    queryFn: fetchPracticeTracks,
    staleTime: 60_000,
  });

  const homeQuery = useQuery({
    queryKey: ["practice", "home"],
    queryFn: fetchPracticeHome,
    staleTime: 30_000,
  });

  const [questions, setQuestions] = useState<PracticeQuestionPrompt[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [noMoreQuestions, setNoMoreQuestions] = useState(false);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [activeResult, setActiveResult] = useState<PracticeAnswerResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [mistakesLogged, setMistakesLogged] = useState(0);
  const [mistakesCleared, setMistakesCleared] = useState(0);
  const [bookmarkedItems, setBookmarkedItems] = useState<Record<number, boolean>>({});
  const [latestLevel, setLatestLevel] = useState<number | null>(null);
  const [latestTodayXp, setLatestTodayXp] = useState<number | null>(null);

  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [finished, setFinished] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  const recentItemIdsRef = useRef<number[]>([]);
  const prefetchInFlightRef = useRef(false);
  const submitLockRef = useRef(false);
  const questionShownAtRef = useRef<number>(Date.now());
  const sessionKeyRef = useRef(0);

  const currentQuestion = questions[currentIndex] ?? null;
  const trackSummary =
    validTrack === "daily"
      ? undefined
      : tracksQuery.data?.tracks.find((t) => t.track === validTrack);
  const dailyGoalXp = homeQuery.data?.daily_goal_xp ?? 50;
  const todayXp = latestTodayXp ?? homeQuery.data?.today_xp ?? 0;

  const loadBatch = useCallback(
    async (reset: boolean) => {
      const mySession = sessionKeyRef.current;
      if (reset) {
        setInitialLoading(true);
        setLoadError(null);
        setNoMoreQuestions(false);
      } else {
        if (prefetchInFlightRef.current) return;
        prefetchInFlightRef.current = true;
      }

      try {
        const res = await fetchPracticeNext({
          track: validTrack,
          count: 5,
          exclude_ids: recentItemIdsRef.current.slice(-10),
          mistakes_only: mistakesOnly,
          variety: true,
          ...(listId ? { list_id: listId } : {}),
        });
        if (sessionKeyRef.current !== mySession) return;

        const incoming = res.questions;
        if (incoming.length === 0) {
          setNoMoreQuestions(true);
        } else {
          const newIds = incoming.map((q) => q.item_id);
          recentItemIdsRef.current = [...recentItemIdsRef.current, ...newIds].slice(-10);
          setQuestions((prev) => (reset ? incoming : [...prev, ...incoming]));
          if (reset) {
            setCurrentIndex(0);
            questionShownAtRef.current = Date.now();
          }
        }
      } catch (err) {
        if (sessionKeyRef.current !== mySession) return;
        if (reset) {
          setLoadError(
            err instanceof Error ? err.message : "Could not start practice session.",
          );
        }
      } finally {
        if (reset) {
          setInitialLoading(false);
        }
        prefetchInFlightRef.current = false;
      }
    },
    [validTrack, mistakesOnly, listId],
  );

  // Start fresh when track or mode changes
  useEffect(() => {
    sessionKeyRef.current += 1;
    recentItemIdsRef.current = [];
    prefetchInFlightRef.current = false;
    submitLockRef.current = false;
    setQuestions([]);
    setCurrentIndex(0);
    setSelectedIndex(null);
    setActiveResult(null);
    setSubmitError(null);
    setCombo(0);
    setBestCombo(0);
    setAnsweredCount(0);
    setCorrectCount(0);
    setSessionXp(0);
    setMistakesLogged(0);
    setMistakesCleared(0);
    setFinished(false);
    setShowFinishDialog(false);
    void loadBatch(true);
  }, [loadBatch]);

  // Background prefetch when <= 2 questions remain in queue
  useEffect(() => {
    if (
      !initialLoading &&
      !finished &&
      !noMoreQuestions &&
      questions.length > 0 &&
      questions.length - (currentIndex + 1) <= 2
    ) {
      void loadBatch(false);
    }
  }, [currentIndex, finished, initialLoading, loadBatch, noMoreQuestions, questions.length]);

  const bookmarkMutation = useMutation({
    mutationFn: (itemId: number) => toggleStudyBookmark(itemId),
    onSuccess: (res) => {
      setBookmarkedItems((prev) => ({ ...prev, [res.item_id]: res.is_bookmarked }));
    },
  });

  const handleSelectOption = useCallback(
    async (optionIndex: number) => {
      if (!currentQuestion || activeResult || submitLockRef.current || finished) {
        return;
      }
      submitLockRef.current = true;
      setSelectedIndex(optionIndex);
      setIsSubmitting(true);
      setSubmitError(null);

      const elapsedMs = Math.max(0, Date.now() - questionShownAtRef.current);

      try {
        const res = await submitWithBackoff({
          question_id: currentQuestion.id,
          selected_index: optionIndex,
          time_ms: elapsedMs,
          combo,
        });

        setActiveResult(res);
        setAnsweredCount((c) => c + 1);
        setSessionXp((xp) => xp + res.xp_gained);
        setLatestLevel(res.level.level);
        setLatestTodayXp(res.today_xp);

        if (res.correct) {
          setCorrectCount((c) => c + 1);
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          setBestCombo((best) => Math.max(best, nextCombo));
          if (soundOn) {
            if (res.level_up || res.goal_just_reached) {
              playCelebrationFanfare();
            } else {
              playCorrectChime(nextCombo);
            }
          }
          if (currentQuestion.in_mistake_bank && !res.in_mistake_bank_after) {
            setMistakesCleared((c) => c + 1);
          }
        } else {
          setCombo(0);
          setMistakesLogged((c) => c + 1);
          if (soundOn) {
            playWrongThud();
          }
        }
      } catch (err) {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Could not save your answer. Please retry.",
        );
      } finally {
        setIsSubmitting(false);
        submitLockRef.current = false;
      }
    },
    [activeResult, combo, currentQuestion, finished, soundOn],
  );

  const invalidatePracticeCaches = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["practice", "home"] });
    void queryClient.invalidateQueries({ queryKey: ["practice", "tracks"] });
    void queryClient.invalidateQueries({ queryKey: ["practice", "mistakes"] });
    void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  }, [queryClient]);

  const handleFinishSession = useCallback(() => {
    setShowFinishDialog(false);
    setFinished(true);
    invalidatePracticeCaches();
  }, [invalidatePracticeCaches]);

  const handleContinue = useCallback(() => {
    const nextIdx = currentIndex + 1;
    setSelectedIndex(null);
    setActiveResult(null);
    setSubmitError(null);

    if (nextIdx >= questions.length && noMoreQuestions) {
      handleFinishSession();
      return;
    }

    setCurrentIndex(nextIdx);
    questionShownAtRef.current = Date.now();
  }, [currentIndex, handleFinishSession, noMoreQuestions, questions.length]);

  // Global keyboard shortcuts: 1-4 / A-D select option; Esc toggles finish dialog
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (finished) return;

      if (e.key === "Escape") {
        e.preventDefault();
        setShowFinishDialog((prev) => !prev);
        return;
      }

      if (showFinishDialog || activeResult || isSubmitting || !currentQuestion) {
        return;
      }

      const numIdx = OPTION_KEYS.indexOf(e.key);
      if (numIdx !== -1 && numIdx < currentQuestion.options.length) {
        e.preventDefault();
        void handleSelectOption(numIdx);
        return;
      }

      const letterIdx = OPTION_LETTERS.indexOf(e.key.toUpperCase());
      if (letterIdx !== -1 && letterIdx < currentQuestion.options.length) {
        e.preventDefault();
        void handleSelectOption(letterIdx);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeResult,
    currentQuestion,
    finished,
    handleSelectOption,
    isSubmitting,
    showFinishDialog,
  ]);

  if (!isPracticeTrackFilter(rawTrack)) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <h1 className="font-display text-2xl font-bold">Unknown practice track</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Pick Daily Mix or one of the four tracks in the Practice Arena.
          </p>
          <Button className="mt-5" onClick={() => navigate("/practice")}>
            Back to Practice Arena
          </Button>
        </Card>
      </main>
    );
  }

  // Session Recap screen
  if (finished) {
    const accuracy =
      answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-10">
        <div className="mx-auto max-w-xl space-y-6">
          <Card className="animate-pop-in p-6 text-center sm:p-8">
            <div className="flex justify-center">
              <SparkMascot mood="happy" size={76} label="Spark cheering your sprint recap" />
            </div>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Sprint complete
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              {trackMeta.label} Recap
            </h1>
            {latestLevel !== null && (
              <p className="mt-2 inline-flex rounded-full bg-[var(--accent-violet-soft)] px-3 py-1 font-mono text-xs font-bold text-[var(--accent-violet-text)]">
                Level {displayLevel(latestLevel)}
              </p>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Answered
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                  {answeredCount}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Accuracy
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-mint-text)]">
                  {accuracy}%
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  XP Earned
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-saffron-text)]">
                  +{sessionXp}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  Best Combo
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent-coral-text)]">
                  {bestCombo}x
                </p>
              </div>
            </div>

            {(mistakesLogged > 0 || mistakesCleared > 0) && (
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-semibold">
                {mistakesLogged > 0 && (
                  <span className="rounded-full bg-[var(--accent-coral-soft)] px-3 py-1 text-[var(--accent-coral-text)]">
                    {mistakesLogged} added to Mistake Bank
                  </span>
                )}
                {mistakesCleared > 0 && (
                  <span className="rounded-full bg-[var(--accent-mint-soft)] px-3 py-1 text-[var(--accent-mint-text)]">
                    {mistakesCleared} cleared from Mistake Bank
                  </span>
                )}
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  sessionKeyRef.current += 1;
                  recentItemIdsRef.current = [];
                  setQuestions([]);
                  setCurrentIndex(0);
                  setAnsweredCount(0);
                  setCorrectCount(0);
                  setSessionXp(0);
                  setCombo(0);
                  setBestCombo(0);
                  setMistakesLogged(0);
                  setMistakesCleared(0);
                  setFinished(false);
                  void loadBatch(true);
                }}
              >
                Practice again
              </Button>
              <Link
                to={
                  validTrack === "daily"
                    ? "/practice/mistakes"
                    : `/practice/${validTrack}/mistakes`
                }
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                Review mistakes
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                Back to Home
              </Link>
            </div>
          </Card>
        </div>
      </main>
    );
  }

  const comboTierClass =
    combo >= 10
      ? "scale-105 border-[var(--accent-saffron)] bg-[var(--accent-saffron)] text-[#0B0F1A]"
      : combo >= 5
        ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral-text)]"
        : combo >= 3
          ? "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)] text-[var(--accent-saffron-text)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]";

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-12 text-[var(--text-primary)]">
      {/* Focused Session Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowFinishDialog(true)}
            >
              Finish (Esc)
            </Button>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: trackMeta.accentSoft,
                color: trackMeta.accentText,
              }}
            >
              <span aria-hidden="true">{trackMeta.icon}</span>
              <span>{trackMeta.shortLabel}</span>
            </span>
            {listId !== null && (
              <span className="rounded-full bg-[var(--accent-violet-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-violet-text)]">
                Custom List
              </span>
            )}
            {validTrack === "daily" && currentQuestion && (
              <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] sm:inline-flex">
                {TRACK_META[currentQuestion.track].shortLabel}
              </span>
            )}
            {mistakesOnly && (
              <span className="rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-coral-text)]">
                Mistakes Only
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
              }}
              aria-pressed={soundOn}
              aria-label={soundOn ? "Mute practice sound effects" : "Enable practice sound effects"}
              title={soundOn ? "Sound effects on" : "Sound effects muted"}
              className="inline-flex min-h-[34px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
            >
              {soundOn ? "🔊" : "🔇"}
            </button>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs font-bold tabular-nums transition-transform ${comboTierClass}`}
              title="Correct answer combo"
            >
              <span aria-hidden="true">🔥</span>
              <span>{combo}x</span>
            </span>
            <span className="rounded-full bg-[var(--accent-saffron-soft)] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-[var(--accent-saffron-text)]">
              +{sessionXp} XP
            </span>
          </div>
        </div>

        {/* Daily goal mini bar */}
        <div className="mx-auto max-w-3xl px-4 pb-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Question #{currentIndex + 1}</span>
            <span className="font-mono tabular-nums">
              Today: {todayXp}/{dailyGoalXp} XP
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--accent-saffron)] transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((todayXp / Math.max(dailyGoalXp, 1)) * 100),
                )}%`,
              }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {trackSummary && trackSummary.can_start && trackSummary.total_items <= 15 && (
          <p className="rounded-xl border border-[var(--accent-saffron)]/40 bg-[var(--accent-saffron-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent-saffron-text)]">
            Only {trackSummary.total_items} words here yet. Add more in Library/Admin.
          </p>
        )}

        {initialLoading && (
          <Card className="space-y-4 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-64" />
            <div className="grid gap-3 pt-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          </Card>
        )}

        {loadError && (
          <Card className="border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] p-6">
            <h1 className="font-display text-xl font-bold text-[var(--accent-coral-text)]">
              Cannot start {trackMeta.label} practice
            </h1>
            <p className="mt-2 text-sm text-[var(--text-primary)]">{loadError}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void loadBatch(true)}>
                Retry
              </Button>
              <Link
                to="/dashboard"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold"
              >
                Back to Home
              </Link>
            </div>
          </Card>
        )}

        {!initialLoading && !loadError && !currentQuestion && noMoreQuestions && (
          <Card className="p-8 text-center">
            <div className="flex justify-center">
              <SparkMascot mood="happy" size={64} label="Spark celebrating empty mistake bank" />
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-[var(--text-primary)]">
              {mistakesOnly
                ? `Zero active mistakes in ${trackMeta.label}!`
                : `You finished everything in ${trackMeta.label} for now`}
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              {mistakesOnly
                ? "Every tricky word here has been cleared. Jump into normal endless practice next."
                : "Try another track or return Home."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {mistakesOnly && (
                <Link
                  to={`/practice/${validTrack}`}
                  className="btn-chunky inline-flex min-h-[46px] items-center rounded-xl bg-[var(--accent-saffron)] px-5 py-2 text-sm font-bold text-[var(--text-on-saffron)]"
                >
                  Practice {trackMeta.shortLabel}
                </Link>
              )}
              <Link
                to="/dashboard"
                className="inline-flex min-h-[46px] items-center rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold"
              >
                Back to Home
              </Link>
            </div>
          </Card>
        )}

        {!initialLoading && !loadError && currentQuestion && (
          <>
            {/* Question Stem Card (always stays visible above feedback sheet) */}
            <Card className="p-5 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
                    style={{
                      backgroundColor: trackMeta.accentSoft,
                      color: trackMeta.accentText,
                    }}
                  >
                    {resolveIconEmoji(currentQuestion.emoji, currentQuestion.track)}
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {currentQuestion.question_type === "fill_blank"
                        ? "Fill in the blank"
                        : currentQuestion.question_type === "odd_one_out"
                          ? "Odd one out"
                          : currentQuestion.question_type.replace(/_/g, " ")}
                    </p>
                    {currentQuestion.question_type === "fill_blank" &&
                    currentQuestion.prompt.includes("_____") ? (
                      <h1 className="mt-1 font-display text-xl font-bold leading-relaxed text-[var(--text-primary)] sm:text-2xl">
                        {currentQuestion.prompt
                          .replace(/^Complete the sentence:\s*/i, "")
                          .split("_____")
                          .map((part, idx, arr) => (
                            <span key={idx}>
                              {part}
                              {idx < arr.length - 1 && (
                                <span className="mx-1 inline-block rounded-lg border-b-2 border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)] px-2.5 py-0.5 font-mono text-base font-bold text-[var(--accent-saffron-text)]">
                                  _____
                                </span>
                              )}
                            </span>
                          ))}
                      </h1>
                    ) : (
                      <h1 className="mt-0.5 font-display text-xl font-bold leading-snug text-[var(--text-primary)] sm:text-2xl">
                        {currentQuestion.prompt}
                      </h1>
                    )}
                  </div>
                </div>

                {currentQuestion.in_mistake_bank && (
                  <span className="shrink-0 rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-coral-text)]">
                    Mistake Bank
                  </span>
                )}
              </div>

              {/* Options */}
              <div
                className="mt-6 grid gap-3"
                role="group"
                aria-label="Answer choices"
              >
                {currentQuestion.options.map((option, idx) => {
                  const isPicked = selectedIndex === idx;
                  const isCorrectOpt = activeResult?.correct_index === idx;
                  const isWrongPicked = Boolean(
                    activeResult && isPicked && !activeResult.correct,
                  );

                  let stateStyle =
                    "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-saffron)] hover:bg-[var(--bg-elevated)]";
                  if (activeResult) {
                    if (isCorrectOpt) {
                      stateStyle =
                        "border-[var(--accent-mint)] bg-[var(--accent-mint-soft)] text-[var(--text-primary)]";
                    } else if (isWrongPicked) {
                      stateStyle =
                        "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--text-primary)]";
                    } else {
                      stateStyle =
                        "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] opacity-75";
                    }
                  } else if (isPicked) {
                    stateStyle =
                      "border-[var(--accent-saffron)] bg-[var(--accent-saffron-soft)] text-[var(--text-primary)]";
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-opt-${idx}`}
                      type="button"
                      disabled={Boolean(activeResult) || isSubmitting}
                      onClick={() => void handleSelectOption(idx)}
                      className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] disabled:cursor-default sm:text-base ${stateStyle}`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-mono text-xs font-bold text-[var(--text-primary)]">
                          {OPTION_KEYS[idx]}
                        </span>
                        <span>{option}</span>
                      </span>

                      {activeResult && isCorrectOpt && (
                        <span className="text-sm font-bold text-[var(--accent-mint-text)]">
                          ✓ Correct
                        </span>
                      )}
                      {activeResult && isWrongPicked && (
                        <span className="text-sm font-bold text-[var(--accent-coral-text)]">
                          ✕ Your pick
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {!activeResult && !submitError && (
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  Keyboard: press <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">1</kbd>–<kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">4</kbd> or <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">A</kbd>–<kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono">D</kbd> to answer.
                </p>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-sm text-[var(--accent-coral-text)]"
                >
                  <span>{submitError}</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (selectedIndex !== null) {
                        void handleSelectOption(selectedIndex);
                      }
                    }}
                  >
                    Retry submit
                  </Button>
                </div>
              )}
            </Card>

            {/* Instant Feedback Sheet */}
            {activeResult && (
              <FeedbackSheet
                result={activeResult}
                track={currentQuestion.track}
                selectedOptionLabel={
                  selectedIndex !== null
                    ? currentQuestion.options[selectedIndex] ?? null
                    : null
                }
                wasInMistakeBankBefore={currentQuestion.in_mistake_bank}
                isBookmarked={Boolean(bookmarkedItems[activeResult.feedback.item_id])}
                isBookmarkPending={bookmarkMutation.isPending}
                onToggleBookmark={() =>
                  bookmarkMutation.mutate(activeResult.feedback.item_id)
                }
                onContinue={handleContinue}
              />
            )}
          </>
        )}
      </main>

      {/* Finish confirmation dialog */}
      {showFinishDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-dialog-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <Card className="w-full max-w-md space-y-4 p-6">
            <div className="flex items-center gap-3">
              <SparkMascot mood="idle" size={48} />
              <div>
                <h2
                  id="finish-dialog-title"
                  className="font-display text-lg font-bold text-[var(--text-primary)]"
                >
                  Finish this sprint?
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Your {answeredCount} answers and +{sessionXp} XP are already saved.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setShowFinishDialog(false)}
              >
                Keep practicing
              </Button>
              <Button variant="primary" onClick={handleFinishSession}>
                Finish & see recap
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
