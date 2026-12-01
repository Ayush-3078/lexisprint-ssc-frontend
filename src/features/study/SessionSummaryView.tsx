import { Link } from "react-router";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { StatTile } from "../../components/StatTile";
import { computeSessionStats, type StudySessionState } from "./sessionReducer";

interface SessionSummaryViewProps {
  state: StudySessionState;
  hasMoreCardsAvailable: boolean;
  onRetryPending: () => void;
  onDiscardPending: () => void;
  onStudyMore: () => void;
}

function formatSec(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function SessionSummaryView({
  state,
  hasMoreCardsAvailable,
  onRetryPending,
  onDiscardPending,
  onStudyMore,
}: SessionSummaryViewProps) {
  const stats = computeSessionStats(state);
  const pendingCount = state.pendingSubmissions.length;
  const isComplete = pendingCount === 0;

  return (
    <div className="space-y-6">
      {pendingCount > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <div>
            <p className="font-semibold">
              {state.inFlightSeq !== null
                ? `Saving ${pendingCount} pending review(s)...`
                : `${pendingCount} review(s) not saved yet.`}
            </p>
            {state.submitError && <p className="mt-0.5 text-xs">{state.submitError}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={onRetryPending}>
              Retry
            </Button>
            <Button size="sm" variant="danger" onClick={onDiscardPending}>
              Discard unsaved
            </Button>
          </div>
        </div>
      )}

      <Card className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isComplete ? "Session Complete" : "Session Paused (Sync Pending)"}
          </h1>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isComplete
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
            }`}
          >
            {isComplete ? "All reviews saved" : "Pending sync"}
          </span>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Reviewed {stats.newSeenCount} new and {stats.reviewSeenCount} due card(s)
          {stats.reinsertionsTotal > 0 ? ` (${stats.reinsertionsTotal} re-queued on Again)` : ""}.
        </p>
      </Card>

      <section aria-label="Session performance" className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatTile label="Cards reviewed" value={stats.totalReviews} accent="primary" />
        <StatTile
          label="First-pass accuracy"
          value={`${stats.accuracyPercent}%`}
          accent={stats.accuracyPercent >= 80 ? "success" : "warning"}
        />
        <StatTile label="Avg reaction" value={formatSec(stats.avgReactionMs)} />
        <StatTile label="Median reaction" value={formatSec(stats.medianReactionMs)} />
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Ratings Distribution
          </h2>
          <dl className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
            <div className="rounded-lg bg-rose-50 p-2.5 dark:bg-rose-950/50">
              <dt className="text-xs text-rose-700 dark:text-rose-300">Again</dt>
              <dd className="mt-1 text-lg font-bold text-rose-800 dark:text-rose-200">
                {state.ratingsDistribution[1]}
              </dd>
            </div>
            <div className="rounded-lg bg-amber-50 p-2.5 dark:bg-amber-950/50">
              <dt className="text-xs text-amber-800 dark:text-amber-300">Hard</dt>
              <dd className="mt-1 text-lg font-bold text-amber-900 dark:text-amber-200">
                {state.ratingsDistribution[2]}
              </dd>
            </div>
            <div className="rounded-lg bg-indigo-50 p-2.5 dark:bg-indigo-950/50">
              <dt className="text-xs text-indigo-700 dark:text-indigo-300">Good</dt>
              <dd className="mt-1 text-lg font-bold text-indigo-800 dark:text-indigo-200">
                {state.ratingsDistribution[3]}
              </dd>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2.5 dark:bg-emerald-950/50">
              <dt className="text-xs text-emerald-700 dark:text-emerald-300">Easy</dt>
              <dd className="mt-1 text-lg font-bold text-emerald-800 dark:text-emerald-200">
                {state.ratingsDistribution[4]}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Speed-gate downgrades:{" "}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {stats.speedGateCount}
              </strong>
            </span>
            <span>
              New leeches:{" "}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {stats.leechCount}
              </strong>
            </span>
            <span>
              Streak:{" "}
              <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {state.latestStreak.current}d
              </strong>{" "}
              (best {state.latestStreak.longest}d)
            </span>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Slowest 3 Cards
          </h2>
          {stats.slowestCards.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No cards rated yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.slowestCards.map((c) => (
                <li key={c.itemId} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {c.headword}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {formatSec(c.reactionMs)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/dashboard">
          <Button variant="secondary" size="lg">
            Back to dashboard
          </Button>
        </Link>
        {hasMoreCardsAvailable && (
          <Button size="lg" onClick={onStudyMore}>
            Study more
          </Button>
        )}
      </div>
    </div>
  );
}
