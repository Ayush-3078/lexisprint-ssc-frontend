import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { fetchQuizHistory } from "../../api/endpoints";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";

export function QuizHistoryPage() {
  const [page, setPage] = useState(1);

  const historyQuery = useQuery({
    queryKey: ["quiz", "history", page],
    queryFn: () => fetchQuizHistory(page),
  });

  const data = historyQuery.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.count / data.page_size)) : 1;

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Quiz History
          </h1>
          <Link to="/quiz">
            <Button size="sm">New Quiz</Button>
          </Link>
        </div>

        {historyQuery.isLoading ? (
          <div className="flex justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading quiz history" />
          </div>
        ) : historyQuery.isError ? (
          <ErrorMessage error={historyQuery.error} />
        ) : !data || data.results.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No quiz attempts yet. Start your first timed SSC quiz!
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {data.results.map((s) => (
              <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {s.preset_name} · <span className="capitalize">{s.mode}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {new Date(s.started_at).toLocaleString()} · Status: {s.status}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {s.score} / {s.max_score}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{s.accuracy}%</p>
                  </div>
                  <Link to={s.status === "submitted" || s.status === "expired" ? `/quiz/${s.id}/result` : `/quiz/${s.id}`}>
                    <Button variant="secondary" size="sm">
                      View
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
