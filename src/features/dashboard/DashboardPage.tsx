import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { fetchStudySummary } from "../../api/endpoints";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import { StatTile } from "../../components/StatTile";
import { STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import {
  useAuth,
  useLogoutMutation,
  useUpdatePreferencesMutation,
} from "../auth/useAuth";

export function DashboardPage() {
  const { user, streak } = useAuth();
  const navigate = useNavigate();
  const logoutMutation = useLogoutMutation();
  const updatePrefs = useUpdatePreferencesMutation();

  const summaryQuery = useQuery({
    queryKey: STUDY_SUMMARY_QUERY_KEY,
    queryFn: fetchStudySummary,
  });

  const isDark = user?.preferences.dark_mode ?? false;
  const displayName = user?.name?.trim() || user?.email || "Aspirant";

  function handleToggleDark() {
    updatePrefs.mutate({ dark_mode: !isDark });
  }

  function handleLogout() {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate("/login", { replace: true });
      },
    });
  }

  const summary = summaryQuery.data;
  const currentStreak = summary?.streak.current ?? streak?.current ?? 0;
  const longestStreak = summary?.streak.longest ?? streak?.longest ?? 0;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            LexiSprint SSC
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleToggleDark}
              disabled={updatePrefs.isPending}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? "Light mode" : "Dark mode"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              isLoading={logoutMutation.isPending}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <section>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Welcome back, {displayName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Target: {user?.preferences.target_exam.toUpperCase()} · Daily new cap:{" "}
            <span className="font-mono tabular-nums">
              {user?.preferences.daily_new_limit ?? 20}
            </span>
          </p>
        </section>

        {summaryQuery.isError && <ErrorMessage error={summaryQuery.error} />}

        {summaryQuery.isLoading ? (
          <div className="flex items-center justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading study summary" />
          </div>
        ) : (
          <>
            <section
              aria-label="Study statistics"
              className="grid grid-cols-2 gap-3.5 sm:grid-cols-3"
            >
              <StatTile
                label="Due cards"
                value={summary?.due_count ?? 0}
                accent={(summary?.due_count ?? 0) > 0 ? "warning" : "success"}
                subtext="Ready for FSRS review"
              />
              <StatTile
                label="New remaining today"
                value={summary?.new_remaining_today ?? 0}
                accent="primary"
                subtext="Within daily cap"
              />
              <StatTile
                label="Reviewed today"
                value={summary?.reviewed_today ?? 0}
                subtext="Reviews logged today"
              />
              <StatTile
                label="Total learned"
                value={summary?.total_learned ?? 0}
                accent="success"
                subtext="Words & idioms started"
              />
              <StatTile
                label="Current streak"
                value={`${currentStreak}d`}
                accent={currentStreak > 0 ? "success" : "default"}
                subtext="Consecutive IST days"
              />
              <StatTile
                label="Longest streak"
                value={`${longestStreak}d`}
                subtext="Personal best"
              />
            </section>

            <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Today&apos;s Active Recall Session
                </h2>
                {(summary?.due_count ?? 0) + (summary?.new_remaining_today ?? 0) > 0 ? (
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {(summary?.due_count ?? 0)} due and {(summary?.new_remaining_today ?? 0)} new
                    cards queued for spaced repetition.
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Nothing left to study today — all due reviews and today&apos;s new-card cap
                    are complete.
                  </p>
                )}
              </div>
              <Button
                size="lg"
                disabled={(summary?.due_count ?? 0) + (summary?.new_remaining_today ?? 0) === 0}
                onClick={() => navigate("/study")}
              >
                Start Daily Session ({summary?.due_count ?? 0} due ·{" "}
                {summary?.new_remaining_today ?? 0} new)
              </Button>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
