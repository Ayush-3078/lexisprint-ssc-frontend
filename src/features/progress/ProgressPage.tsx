import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchAnalyticsOverview, fetchLeeches, fetchPracticeHome } from "../../api/endpoints";
import { AppHeader } from "../../components/AppHeader";
import { Card } from "../../components/Card";
import { Skeleton } from "../../components/Skeleton";
import { useAuth } from "../auth/useAuth";
import { TRACK_META, displayLevel, resolveDisplayName } from "../practice/trackMeta";

export function ProgressPage() {
  const { user } = useAuth();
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
  const displayName = resolveDisplayName(user?.id, home?.display_name ?? user?.display_name);
  const freezes = home?.streak.freezes ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
              Profile &amp; Stats
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Your Progress &amp; Recovery
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {displayName} — Level/XP history, track mastery, retention trends, and account settings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/profile"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-violet)]"
            >
              ← My Profile
            </Link>
            <Link
              to="/settings"
              className="btn-chunky inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[var(--accent-saffron)] px-4 py-2 text-sm font-bold text-[var(--text-on-saffron)] hover:bg-[var(--accent-saffron-hover)]"
            >
              Settings &amp; Backup →
            </Link>
          </div>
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

        {/* Top Stats Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
                Level &amp; Practice XP
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {home ? `Level ${displayLevel(home.level.level)}` : "—"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {home
                  ? `${home.xp_total} total XP · ${home.today_xp}/${home.daily_goal_xp} XP today`
                  : "Loading practice XP"}
              </p>
              {home && (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-violet)]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (home.level.xp_into_level /
                            Math.max(home.level.xp_for_next_level, 1)) *
                            100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>
            <Link
              to="/practice/mistakes"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent-saffron)]"
            >
              Open Mistake Bank ({home?.mistakes_total ?? 0})
            </Link>
          </Card>

          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                Retention Trends
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {analytics?.true_retention.overall !== null &&
                analytics?.true_retention.overall !== undefined
                  ? `${analytics.true_retention.overall}%`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {analytics
                  ? `${analytics.totals.total_reviews} FSRS reviews · ${analytics.maturity.mature} mature · ${freezes} freeze${freezes === 1 ? "" : "s"}`
                  : "Loading retention telemetry"}
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent-mint)]"
            >
              Open Full Analytics →
            </Link>
          </Card>

          <Card className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-coral-text)]">
                Tricky Words (Leeches)
              </p>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
                {leechesCount}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Words needing extra attention across spaced reviews
              </p>
            </div>
            <Link
              to="/leeches"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold hover:border-[var(--accent-coral)]"
            >
              Manage Leeches →
            </Link>
          </Card>
        </div>

        {/* Mastery Breakdown by Track */}
        {home && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Mastery Breakdown
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Progress across Synonyms, Antonyms, One-Word Substitutions, and Idioms
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                Streak: {home.streak.current}d (Best {home.streak.longest}d)
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {home.tracks.map((track) => {
                const meta = TRACK_META[track.track];
                const pct = Math.min(
                  100,
                  Math.round(
                    (track.mastered_items / Math.max(track.total_items, 1)) * 100,
                  ),
                );
                return (
                  <div
                    key={track.track}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                        <span aria-hidden="true">{meta.icon}</span>
                        <span>{track.label}</span>
                      </span>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {track.mastered_items}/{track.total_items} mastered
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: meta.accentColor,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{track.seen_items} seen</span>
                      <span>
                        {track.accuracy !== null ? `${track.accuracy}% accuracy` : "Not started"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Settings Quick Summary */}
        {user && (
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Habit &amp; Account Settings
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Daily goal:{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {user.preferences.daily_goal_xp} XP
                </span>{" "}
                · New words/day:{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {user.preferences.daily_new_limit}
                </span>{" "}
                · Target retention:{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {Math.round(user.preferences.desired_retention * 100)}%
                </span>
              </p>
            </div>
            <Link
              to="/settings"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
            >
              Edit Settings &amp; Export
            </Link>
          </Card>
        )}
      </main>
    </div>
  );
}
