import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  fetchVocabItemDetail,
  resetStudyItemProgress,
  toggleStudyBookmark,
} from "../../api/endpoints";
import type { VocabItemDetail } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import { STUDY_SUMMARY_QUERY_KEY } from "../../lib/queryClient";
import { LearningBlock } from "../practice/LearningBlock";
import { trackFromItemType } from "../practice/trackMeta";

export function LibraryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!confirmResetOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setConfirmResetOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmResetOpen]);

  const detailQuery = useQuery({
    queryKey: ["vocab", "detail", id],
    queryFn: () => fetchVocabItemDetail(id!),
    enabled: Boolean(id),
  });

  const resetMutation = useMutation({
    mutationFn: () => resetStudyItemProgress(Number(id)),
    onSuccess: () => {
      queryClient.setQueryData<VocabItemDetail>(["vocab", "detail", id], (prev) =>
        prev ? { ...prev, user_progress: null } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["study", "leeches"] });
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
      setConfirmResetOpen(false);
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: () => toggleStudyBookmark(Number(id)),
    onSuccess: ({ is_bookmarked }) => {
      queryClient.setQueryData<VocabItemDetail>(["vocab", "detail", id], (prev) =>
        prev
          ? {
              ...prev,
              user_progress: prev.user_progress
                ? { ...prev.user_progress, is_bookmarked }
                : {
                    is_bookmarked,
                    is_leech: false,
                    state: 1,
                    state_label: "Learning",
                    due: new Date().toISOString(),
                    last_review: null,
                    reps: 0,
                    lapses: 0,
                  },
            }
          : prev,
      );
    },
  });

  const item = detailQuery.data;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:py-8">
        <Link to="/library">
          <Button variant="ghost" size="sm">
            ← Back to Library
          </Button>
        </Link>

        {detailQuery.isLoading ? (
          <div className="flex justify-center py-12 text-[var(--accent-saffron-text)]">
            <Spinner size="lg" label="Loading item details" />
          </div>
        ) : detailQuery.isError || !item ? (
          <ErrorMessage error={detailQuery.error ?? "Item not found."} />
        ) : (
          <Card className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                    {item.headword}
                  </h1>
                  <span className="rounded-full bg-[var(--accent-violet-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-violet-text)]">
                    {item.item_type}
                  </span>
                </div>
                {(item.phonetic || item.part_of_speech) && (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {item.phonetic} {item.part_of_speech ? `· ${item.part_of_speech}` : ""}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={bookmarkMutation.isPending}
                  onClick={() => bookmarkMutation.mutate()}
                >
                  {item.user_progress?.is_bookmarked ? "★ Bookmarked" : "☆ Bookmark"}
                </Button>
                {item.user_progress && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmResetOpen(true)}
                  >
                    Reset progress
                  </Button>
                )}
              </div>
            </div>

            {/* Unified Learning Block (Say it simply + Meaning Map + Sentences + Memory/Usage) */}
            <LearningBlock
              itemType={item.item_type}
              track={trackFromItemType(item.item_type)}
              headword={item.headword}
              emoji={item.emoji}
              meaning={item.meaning}
              simpleExplanation={item.simple_explanation}
              hindiGloss={item.hindi_gloss}
              exampleSentences={item.example_sentences}
              exampleSentence={item.example_sentence}
              mnemonic={item.mnemonic}
              usageNote={item.usage_note}
              synonyms={item.synonyms}
              antonyms={item.antonyms}
            />

            {(item.synonyms.length > 0 || item.antonyms.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {item.synonyms.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Synonyms (click to search)
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.synonyms.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => navigate(`/library?q=${encodeURIComponent(s)}`)}
                          className="rounded-lg border border-[var(--accent-violet)]/35 bg-[var(--accent-violet-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-violet-text)] hover:opacity-90"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {item.antonyms.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Antonyms (click to search)
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.antonyms.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => navigate(`/library?q=${encodeURIComponent(a)}`)}
                          className="rounded-lg border border-[var(--accent-coral)]/35 bg-[var(--accent-coral-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-coral-text)] hover:opacity-90"
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {item.pyq_tags.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  PYQ Tags
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.pyq_tags.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs text-[var(--text-primary)]"
                    >
                      {t.exam} {t.year} {t.tier} {t.shift}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {item.related_items.length > 0 && (
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Related Words
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.related_items.map((rel) => (
                    <Link
                      key={rel.id}
                      to={`/library/${rel.id}`}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-saffron-text)] hover:border-[var(--accent-saffron)]"
                    >
                      {rel.headword}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {confirmResetOpen && item && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-item-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          >
            <Card className="w-full max-w-sm space-y-4">
              <h2
                id="reset-item-title"
                className="font-display text-lg font-bold text-[var(--text-primary)]"
              >
                Reset progress for &ldquo;{item.headword}&rdquo;?
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                This resets FSRS intervals, lapses, bookmark, and leech status for this item back to
                New. Historical logs remain untouched.
              </p>
              {resetMutation.isError && <ErrorMessage error={resetMutation.error} />}
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setConfirmResetOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  isLoading={resetMutation.isPending}
                  onClick={() => resetMutation.mutate()}
                >
                  Confirm Reset
                </Button>
              </div>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
