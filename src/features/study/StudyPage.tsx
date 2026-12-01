import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError } from "../../api/client";
import {
  fetchStudyQueue,
  submitStudyReview,
  toggleStudyBookmark,
} from "../../api/endpoints";
import type { ReviewRating } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import { STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import { FlashcardView } from "./FlashcardView";
import { SessionSummaryView } from "./SessionSummaryView";
import {
  INITIAL_SESSION_STATE,
  studySessionReducer,
} from "./sessionReducer";
import { createPauseableTimer } from "./timer";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function StudyPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const rawMode = searchParams.get("mode");
  const studyMode =
    rawMode === "leech" || rawMode === "bookmarked" || rawMode === "weak"
      ? rawMode
      : undefined;

  const [state, dispatch] = useReducer(studySessionReducer, INITIAL_SESSION_STATE);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);
  const [bookmarkPending, setBookmarkPending] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const timerRef = useRef(createPauseableTimer());
  const retryTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  // Fetch queue once per session (not stored in TanStack Query cache so window focus never refetches)
  useEffect(() => {
    let cancelled = false;
    async function loadQueue() {
      try {
        const data = await fetchStudyQueue(50, studyMode);
        if (!cancelled) {
          dispatch({ type: "INIT_SUCCESS", payload: data });
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error ? err.message : "Failed to load study queue.";
          dispatch({ type: "INIT_ERROR", message });
        }
      }
    }
    loadQueue();
    return () => {
      cancelled = true;
    };
  }, [sessionSeed, studyMode]);

  const currentCard = state.queue[0] ?? null;

  // Start reaction timer whenever a new FRONT card is shown
  useEffect(() => {
    if (state.phase === "front" && currentCard) {
      timerRef.current.start();
    }
  }, [state.phase, currentCard?.id, state.attempts.length, currentCard]);

  // Pause/resume timer on tab visibilitychange
  useEffect(() => {
    function handleVisibilityChange() {
      if (state.phase !== "front") {
        return;
      }
      if (document.hidden) {
        timerRef.current.pause();
      } else {
        timerRef.current.resume();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [state.phase]);

  // Warn before closing tab if reviews are still pending
  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (state.pendingSubmissions.length > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [state.pendingSubmissions.length]);

  // Invalidate dashboard summary whenever session finishes or reviews flush
  useEffect(() => {
    if (state.phase === "summary" && state.pendingSubmissions.length === 0) {
      queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
    }
  }, [state.phase, state.pendingSubmissions.length, queryClient]);

  // In-order pending submission processor with exponential backoff retry
  const submitHead = useCallback(async () => {
    const head = state.pendingSubmissions[0];
    if (!head || state.inFlightSeq !== null) {
      return;
    }

    dispatch({ type: "SUBMIT_START", clientSeq: head.clientSeq });
    try {
      const response = await submitStudyReview({
        item_id: head.itemId,
        rating: head.rating,
        reaction_ms: head.reactionMs,
      });
      if (!isMountedRef.current) return;
      dispatch({
        type: "SUBMIT_SUCCESS",
        clientSeq: head.clientSeq,
        headword: head.headword,
        response,
      });
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg =
        err instanceof ApiError
          ? err.message
          : "Network error while saving review.";
      dispatch({
        type: "SUBMIT_FAILURE",
        clientSeq: head.clientSeq,
        message: msg,
      });
    }
  }, [state.pendingSubmissions, state.inFlightSeq]);

  useEffect(() => {
    const head = state.pendingSubmissions[0];
    if (!head || state.inFlightSeq !== null) {
      return;
    }

    if (head.attempts === 0) {
      submitHead();
      return;
    }

    const backoffMs = Math.min(30_000, 2000 * Math.pow(2, head.attempts - 1));
    retryTimerRef.current = window.setTimeout(() => {
      submitHead();
    }, backoffMs);

    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [state.pendingSubmissions, state.inFlightSeq, submitHead]);

  const handleReveal = useCallback(() => {
    if (state.phase !== "front") return;
    const elapsed = timerRef.current.stop();
    dispatch({ type: "REVEAL_CARD", reactionMs: elapsed });
  }, [state.phase]);

  const handleRate = useCallback(
    (rating: ReviewRating) => {
      if (state.phase !== "back" || state.currentCardRated) return;
      dispatch({ type: "RATE_CARD", rating });
    },
    [state.phase, state.currentCardRated],
  );

  const handleToggleBookmark = useCallback(async () => {
    if (!currentCard || bookmarkPending) return;
    const prevValue = currentCard.is_bookmarked;
    const nextValue = !prevValue;
    setBookmarkError(null);
    setBookmarkPending(true);
    dispatch({ type: "SET_BOOKMARK", itemId: currentCard.id, isBookmarked: nextValue });

    try {
      const res = await toggleStudyBookmark(currentCard.id);
      if (isMountedRef.current) {
        dispatch({
          type: "SET_BOOKMARK",
          itemId: currentCard.id,
          isBookmarked: res.is_bookmarked,
        });
      }
    } catch (err) {
      if (isMountedRef.current) {
        dispatch({
          type: "SET_BOOKMARK",
          itemId: currentCard.id,
          isBookmarked: prevValue,
        });
        setBookmarkError(
          err instanceof Error ? err.message : "Could not update bookmark.",
        );
      }
    } finally {
      if (isMountedRef.current) {
        setBookmarkPending(false);
      }
    }
  }, [currentCard, bookmarkPending]);

  // Single cleaned-up keydown listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.repeat) return;

      if (confirmEndOpen || helpOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          setConfirmEndOpen(false);
          setHelpOpen(false);
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }

      if (e.key === "Escape") {
        if (state.phase === "front" || state.phase === "back") {
          e.preventDefault();
          setConfirmEndOpen(true);
        }
        return;
      }

      if (e.key === "b" || e.key === "B") {
        if (state.phase === "front" || state.phase === "back") {
          e.preventDefault();
          handleToggleBookmark();
        }
        return;
      }

      if (state.phase === "front" && (e.key === " " || e.key === "Enter")) {
        // Avoid double-triggering if focus is already on the Reveal button and Enter/Space activates it
        if (document.activeElement?.tagName === "BUTTON") {
          return;
        }
        e.preventDefault();
        handleReveal();
        return;
      }

      if (state.phase === "back") {
        if (e.key === "1") {
          e.preventDefault();
          handleRate(1);
        } else if (e.key === "2") {
          e.preventDefault();
          handleRate(2);
        } else if (e.key === "3") {
          e.preventDefault();
          handleRate(3);
        } else if (e.key === "4") {
          e.preventDefault();
          handleRate(4);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmEndOpen,
    helpOpen,
    state.phase,
    handleReveal,
    handleRate,
    handleToggleBookmark,
  ]);

  const completedCount = state.attempts.length;
  const totalInSession = completedCount + state.queue.length;
  const progressPercent =
    totalInSession > 0 ? Math.round((completedCount / totalInSession) * 100) : 0;
  const remainingDue = state.queue.filter((c) => !c.is_new).length;
  const remainingNew = state.queue.filter((c) => c.is_new).length;
  const hasMoreCardsAvailable =
    state.queue.length > 0 ||
    state.dueTotalAtStart + state.newTotalAtStart > Object.keys(state.firstAttemptRatings).length;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            {(state.phase === "front" || state.phase === "back") ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmEndOpen(true)}
              >
                End session
              </Button>
            ) : (
              <Link to="/dashboard">
                <Button variant="ghost" size="sm">
                  ← Dashboard
                </Button>
              </Link>
            )}
            {studyMode && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {studyMode === "leech"
                  ? "Leech Rehab"
                  : studyMode === "weak"
                    ? "Weak Items"
                    : "Bookmarks"}
              </span>
            )}
          </div>

          {(state.phase === "front" || state.phase === "back") && (
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-mono font-semibold tabular-nums">
                {completedCount + 1} / {totalInSession}
              </span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                ({remainingDue} due · {remainingNew} new)
              </span>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label="Keyboard shortcuts (?)"
                className="rounded-md border border-slate-200 px-2 py-1 font-mono text-xs hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                ?
              </button>
            </div>
          )}
        </div>

        {(state.phase === "front" || state.phase === "back") && (
          <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-indigo-600 transition-all duration-200 dark:bg-indigo-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:py-8">
        {/* Non-blocking unsaved review retry banner during active study */}
        {(state.phase === "front" || state.phase === "back") &&
          state.submitError &&
          state.pendingSubmissions.length > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <span>
                {state.pendingSubmissions.length} review not saved.{" "}
                <span className="opacity-80">({state.submitError})</span>
              </span>
              <Button size="sm" variant="secondary" onClick={submitHead}>
                Retry
              </Button>
            </div>
          )}

        {bookmarkError && <ErrorMessage error={bookmarkError} />}

        {state.phase === "loading" && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading study queue" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Preparing your spaced-repetition queue...
            </p>
          </div>
        )}

        {state.phase === "error" && (
          <Card className="space-y-4">
            <ErrorMessage error={state.loadError} />
            <div className="flex gap-3">
              <Button onClick={() => setSessionSeed((s) => s + 1)}>Try again</Button>
              <Link to="/dashboard">
                <Button variant="secondary">Back to dashboard</Button>
              </Link>
            </div>
          </Card>
        )}

        {state.phase === "empty" && (
          <Card className="space-y-4 py-10 text-center">
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              You&apos;re done for today
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No due reviews or new cards remaining. Current streak:{" "}
              <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {state.latestStreak.current}d
              </strong>{" "}
              (longest {state.latestStreak.longest}d).
            </p>
            <div>
              <Link to="/dashboard">
                <Button>Back to dashboard</Button>
              </Link>
            </div>
          </Card>
        )}

        {(state.phase === "front" || state.phase === "back") && currentCard && (
          <FlashcardView
            card={currentCard}
            phase={state.phase}
            timer={timerRef.current}
            revealedReactionMs={state.revealedReactionMs}
            bookmarkPending={bookmarkPending}
            ratingDisabled={state.currentCardRated}
            lastFeedback={state.lastFeedback}
            onReveal={handleReveal}
            onRate={handleRate}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {state.phase === "summary" && (
          <SessionSummaryView
            state={state}
            hasMoreCardsAvailable={hasMoreCardsAvailable}
            onRetryPending={submitHead}
            onDiscardPending={() => dispatch({ type: "DISCARD_PENDING" })}
            onStudyMore={() => setSessionSeed((s) => s + 1)}
          />
        )}
      </main>

      {/* End session confirm dialog */}
      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-session-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4"
        >
          <Card className="w-full max-w-sm space-y-4">
            <h2
              id="end-session-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              End session?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You still have {state.queue.length} card(s) left in this session.
              {state.pendingSubmissions.length > 0 &&
                ` (${state.pendingSubmissions.length} review(s) currently syncing.)`}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmEndOpen(false)}>
                Keep studying
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmEndOpen(false);
                  dispatch({ type: "END_SESSION" });
                }}
              >
                End session
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Keyboard shortcuts help overlay */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4"
        >
          <Card className="w-full max-w-sm space-y-4">
            <h2
              id="shortcuts-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Keyboard Shortcuts
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Reveal answer</dt>
                <dd className="font-mono font-semibold">Space / Enter</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Rate card (after reveal)</dt>
                <dd className="font-mono font-semibold">1 · 2 · 3 · 4</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Toggle bookmark</dt>
                <dd className="font-mono font-semibold">B</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600 dark:text-slate-400">End session</dt>
                <dd className="font-mono font-semibold">Esc</dd>
              </div>
            </dl>
            <div className="flex justify-end">
              <Button onClick={() => setHelpOpen(false)}>Close</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
