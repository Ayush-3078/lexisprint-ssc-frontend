import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../../api/client";
import {
  fetchQuizSession,
  saveQuizAnswer,
  submitQuiz,
} from "../../api/endpoints";
import type { QuizSessionInProgress } from "../../api/types";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import {
  computeRemainingMs,
  computeServerOffsetMs,
  formatCountdown,
} from "./quizTimer";

interface PendingAnswer {
  seq: number;
  questionId: number;
  selectedIndex: number | null;
  timeSpentMs: number;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function QuizTakePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [session, setSession] = useState<QuizSessionInProgress | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<number, boolean>>({});
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  const [pendingQueue, setPendingQueue] = useState<PendingAnswer[]>([]);
  const [inFlightSeq, setInFlightSeq] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const nextSeqRef = useRef(1);
  const questionStartMsRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef(false);

  // Load quiz session on mount; redirect to result if already finalized
  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function load() {
      try {
        const data = await fetchQuizSession(id!);
        if (cancelled) return;
        if (data.status !== "in_progress") {
          navigate(`/quiz/${id}/result`, { replace: true });
          return;
        }
        setSession(data);
        const offset = computeServerOffsetMs(data.server_time);
        setServerOffsetMs(offset);
        setRemainingMs(computeRemainingMs(data.deadline_at, offset));

        const initialAnswers: Record<number, number | null> = {};
        for (const q of data.questions) {
          initialAnswers[q.id] = q.selected_index;
        }
        setAnswers(initialAnswers);
        questionStartMsRef.current = Date.now();
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load quiz.");
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const handleFinalSubmit = useCallback(async () => {
    if (!id || submitting) return;
    setSubmitting(true);
    try {
      await submitQuiz(id);
      navigate(`/quiz/${id}/result`, { replace: true });
    } catch (err) {
      setSubmitting(false);
      setSaveError(err instanceof Error ? err.message : "Failed to submit quiz.");
    }
  }, [id, submitting, navigate]);

  // Server-synced countdown tick (never pauses, survives refresh)
  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const rem = computeRemainingMs(session.deadline_at, serverOffsetMs);
      setRemainingMs(rem);
      if (rem <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleFinalSubmit();
      }
    };
    tick();
    const timerId = window.setInterval(tick, 500);
    return () => window.clearInterval(timerId);
  }, [session, serverOffsetMs, handleFinalSubmit]);

  // Process pending answer queue strictly in order
  const processNextAnswer = useCallback(async () => {
    if (!id || inFlightSeq !== null || pendingQueue.length === 0) return;
    const head = pendingQueue[0];
    setInFlightSeq(head.seq);
    try {
      await saveQuizAnswer(id, {
        question_id: head.questionId,
        selected_index: head.selectedIndex,
        time_spent_ms: head.timeSpentMs,
      });
      setSaveError(null);
      setPendingQueue((prev) => prev.filter((item) => item.seq !== head.seq));
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to save answer. Retry below.";
      setSaveError(msg);
    } finally {
      setInFlightSeq((cur) => (cur === head.seq ? null : cur));
    }
  }, [id, inFlightSeq, pendingQueue]);

  useEffect(() => {
    if (pendingQueue.length > 0 && inFlightSeq === null && !saveError) {
      processNextAnswer();
    }
  }, [pendingQueue, inFlightSeq, saveError, processNextAnswer]);

  const activeQuestion = session?.questions[currentIdx] ?? null;

  const chooseOption = useCallback(
    (optionIndex: number | null) => {
      if (!activeQuestion || submitting) return;
      const elapsed = Math.max(0, Date.now() - questionStartMsRef.current);
      setAnswers((prev) => ({ ...prev, [activeQuestion.id]: optionIndex }));
      setSaveError(null);
      const seq = nextSeqRef.current++;
      setPendingQueue((prev) => [
        ...prev,
        {
          seq,
          questionId: activeQuestion.id,
          selectedIndex: optionIndex,
          timeSpentMs: elapsed,
        },
      ]);
    },
    [activeQuestion, submitting],
  );

  const goToQuestion = useCallback(
    (nextIndex: number) => {
      if (!session) return;
      if (nextIndex < 0 || nextIndex >= session.questions.length) return;
      setCurrentIdx(nextIndex);
      questionStartMsRef.current = Date.now();
    },
    [session],
  );

  // Keyboard shortcuts: A-D / 1-4 select, Enter / ArrowRight next, ArrowLeft prev
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!session || !activeQuestion || confirmSubmitOpen || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      const key = e.key.toLowerCase();
      if (key === "a" || key === "1") {
        e.preventDefault();
        chooseOption(0);
      } else if (key === "b" || key === "2") {
        e.preventDefault();
        chooseOption(1);
      } else if (key === "c" || key === "3") {
        e.preventDefault();
        chooseOption(2);
      } else if (key === "d" || key === "4") {
        e.preventDefault();
        chooseOption(3);
      } else if (e.key === "ArrowRight" || (e.key === "Enter" && target?.tagName !== "BUTTON")) {
        e.preventDefault();
        goToQuestion(currentIdx + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToQuestion(currentIdx - 1);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [session, activeQuestion, confirmSubmitOpen, currentIdx, chooseOption, goToQuestion]);

  if (loadError) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <ErrorMessage error={loadError} />
      </main>
    );
  }

  if (!session || !activeQuestion) {
    return (
      <div className="flex min-h-screen items-center justify-center text-indigo-600 dark:text-indigo-400">
        <Spinner size="lg" label="Loading quiz" />
      </div>
    );
  }

  const answeredCount = session.questions.filter(
    (q) => answers[q.id] !== null && answers[q.id] !== undefined,
  ).length;
  const unansweredCount = session.questions.length - answeredCount;
  const isUrgent = remainingMs !== null && remainingMs <= 60_000;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {session.preset_name} (+{session.positive_mark} / -{session.negative_mark})
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Question {currentIdx + 1} of {session.questions.length} · Answered {answeredCount}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              role="timer"
              aria-live="off"
              className={`rounded-lg border px-3 py-1.5 font-mono text-base font-bold tabular-nums ${
                isUrgent
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300"
                  : "border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              {remainingMs !== null ? formatCountdown(remainingMs) : "--:--"}
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setConfirmSubmitOpen(true)}
              disabled={submitting}
            >
              Submit Quiz
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6 lg:grid-cols-[1fr_240px]">
        <div className="space-y-4">
          {saveError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <span>{saveError}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSaveError(null);
                  processNextAnswer();
                }}
              >
                Retry
              </Button>
            </div>
          )}

          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                Q{activeQuestion.position}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFlaggedIds((prev) => ({
                    ...prev,
                    [activeQuestion.id]: !prev[activeQuestion.id],
                  }))
                }
                aria-pressed={Boolean(flaggedIds[activeQuestion.id])}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  flaggedIds[activeQuestion.id]
                    ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
                    : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                {flaggedIds[activeQuestion.id] ? "Flagged for review" : "Mark for review"}
              </button>
            </div>

            <h1 className="text-lg font-semibold text-slate-900 sm:text-xl dark:text-slate-100">
              {activeQuestion.prompt}
            </h1>

            <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = answers[activeQuestion.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => chooseOption(idx)}
                    className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50 text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-100"
                        : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                        isSelected
                          ? "bg-indigo-600 text-white dark:bg-indigo-600"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentIdx === 0}
                  onClick={() => goToQuestion(currentIdx - 1)}
                >
                  ← Prev
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => chooseOption(null)}
                  disabled={answers[activeQuestion.id] == null}
                >
                  Skip / Clear answer (0 marks)
                </Button>
              </div>

              {currentIdx < session.questions.length - 1 ? (
                <Button size="sm" onClick={() => goToQuestion(currentIdx + 1)}>
                  Next →
                </Button>
              ) : (
                <Button size="sm" onClick={() => setConfirmSubmitOpen(true)}>
                  Finish &amp; Submit
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Question Navigator Grid */}
        <aside aria-label="Question navigator">
          <Card className="space-y-3 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Question Palette
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {session.questions.map((q, idx) => {
                const answered = answers[q.id] !== null && answers[q.id] !== undefined;
                const flagged = Boolean(flaggedIds[q.id]);
                const isCurrent = idx === currentIdx;
                let cls =
                  "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
                if (flagged) {
                  cls =
                    "border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-200";
                } else if (answered) {
                  cls =
                    "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200";
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goToQuestion(idx)}
                    aria-label={`Question ${q.position}${answered ? ", answered" : ", unanswered"}${flagged ? ", flagged" : ""}`}
                    className={`h-9 rounded-md border font-mono text-xs font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${cls} ${
                      isCurrent ? "ring-2 ring-indigo-600 dark:ring-indigo-400" : ""
                    }`}
                  >
                    {q.position}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Keys: A–D / 1–4 select · Enter/→ next
            </p>
          </Card>
        </aside>
      </main>

      {confirmSubmitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-quiz-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4"
        >
          <Card className="w-full max-w-sm space-y-4">
            <h2
              id="submit-quiz-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Submit quiz?
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Answered: <strong className="font-mono">{answeredCount}</strong> · Unanswered:{" "}
              <strong className="font-mono">{unansweredCount}</strong> (0 marks for skipped).
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmSubmitOpen(false)}>
                Keep working
              </Button>
              <Button
                isLoading={submitting}
                disabled={pendingQueue.length > 0}
                onClick={handleFinalSubmit}
              >
                {pendingQueue.length > 0 ? "Saving answers..." : "Confirm Submit"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
