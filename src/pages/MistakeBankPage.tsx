import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import {
  clearPracticeMistake,
  fetchPracticeMistakes,
  fetchVocabItemDetail,
} from "../api/endpoints";
import type { PracticeMistakeItem, PracticeTrack } from "../api/types";
import { AppHeader } from "../components/AppHeader";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Skeleton } from "../components/Skeleton";
import { SparkMascot } from "../components/SparkMascot";
import { LearningBlock } from "../features/practice/LearningBlock";
import {
  TRACK_META,
  TRACK_ORDER,
  resolveIconEmoji,
} from "../features/practice/trackMeta";

export function MistakeBankPage() {
  const queryClient = useQueryClient();
  const [selectedTrack, setSelectedTrack] = useState<PracticeTrack | "">("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [inspectItem, setInspectItem] = useState<PracticeMistakeItem | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState<string | null>(null);

  const mistakesQuery = useQuery({
    queryKey: ["practice", "mistakes", selectedTrack, page],
    queryFn: () =>
      fetchPracticeMistakes({
        track: selectedTrack,
        page,
        page_size: 25,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["vocab", "detail", inspectItem?.item_id],
    queryFn: () => fetchVocabItemDetail(inspectItem!.item_id),
    enabled: Boolean(inspectItem),
  });

  const clearMutation = useMutation({
    mutationFn: ({ itemId, track }: { itemId: number; track: PracticeTrack }) =>
      clearPracticeMistake(itemId, track),
    onSuccess: () => {
      setConfirmClearKey(null);
      void queryClient.invalidateQueries({ queryKey: ["practice", "mistakes"] });
      void queryClient.invalidateQueries({ queryKey: ["practice", "home"] });
      void queryClient.invalidateQueries({ queryKey: ["practice", "tracks"] });
    },
  });

  const allResults = mistakesQuery.data?.results ?? [];
  const cleanSearch = searchTerm.trim().toLowerCase();
  const visibleResults = cleanSearch
    ? allResults.filter(
        (item) =>
          item.headword.toLowerCase().includes(cleanSearch) ||
          item.meaning.toLowerCase().includes(cleanSearch),
      )
    : allResults;

  const practiceHrefTrack =
    selectedTrack || visibleResults[0]?.track || "synonyms";

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-coral-text)]">
              Targeted Recovery
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Mistake Bank
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Wrong practice answers land here. Answer a word right 3 times in a row to clear it automatically.
            </p>
          </div>

          {allResults.length > 0 && (
            <Link
              to={`/practice/${practiceHrefTrack}/mistakes`}
              className="btn-chunky inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[var(--accent-saffron)] px-5 py-2.5 text-sm font-bold text-[var(--text-on-saffron)]"
            >
              Practice these ({selectedTrack ? TRACK_META[selectedTrack].shortLabel : "Track"})
            </Link>
          )}
        </div>

        {/* Filter tabs & search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter mistakes by track">
            <button
              type="button"
              role="tab"
              aria-selected={selectedTrack === ""}
              onClick={() => {
                setSelectedTrack("");
                setPage(1);
              }}
              className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                selectedTrack === ""
                  ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              All tracks
            </button>
            {TRACK_ORDER.map((trackKey) => {
              const meta = TRACK_META[trackKey];
              const active = selectedTrack === trackKey;
              return (
                <button
                  key={trackKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedTrack(trackKey);
                    setPage(1);
                  }}
                  className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  {meta.icon} {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter mistakes…"
            aria-label="Filter mistakes by word or meaning"
            className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] sm:w-64"
          />
        </div>

        {mistakesQuery.isLoading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-4">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="mt-2 h-4 w-72" />
              </Card>
            ))}
          </div>
        )}

        {mistakesQuery.isError && (
          <Card className="p-6">
            <p className="text-sm text-[var(--accent-coral-text)]">
              Could not load your Mistake Bank.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => void mistakesQuery.refetch()}
            >
              Retry
            </Button>
          </Card>
        )}

        {!mistakesQuery.isLoading && !mistakesQuery.isError && visibleResults.length === 0 && (
          <Card className="p-8 text-center">
            <div className="flex justify-center">
              <SparkMascot mood="happy" size={64} />
            </div>
            <h2 className="mt-3 font-display text-xl font-bold">
              {cleanSearch ? "No mistakes match your filter" : "Clean slate — no mistakes here!"}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {cleanSearch
                ? "Try clearing your search filter."
                : "Jump into Practice Arena to challenge yourself."}
            </p>
            <Link
              to="/practice"
              className="btn-chunky mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[var(--accent-saffron)] px-5 py-2 text-sm font-bold text-[var(--text-on-saffron)]"
            >
              Go to Practice Arena
            </Link>
          </Card>
        )}

        <div className="space-y-3">
          {visibleResults.map((item) => {
            const meta = TRACK_META[item.track];
            const rowKey = `${item.track}-${item.item_id}`;
            const confirming = confirmClearKey === rowKey;
            return (
              <Card key={rowKey} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-sm"
                        style={{
                          backgroundColor: meta.accentSoft,
                          color: meta.accentText,
                        }}
                      >
                        {resolveIconEmoji(item.emoji, item.track)}
                      </span>
                      <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                        {item.headword}
                      </h2>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: meta.accentSoft,
                          color: meta.accentText,
                        }}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-coral-text)]">
                        {item.wrong_count} wrong
                      </span>
                    </div>

                    <p className="text-sm text-[var(--text-primary)]">
                      {item.simple_explanation.trim() || item.meaning}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex gap-1" aria-label={`${item.correct_streak} of 3 consecutive right answers to clear`}>
                        {[0, 1, 2].map((step) => (
                          <span
                            key={step}
                            className={`h-2 w-5 rounded-full ${
                              step < item.correct_streak
                                ? "bg-[var(--accent-mint)]"
                                : "bg-[var(--bg-elevated)]"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {item.correct_streak}/3 right in a row to clear
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setInspectItem(item)}
                    >
                      Inspect
                    </Button>
                    {confirming ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={clearMutation.isPending}
                          onClick={() =>
                            clearMutation.mutate({
                              itemId: item.item_id,
                              track: item.track,
                            })
                          }
                        >
                          Confirm clear
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmClearKey(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmClearKey(rowKey)}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {(mistakesQuery.data?.count ?? 0) > 25 && (
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Page {page}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={allResults.length < 25}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>

      {/* Inspect word LearningBlock Modal */}
      {inspectItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-modal-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="inspect-modal-title" className="font-display text-xl font-bold">
                Word Breakdown
              </h2>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setInspectItem(null)}
              >
                Close
              </Button>
            </div>

            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : (
              <LearningBlock
                track={inspectItem.track}
                headword={detailQuery.data?.headword ?? inspectItem.headword}
                emoji={detailQuery.data?.emoji ?? inspectItem.emoji}
                meaning={detailQuery.data?.meaning ?? inspectItem.meaning}
                simpleExplanation={
                  detailQuery.data?.simple_explanation ?? inspectItem.simple_explanation
                }
                hindiGloss={detailQuery.data?.hindi_gloss}
                exampleSentences={detailQuery.data?.example_sentences}
                exampleSentence={detailQuery.data?.example_sentence}
                mnemonic={detailQuery.data?.mnemonic}
                usageNote={detailQuery.data?.usage_note}
                synonyms={detailQuery.data?.synonyms}
                antonyms={detailQuery.data?.antonyms}
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
