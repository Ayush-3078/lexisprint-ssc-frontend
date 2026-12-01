import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchLeeches } from "../../api/endpoints";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";

export function LeechesPage() {
  const leechesQuery = useQuery({
    queryKey: ["study", "leeches"],
    queryFn: fetchLeeches,
  });

  const results = leechesQuery.data?.results ?? [];

  return (
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Leech Rehab
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Words that lapsed 3+ times after graduation. Drill them directly without daily caps.
            </p>
          </div>
          {results.length > 0 && (
            <Link to="/study?mode=leech">
              <Button size="lg">Start rehab session ({results.length})</Button>
            </Link>
          )}
        </div>

        {leechesQuery.isLoading ? (
          <div className="flex justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading leeches" />
          </div>
        ) : leechesQuery.isError ? (
          <ErrorMessage error={leechesQuery.error} />
        ) : results.length === 0 ? (
          <Card className="space-y-3 py-10 text-center">
            <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              No leeches right now!
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Any graduated Review word you miss 3 or more times will show up here for focused
              rehab.
            </p>
            <div>
              <Link to="/dashboard">
                <Button variant="secondary">Back to Dashboard</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="space-y-3">
            {results.map((item) => (
              <Card key={item.item_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/library/${item.item_id}`}
                      className="text-base font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {item.headword}
                    </Link>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.item_type}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{item.meaning}</p>
                </div>

                <div className="text-right font-mono tabular-nums">
                  <span className="rounded-md bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {item.lapses} lapses
                  </span>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.state_label} · {item.reps} reps
                  </p>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
