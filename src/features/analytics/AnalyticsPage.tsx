import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { fetchAnalyticsOverview } from "../../api/endpoints";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { SkeletonBlock, SkeletonGrid } from "../../components/Skeleton";
import { StatTile } from "../../components/StatTile";
import { ActivityHeatmap, SvgBarChart, SvgLineChart } from "./charts";

const PERIOD_OPTIONS: Array<{ value: 30 | 90 | 365; label: string }> = [
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: 365, label: "365 days" },
];

export function AnalyticsPage() {
  const [days, setDays] = useState<30 | 90 | 365>(30);

  const query = useQuery({
    queryKey: ["analytics", "overview", days],
    queryFn: () => fetchAnalyticsOverview(days),
  });

  const data = query.data;
  const isNewEmpty =
    data && data.totals.total_reviews === 0 && data.quiz_trend.length === 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
              Memory &amp; Speed Telemetry
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Learning Analytics
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Retention, recall speed, memory maturity, quiz trend, and weak words (IST).
            </p>
          </div>

          <div className="flex gap-1.5" role="group" aria-label="Analytics time window">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={days === opt.value}
                onClick={() => setDays(opt.value)}
                className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] ${
                  days === opt.value
                    ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {query.isError && <ErrorMessage error={query.error} />}

        {query.isLoading ? (
          <div className="space-y-4">
            <SkeletonGrid count={4} />
            <Card className="space-y-3">
              <SkeletonBlock className="h-5 w-48" />
              <SkeletonBlock className="h-32 w-full" />
            </Card>
          </div>
        ) : !data ? null : isNewEmpty ? (
          <Card className="space-y-4 py-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              No study history yet
            </h2>
            <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-300">
              Complete your first flashcard review or timed quiz to unlock retention charts,
              reaction speed trends, and weak-word diagnostics.
            </p>
            <div className="flex justify-center gap-3">
              <Link to="/study">
                <Button>Start Studying</Button>
              </Link>
              <Link to="/quiz">
                <Button variant="secondary">Take a Quiz</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <>
            <section
              aria-label="Analytics summary tiles"
              className="grid grid-cols-2 gap-3.5 sm:grid-cols-4"
            >
              <StatTile
                label="Total reviews"
                value={data.totals.total_reviews}
                subtext={`${data.totals.window_reviews} in last ${days}d`}
              />
              <StatTile
                label="Study days"
                value={data.totals.total_study_days}
                accent="primary"
                subtext={`Streak: ${data.totals.current_streak}d (best ${data.totals.longest_streak}d)`}
              />
              <StatTile
                label="True retention"
                value={
                  data.true_retention.overall !== null
                    ? `${Math.round(data.true_retention.overall * 1000) / 10}%`
                    : "—"
                }
                accent={
                  data.true_retention.overall !== null && data.true_retention.overall >= 0.85
                    ? "success"
                    : "warning"
                }
                subtext={`${data.true_retention.total_review_state_reviews} Review-state card(s)`}
              />
              <StatTile
                label="Median speed"
                value={
                  data.reaction_ms.overall_median !== null
                    ? `${(data.reaction_ms.overall_median / 1000).toFixed(2)}s`
                    : "—"
                }
                subtext={
                  data.reaction_ms.overall_avg !== null
                    ? `Avg ${(data.reaction_ms.overall_avg / 1000).toFixed(2)}s`
                    : "No speed logs yet"
                }
              />
            </section>

            <Card className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                12-Week Study Heatmap
              </h2>
              <ActivityHeatmap data={data.study_days_calendar} />
            </Card>

            <div className="grid gap-5 md:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Reviews per Day
                </h2>
                <SvgLineChart
                  title="Reviews per day"
                  ariaLabel="Line chart of flashcard reviews per day in Asia/Kolkata"
                  points={data.reviews_per_day.map((d) => ({
                    label: d.date,
                    value: d.count,
                  }))}
                />
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Median Reaction Speed (ms)
                </h2>
                <SvgLineChart
                  title="Median reaction time in milliseconds"
                  ariaLabel="Line chart of median recall reaction time in milliseconds per day"
                  points={data.reaction_ms.per_day.map((d) => ({
                    label: d.date,
                    value: d.median_ms,
                  }))}
                  unit=" ms"
                  strokeClass="stroke-amber-600 dark:stroke-amber-400"
                />
              </Card>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  True Retention by Category (%)
                </h2>
                <SvgBarChart
                  title="True retention percentage by item type"
                  ariaLabel="Bar chart of true retention percentage for Review-state cards by item type"
                  maxOverride={100}
                  barClass="fill-emerald-600 dark:fill-emerald-500"
                  points={data.true_retention.by_item_type.map((r) => ({
                    label: r.item_type,
                    value: Math.round(r.retention * 1000) / 10,
                    displayValue: `${Math.round(r.retention * 1000) / 10}% (${r.total})`,
                  }))}
                />
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  14-Day Due Forecast
                </h2>
                <SvgBarChart
                  title="Upcoming due cards over next 14 days"
                  ariaLabel="Bar chart showing number of cards due each day for the next 14 days"
                  points={data.due_forecast.map((f) => ({
                    label: f.date,
                    value: f.due_count,
                  }))}
                />
              </Card>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <Card className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Card Maturity Breakdown
                </h2>
                {(() => {
                  const total = Math.max(1, data.maturity.total_active);
                  const buckets = [
                    {
                      label: "Mature (>=21d)",
                      count: data.maturity.mature,
                      color: "bg-emerald-600 dark:bg-emerald-500",
                    },
                    {
                      label: "Young (<21d)",
                      count: data.maturity.young,
                      color: "bg-indigo-600 dark:bg-indigo-500",
                    },
                    {
                      label: "Learning",
                      count: data.maturity.learning,
                      color: "bg-amber-500 dark:bg-amber-400",
                    },
                    {
                      label: "New / Unseen",
                      count: data.maturity.new,
                      color: "bg-slate-300 dark:bg-slate-600",
                    },
                  ];
                  return (
                    <>
                      <div
                        className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                        role="img"
                        aria-label={`Maturity breakdown: ${data.maturity.mature} mature, ${data.maturity.young} young, ${data.maturity.learning} learning, ${data.maturity.new} new out of ${data.maturity.total_active}`}
                      >
                        {buckets.map((b) => (
                          <div
                            key={b.label}
                            className={b.color}
                            style={{ width: `${(b.count / total) * 100}%` }}
                          />
                        ))}
                      </div>
                      <dl className="grid grid-cols-2 gap-3 text-sm">
                        {buckets.map((b) => (
                          <div
                            key={b.label}
                            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
                          >
                            <dt className="text-slate-700 dark:text-slate-300">{b.label}</dt>
                            <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {b.count}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  );
                })()}
              </Card>

              <Card className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Rating Distribution &amp; Quiz Trend
                </h2>
                {data.rating_distribution.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {data.rating_distribution.map((r) => (
                      <div
                        key={r.rating}
                        className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700"
                      >
                        <p className="text-xs text-slate-600 dark:text-slate-300">{r.label}</p>
                        <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                          {r.count}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    No ratings recorded in this window.
                  </p>
                )}

                {data.quiz_trend.length > 0 ? (
                  <SvgLineChart
                    title="Quiz score percentage trend"
                    ariaLabel="Line chart of submitted quiz score percentages"
                    unit="%"
                    strokeClass="stroke-emerald-600 dark:stroke-emerald-400"
                    points={data.quiz_trend.map((q) => ({
                      label: `${q.date} (${q.preset_code})`,
                      value: q.score_percentage,
                    }))}
                  />
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Complete a timed quiz to see your score and accuracy trend.
                  </p>
                )}
              </Card>
            </div>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Weakest Items (Top {data.weakest_items.length})
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Ranked by leech status, lapses, and low quiz accuracy.
                  </p>
                </div>
                {data.weakest_items.length > 0 && (
                  <Link to="/study?mode=weak">
                    <Button size="sm">Study these</Button>
                  </Link>
                )}
              </div>

              {data.weakest_items.length === 0 ? (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No weak items or lapses flagged yet. Keep studying cleanly!
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {data.weakest_items.map((w) => (
                    <li
                      key={w.item_id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <Link
                          to={`/library/${w.item_id}`}
                          className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                        >
                          {w.headword}
                        </Link>
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {w.item_type}
                        </span>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {w.meaning}
                        </p>
                      </div>
                      <span className="rounded bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 dark:bg-rose-950/70 dark:text-rose-200">
                        {w.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
