import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchAnalyticsOverview, fetchLeeches, fetchPracticeHome } from "../../api/endpoints";
import { AppHeader } from "../../components/AppHeader";
import { Card } from "../../components/Card";
import { Skeleton } from "../../components/Skeleton";
import { displayLevel } from "../practice/trackMeta";

export function ProgressPage() {
  const homeQuery = useQuery({
    queryKey: ["practice", "home"],
    queryFn: fetchPracticeHome,
  });
  const analyticsQuery = useQuery({
    queryKey: ["analytics", "overview", 30],
    queryFn: () => fetchAnalyticsOverview(30),
  });
  const leechesQuery = useQuery({
    queryKey: ["study", "leeches"],
    queryFn: fetchLeeches,
  });

  const home = homeQuery.data;
  const analytics = analyticsQuery.data;
  const leechesCount = leechesQuery.data?.count ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
            Learning Hub
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Your Progress &amp; Recovery
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Jump into detailed retention charts, FSRS leech rehab, or Practice Mistake Bank.
          </p>
        </div>

        {(homeQuery.isLoading || analyticsQuery.isLoading) && (
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="mt-3 h-8 w-20" />
                <Skeleton className="mt-4 h-10 w-full rounded-xl" />
              </Card>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
                Practice XP &amp; Level
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {home ? `Level ${displayLevel(home.level.level)}` : "—"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {home ? `${home.xp_total} total XP · ${home.today_xp} XP today` : "Loading practice XP"}
              </p>
            </div>
            <Link
              to="/practice/mistakes"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent-saffron)]"
            >
              Open Mistake Bank ({home?.mistakes_total ?? 0})
            </Link>
          </Card>

          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                FSRS Analytics
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {analytics?.true_retention.overall !== null &&
                analytics?.true_retention.overall !== undefined
                  ? `${analytics.true_retention.overall}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {analytics
                  ? `${analytics.totals.total_reviews} total FSRS reviews · ${analytics.maturity.mature} mature`
                  : "Loading FSRS telemetry"}
              </p>
            </div>
            <Link
              to="/analytics"
              className="btn-chunky inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-saffron)] px-4 py-2 text-sm font-bold text-[var(--text-on-saffron)]"
            >
              Open Full Analytics
            </Link>
          </Card>

          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-coral-text)]">
                FSRS Leech Rehab
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {leechesCount}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Words with repeated lapses in spaced repetition
              </p>
            </div>
            <Link
              to="/leeches"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent-coral)]"
            >
              Manage Leeches
            </Link>
          </Card>
        </div>
      </main>
    </div>
  );
}
