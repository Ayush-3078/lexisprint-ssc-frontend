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
      queryClient.invalidateQueries({ queryKey: STUDY_SUMMARY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["study", "leeches"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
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
    <div className="min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <Link to="/library">
          <Button variant="ghost" size="sm">
            ← Back to Library
          </Button>
        </Link>

        {detailQuery.isLoading ? (
          <div className="flex justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Loading item details" />
          </div>
        ) : detailQuery.isError || !item ? (
          <ErrorMessage error={detailQuery.error ?? "Item not found."} />
        ) : (
          <Card className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-100">
                    {item.headword}
                  </h1>
                  <span className="rounded bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {item.item_type}
                  </span>
                </div>
                {(item.phonetic || item.part_of_speech) && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Meaning
              </p>
              <p className="mt-1 text-base text-slate-900 dark:text-slate-100">{item.meaning}</p>
              {item.hindi_gloss && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {item.hindi_gloss}
                </p>
              )}
            </div>

            {(item.synonyms.length > 0 || item.antonyms.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {item.synonyms.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Synonyms (click to search)
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.synonyms.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => navigate(`/library?q=${encodeURIComponent(s)}`)}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {item.antonyms.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Antonyms (click to search)
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.antonyms.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => navigate(`/library?q=${encodeURIComponent(a)}`)}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {item.example_sentence && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Example
                </p>
                <p className="mt-1 text-sm italic text-slate-700 dark:text-slate-300">
                  &ldquo;{item.example_sentence}&rdquo;
                </p>
              </div>
            )}

            {item.mnemonic && (
              <div className="rounded-lg bg-indigo-50/70 p-3.5 text-sm text-slate-800 dark:bg-indigo-950/50 dark:text-slate-200">
                <span className="font-semibold">Mnemonic:</span> {item.mnemonic}
              </div>
            )}

            {item.pyq_tags.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  PYQ Tags
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.pyq_tags.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      {t.exam} {t.year} {t.tier} {t.shift}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {item.related_items.length > 0 && (
              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Related Words
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.related_items.map((rel) => (
                    <Link
                      key={rel.id}
                      to={`/library/${rel.id}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-slate-800"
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4"
          >
            <Card className="w-full max-w-sm space-y-4">
              <h2
                id="reset-item-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Reset progress for &ldquo;{item.headword}&rdquo;?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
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
