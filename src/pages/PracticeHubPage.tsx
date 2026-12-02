import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchPracticeTracks } from "../api/endpoints";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Skeleton } from "../components/Skeleton";
import { TRACK_META } from "../features/practice/trackMeta";

export function PracticeHubPage() {
  const tracksQuery = useQuery({
    queryKey: ["practice", "tracks"],
    queryFn: fetchPracticeTracks,
  });

  const tracks = tracksQuery.data?.tracks ?? [];
  const totalMistakes = tracks.reduce((sum, t) => sum + t.mistakes_count, 0);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Practice Arena
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Choose your sprint track
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Endless adaptive drills with Meaning Maps, instant feedback, and XP streaks.
            </p>
          </div>

          <Link
            to="/practice/mistakes"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--accent-coral)]/50 bg-[var(--accent-coral-soft)] px-4 py-2 text-sm font-bold text-[var(--accent-coral-text)] hover:opacity-90"
          >
            <span>Mistake Bank</span>
            <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-xs">
              {totalMistakes}
            </span>
          </Link>
        </div>

        {/* Daily Mix Spotlight */}
        <Card className="border-[var(--accent-saffron)]/40 bg-[var(--bg-elevated)]/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-saffron-soft)] text-2xl"
              >
                ✨
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Daily Mix
                  </h2>
                  <span className="rounded-full bg-[var(--accent-saffron-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-saffron-text)]">
                    Recommended · 5 min
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Smart blend of your Mistake Bank words, FSRS due reviews, and fresh items across all four tracks.
                </p>
              </div>
            </div>
            <Link
              to="/practice/daily"
              className="btn-chunky inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-saffron)] px-5 py-2.5 text-sm font-bold text-[var(--text-on-saffron)] hover:bg-[var(--accent-saffron-hover)]"
            >
              Start Daily Mix →
            </Link>
          </div>
        </Card>

        {tracksQuery.isLoading && (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="p-5">
                <Skeleton className="h-6 w-36" />
                <Skeleton className="mt-3 h-4 w-52" />
                <Skeleton className="mt-5 h-11 w-full rounded-xl" />
              </Card>
            ))}
          </div>
        )}

        {tracksQuery.isError && (
          <Card className="p-6">
            <p className="text-sm text-[var(--accent-coral-text)]">
              Could not load practice tracks.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => void tracksQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {tracks.map((track) => {
            const meta = TRACK_META[track.track];
            const isSmallPool = track.can_start && track.total_items <= 15;
            return (
              <Card key={track.track} noPadding className="overflow-hidden">
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: meta.accentColor }}
                />
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-bold"
                        style={{
                          backgroundColor: meta.accentSoft,
                          color: meta.accentText,
                        }}
                      >
                        {meta.icon}
                      </span>
                      <div>
                        <h2 className="text-lg font-bold text-[var(--text-primary)]">
                          {track.label}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">{meta.tagline}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-elevated)]/70 p-3 text-center">
                    <div>
                      <p className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                        {track.seen_items}/{track.total_items}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">Seen</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold tabular-nums text-[var(--accent-mint-text)]">
                        {track.mastered_items}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">Mastered</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold tabular-nums text-[var(--accent-saffron-text)]">
                        {track.accuracy !== null && track.accuracy !== undefined
                          ? `${track.accuracy}%`
                          : "—"}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">Accuracy</p>
                    </div>
                  </div>

                  {isSmallPool && (
                    <p className="text-xs font-medium text-[var(--accent-saffron-text)]">
                      Only {track.total_items} words here yet. Add more in Library/Admin.
                    </p>
                  )}

                  {!track.can_start && (
                    <p className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]">
                      {track.min_pool_message ||
                        "Need at least 4 words in this category before practice starts."}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {track.can_start ? (
                      <Link
                        to={`/practice/${track.track}`}
                        className="btn-chunky inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[var(--accent-saffron)] px-4 py-2 text-sm font-bold text-[var(--text-on-saffron)] hover:bg-[var(--accent-saffron-hover)]"
                      >
                        Start {meta.shortLabel}
                      </Link>
                    ) : (
                      <Link
                        to="/library"
                        className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-muted)]"
                      >
                        Add words in Library
                      </Link>
                    )}

                    {track.mistakes_count > 0 && (
                      <Link
                        to={`/practice/${track.track}/mistakes`}
                        className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] px-4 py-2 text-xs font-bold text-[var(--accent-coral-text)]"
                      >
                        Mistakes ({track.mistakes_count})
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Quiz Challenge & Spaced Review */}
        <section aria-labelledby="challenges-heading" className="space-y-3 pt-2">
          <div>
            <h2
              id="challenges-heading"
              className="font-display text-lg font-bold text-[var(--text-primary)]"
            >
              More Ways to Train
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Context drills and odd-one-out questions are blended into every track above. Need a timed check or spaced repetition?
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-violet-text)]">
                  Quiz Challenge
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                  Timed Vocabulary Quiz
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  5-min quick check or 25-word challenge with negative marking and accuracy breakdown.
                </p>
              </div>
              <Link
                to="/quiz"
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
              >
                Start Quiz →
              </Link>
            </Card>

            <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                  Daily Review (FSRS)
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                  Spaced Repetition Flashcards
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Review due cards before they fade using adaptive memory scheduling.
                </p>
              </div>
              <Link
                to="/study"
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-mint)]"
              >
                Open Review →
              </Link>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
