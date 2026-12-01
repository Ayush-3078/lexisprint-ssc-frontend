import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { fetchVocabItems } from "../../api/endpoints";
import type { VocabLibraryResponse } from "../../api/types";
import { AppHeader } from "../../components/AppHeader";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ErrorMessage } from "../../components/ErrorMessage";
import { Spinner } from "../../components/Spinner";

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [queryInput, setQueryInput] = useState(searchParams.get("q") ?? "");
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get("q") ?? "");
  const [itemType, setItemType] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [leechOnly, setLeechOnly] = useState(false);
  const [pyqFilter, setPyqFilter] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<VocabLibraryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Sync if navigated via chip click (?q=...)
  useEffect(() => {
    const paramQ = searchParams.get("q") ?? "";
    setQueryInput(paramQ);
    setDebouncedQ(paramQ);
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
        pyq: pyqFilter.trim(),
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
  }, [debouncedQ, itemType, difficulty, bookmarkedOnly, leechOnly, pyqFilter, page]);

  const totalPages = data ? Math.max(1, Math.ceil(data.count / data.page_size)) : 1;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] md:pb-12">
      <AppHeader />

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:py-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-saffron-text)]">
            Dictionary &amp; Search
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Vocabulary &amp; Idioms Library
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Search English words, typos, synonyms, antonyms, one-word substitutions, or Hindi glosses.
          </p>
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
              Leeches only
            </label>
            <input
              type="text"
              aria-label="PYQ year or tag filter"
              value={pyqFilter}
              onChange={(e) => {
                setPyqFilter(e.target.value);
                setPage(1);
              }}
              placeholder="PYQ year/tier (e.g. 2023)"
              className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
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
              <Link
                key={item.id}
                to={`/library/${item.id}`}
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Card className="flex flex-wrap items-start justify-between gap-3 p-4 transition-colors hover:border-indigo-300 dark:hover:border-indigo-700">
                  <div className="space-y-1">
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
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Diff {item.difficulty}/5
                  </span>
                </Card>
              </Link>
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
    </div>
  );
}
