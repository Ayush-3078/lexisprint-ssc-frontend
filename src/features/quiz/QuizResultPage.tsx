import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { fetchQuizSession } from "../../api/endpoints";
import type { QuizSessionResult } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import { StatTile } from "../../components/StatTile";

type ReviewFilter = "all" | "wrong" | "skipped";
const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function QuizResultPage() {
  const { id } = useParams<{ id: string }>();
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const query = useQuery({
    queryKey: ["quiz", "result", id],
    queryFn: () => fetchQuizSession(id!),
    enabled: Boolean(id),
  });

  if (query.isLoading) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <div className="flex justify-center py-16 text-indigo-600 dark:text-indigo-400">
          <Spinner size="lg" label="Loading quiz results" />
        </div>
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="mx-auto max-w-3xl px-4 py-8">
          <ErrorMessage error={query.error ?? "Quiz result not found."} />
        </main>
      </div>
    );
  }

  if (query.data.status === "in_progress") {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="mx-auto max-w-md px-4 py-12 text-center">
          <Card className="space-y-4">
            <p className="text-sm text-slate-700 dark:text-slate-300">
              This quiz is still in progress.
            </p>
            <Link to={`/quiz/${id}`}>
              <Button>Resume Quiz</Button>
            </Link>
          </Card>
        </main>
      </div>
    );
  }

  const result: QuizSessionResult = query.data;
  const avgSec =
    result.question_count > 0
      ? (result.total_time_ms / result.question_count / 1000).toFixed(1)
      : "0.0";

  const filteredQuestions = result.questions.filter((q) => {
    if (filter === "wrong") return q.is_correct === false;
    if (filter === "skipped") return q.selected_index === null;
    return true;
  });

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {result.preset_name} — Results
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Mode: {result.mode} · Status: {result.status}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/quiz">
              <Button variant="secondary" size="sm">
                New Quiz
              </Button>
            </Link>
            <Link to="/quiz?mode=weak">
              <Button size="sm">Retake weak words only</Button>
            </Link>
          </div>
        </div>

        <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <StatTile
            label="Score"
            value={`${result.score} / ${result.max_score}`}
            accent={result.score >= result.max_score * 0.6 ? "success" : "warning"}
          />
          <StatTile label="Accuracy" value={`${result.accuracy}%`} accent="primary" />
          <StatTile label="Avg time / Q" value={`${avgSec}s`} />
          <StatTile
            label="Re-queued to study"
            value={result.requeued_count}
            subtext="Existing cards due now"
          />
        </section>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Marks Breakdown
          </h2>
          <p className="font-mono text-sm tabular-nums text-slate-800 dark:text-slate-200">
            ({result.correct_count} × +{result.positive_mark}) − ({result.wrong_count} ×{" "}
            {result.negative_mark}) + ({result.skipped_count} × 0) ={" "}
            <strong>
              {result.score} / {result.max_score}
            </strong>
          </p>
          {result.requeued_count > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200">
              <span>
                {result.requeued_count} wrong/skipped item(s) with existing study progress were
                moved to your immediate review queue.
              </span>
              <Link to="/study">
                <Button size="sm" variant="secondary">
                  Add wrong words to study →
                </Button>
              </Link>
            </div>
          )}
        </Card>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Question Review
            </h2>
            <div className="flex gap-1.5">
              {(["all", "wrong", "skipped"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                    filter === tab
                      ? "bg-indigo-600 text-white dark:bg-indigo-500"
                      : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <Card>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No questions match the &ldquo;{filter}&rdquo; filter.
              </p>
            </Card>
          ) : (
            filteredQuestions.map((q) => (
              <Card key={q.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Q{q.position} ·{" "}
                    <Link
                      to={`/library/${q.item_id}`}
                      className="text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {q.headword}
                    </Link>
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                      q.is_correct === true
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : q.is_correct === false
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {q.is_correct === true
                      ? "Correct"
                      : q.is_correct === false
                        ? "Wrong"
                        : "Skipped"}
                  </span>
                </div>

                <p className="font-medium text-slate-900 dark:text-slate-100">{q.prompt}</p>

                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    const isCorrectOpt = idx === q.correct_index;
                    const isUserOpt = idx === q.selected_index;
                    let cls =
                      "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300";
                    if (isCorrectOpt) {
                      cls =
                        "border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200";
                    } else if (isUserOpt && !isCorrectOpt) {
                      cls =
                        "border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200";
                    }
                    return (
                      <div key={idx} className={`rounded-lg border px-3 py-2 text-xs ${cls}`}>
                        <strong className="mr-1.5 font-mono">{OPTION_LETTERS[idx]}.</strong>
                        <span>{opt}</span>
                        {isCorrectOpt && <span className="ml-2 font-semibold">(Correct)</span>}
                        {isUserOpt && !isCorrectOpt && (
                          <span className="ml-2 font-semibold">(Your answer)</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                  <p className="font-medium">{q.explanation}</p>
                  {q.selected_index !== null &&
                    q.selected_index !== q.correct_index &&
                    q.distractor_notes[String(q.selected_index)] && (
                      <p className="mt-1 text-amber-700 dark:text-amber-300">
                        {q.distractor_notes[String(q.selected_index)]}
                      </p>
                    )}
                </div>
              </Card>
            ))
          )}
        </section>
      </main>
    </div>
  );
}
