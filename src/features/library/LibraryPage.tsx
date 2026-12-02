import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  createWordList,
  deleteWordList,
  fetchVocabItems,
  fetchWordLists,
  mutateWordListItem,
} from "../../api/endpoints";
import type { VocabLibraryResponse } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";
import { AddWordModal } from "./AddWordModal";

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [queryInput, setQueryInput] = useState(searchParams.get("q") ?? "");
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get("q") ?? "");
  const [itemType, setItemType] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [leechOnly, setLeechOnly] = useState(false);
  const rawListParam = searchParams.get("list");
  const [selectedListId, setSelectedListId] = useState<number | null>(
    rawListParam && /^\d+$/.test(rawListParam) ? Number(rawListParam) : null,
  );
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [listError, setListError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [data, setData] = useState<VocabLibraryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const listsQuery = useQuery({
    queryKey: ["vocab", "lists"],
    queryFn: fetchWordLists,
  });

  const createListMutation = useMutation({
    mutationFn: (name: string) => createWordList({ name }),
    onSuccess: (created) => {
      setNewListName("");
      setCreatingList(false);
      setListError(null);
      setSelectedListId(created.id);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ["vocab", "lists"] });
    },
    onError: (err) => {
      setListError(err instanceof Error ? err.message : "Could not create list.");
    },
  });

  const deleteListMutation = useMutation({
    mutationFn: (listId: number) => deleteWordList(listId),
    onSuccess: (_, deletedId) => {
      if (selectedListId === deletedId) {
        setSelectedListId(null);
        setPage(1);
      }
      void queryClient.invalidateQueries({ queryKey: ["vocab", "lists"] });
    },
  });

  const toggleItemMutation = useMutation({
    mutationFn: (payload: { list_id: number; item_id: number; action: "add" | "remove" | "toggle" }) =>
      mutateWordListItem(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vocab", "lists"] });
      setReloadNonce((n) => n + 1);
    },
  });

  // Sync if navigated via chip click (?q=...) or list link (?list=...)
  useEffect(() => {
    const paramQ = searchParams.get("q") ?? "";
    setQueryInput(paramQ);
    setDebouncedQ(paramQ);
    const listParam = searchParams.get("list");
    if (listParam && /^\d+$/.test(listParam)) {
      setSelectedListId(Number(listParam));
    }
    setPage(1);
  }, [searchParams]);

  // Debounce search input by 200ms
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQ(queryInput.trim());
      setPage(1);
    }, 200);
    return () => window.clearTimeout(id);
  }, [queryInput]);

  // Fetch with AbortController to cancel stale requests
  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchVocabItems(
      {
        q: debouncedQ,
        type: itemType,
        difficulty,
        bookmarked: bookmarkedOnly,
        leech: leechOnly,
        list_id: selectedListId ?? undefined,
        page,
        page_size: 20,
      },
      controller.signal,
    )
      .then((res) => {
        setData(res);
        setIsLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(err);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [
    debouncedQ,
    itemType,
    difficulty,
    bookmarkedOnly,
    leechOnly,
    selectedListId,
    page,
    reloadNonce,
  ]);

  const wordLists = listsQuery.data?.results ?? [];
  const activeList = wordLists.find((l) => l.id === selectedListId) ?? null;

  const totalPages = data ? Math.max(1, Math.ceil(data.count / data.page_size)) : 1;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
              Word Vault
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Vocabulary &amp; Idioms Library
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Search words, bookmarks, Mistake Bank, confusable pairs, custom lists, or add your own.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/practice/mistakes"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--accent-coral)]/40 bg-[var(--accent-coral-soft)] px-3.5 py-2 text-xs font-bold text-[var(--accent-coral-text)] hover:opacity-90"
            >
              Mistake Bank →
            </Link>
            <Link
              to="/leeches"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
            >
              Leech List
            </Link>
            <Button variant="primary" size="md" onClick={() => setAddOpen(true)}>
              + Add Word
            </Button>
          </div>
        </div>

        <Card className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_140px]">
            <div>
              <label htmlFor="lib-search" className="sr-only">
                Search vocabulary
              </label>
              <input
                id="lib-search"
                type="search"
                value={queryInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setQueryInput(val);
                  if (!val && searchParams.has("q")) {
                    setSearchParams({}, { replace: true });
                  }
                }}
                placeholder="Search word, meaning, synonym, or हिंदी..."
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-saffron)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-saffron)]/30"
              />
            </div>

            <select
              aria-label="Filter by item type"
              value={itemType}
              onChange={(e) => {
                setItemType(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="all">All types</option>
              <option value="synonym">Synonym</option>
              <option value="antonym">Antonym</option>
              <option value="ows">One-Word Substitution</option>
              <option value="idiom">Idiom &amp; Phrase</option>
              <option value="confused">Confusable Pairs</option>
            </select>

            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="all">Any difficulty</option>
              {[1, 2, 3, 4, 5].map((d) => (
                <option key={d} value={String(d)}>
                  Difficulty {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={bookmarkedOnly}
                onChange={(e) => {
                  setBookmarkedOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--accent-saffron)]"
              />
              Bookmarked only
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={leechOnly}
                onChange={(e) => {
                  setLeechOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--accent-saffron)]"
              />
              Tricky words only
            </label>
          </div>

          {/* My Word Lists bar */}
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  My Lists:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedListId(null);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    selectedListId === null
                      ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  All Words
                </button>
                {wordLists.map((wl) => (
                  <button
                    key={wl.id}
                    type="button"
                    onClick={() => {
                      setSelectedListId(wl.id);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      selectedListId === wl.id
                        ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-saffron)]/50"
                    }`}
                  >
                    {wl.name} ({wl.item_count})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCreatingList((v) => !v);
                    setListError(null);
                  }}
                  className="rounded-full border border-dashed border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--accent-saffron-text)] hover:bg-[var(--bg-elevated)]"
                >
                  + New List
                </button>
              </div>

              {activeList && (
                <div className="flex items-center gap-2">
                  {activeList.item_count >= 4 ? (
                    <Link
                      to={`/practice/daily?list=${activeList.id}`}
                      className="rounded-lg bg-[var(--accent-mint-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-mint-text)] hover:opacity-90"
                    >
                      Practice this list →
                    </Link>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Add {Math.max(1, 4 - activeList.item_count)} more to practice
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteListMutation.mutate(activeList.id)}
                    disabled={deleteListMutation.isPending}
                    className="rounded-lg border border-[var(--accent-coral)]/40 px-2.5 py-1 text-xs font-semibold text-[var(--accent-coral-text)] hover:bg-[var(--accent-coral-soft)]"
                  >
                    Delete list
                  </button>
                </div>
              )}
            </div>

            {creatingList && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = newListName.trim();
                  if (!trimmed) {
                    setListError("Enter a list name.");
                    return;
                  }
                  createListMutation.mutate(trimmed);
                }}
                className="mt-2.5 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g. Travel & Daily Idioms"
                  aria-label="New list name"
                  maxLength={80}
                  className="min-h-[36px] w-60 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-primary)]"
                />
                <Button
                  type="submit"
                  size="sm"
                  isLoading={createListMutation.isPending}
                >
                  Create
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCreatingList(false);
                    setListError(null);
                  }}
                >
                  Cancel
                </Button>
                {listError && (
                  <span className="text-xs text-[var(--accent-coral-text)]">{listError}</span>
                )}
              </form>
            )}
          </div>
        </Card>

        {Boolean(error) && <ErrorMessage error={error} />}

        {isLoading ? (
          <div className="flex justify-center py-12 text-indigo-600 dark:text-indigo-400">
            <Spinner size="lg" label="Searching library" />
          </div>
        ) : !data || data.results.length === 0 ? (
          <Card className="py-10 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No vocabulary items matched your filters.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Showing <span className="font-mono tabular-nums">{data.results.length}</span> of{" "}
              <span className="font-mono tabular-nums">{data.count}</span> result(s)
            </p>

            {data.results.map((item) => (
              <Card
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700"
              >
                <Link
                  to={`/library/${item.id}`}
                  className="min-w-0 flex-1 space-y-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {item.headword}
                    </h2>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {item.item_type}
                    </span>
                    {item.user_progress?.is_bookmarked && (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                        ★ Bookmarked
                      </span>
                    )}
                    {item.user_progress?.is_leech && (
                      <span className="rounded bg-rose-50 px-2 py-0.5 text-xs text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        Leech
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{item.meaning}</p>
                  {item.hindi_gloss && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.hindi_gloss}
                    </p>
                  )}
                </Link>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Diff {item.difficulty}/5
                  </span>
                  {wordLists.length > 0 && (
                    <select
                      aria-label={`Lists for ${item.headword}`}
                      value=""
                      onChange={(e) => {
                        const listId = Number(e.target.value);
                        if (!listId) return;
                        toggleItemMutation.mutate({
                          list_id: listId,
                          item_id: item.id,
                          action: "toggle",
                        });
                      }}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">+ Save to list...</option>
                      {wordLists.map((wl) => {
                        const inList = wl.item_ids.includes(item.id);
                        return (
                          <option key={wl.id} value={wl.id}>
                            {inList ? `✓ Remove from ${wl.name}` : `+ Add to ${wl.name}`}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>
              </Card>
            ))}

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </main>

      <AddWordModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(created) => {
          setQueryInput(created.headword);
          setDebouncedQ(created.headword);
          setPage(1);
          setReloadNonce((n) => n + 1);
        }}
      />
    </div>
  );
}
