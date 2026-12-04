import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { fetchVocabItems, toggleStudyBookmark } from "../../api/endpoints";
import type { VocabItemType, VocabLibraryItem } from "../../api/types";
import { Button } from "../../components/Button";
import { Spinner } from "../../components/Spinner";
import { AddWordModal } from "../library/AddWordModal";
import { TRACK_META, resolveIconEmoji, trackFromItemType } from "../practice/trackMeta";

const RECENT_LOOKUPS_KEY = "lexisprint_recent_lookups";
const MAX_RECENT_LOOKUPS = 4;

type FilterType = "all" | "synonym" | "antonym" | "idiom" | "ows";

const FILTER_OPTIONS: Array<{ value: FilterType; label: string }> = [
  { value: "all", label: "All" },
  { value: "synonym", label: "Synonyms" },
  { value: "antonym", label: "Antonyms" },
  { value: "idiom", label: "Idioms" },
  { value: "ows", label: "One-Word" },
];

const ITEM_TYPE_BADGE: Record<VocabItemType, string> = {
  synonym: "Syn",
  antonym: "Ant",
  idiom: "Idiom",
  ows: "OWS",
  confused: "Confused",
  spelling: "Spelling",
};

function readRecentLookups(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_LOOKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .slice(0, MAX_RECENT_LOOKUPS);
  } catch {
    return [];
  }
}

function saveRecentLookup(headword: string): string[] {
  const clean = headword.trim();
  if (!clean) return readRecentLookups();
  const existing = readRecentLookups().filter(
    (w) => w.toLowerCase() !== clean.toLowerCase(),
  );
  const updated = [clean, ...existing].slice(0, MAX_RECENT_LOOKUPS);
  try {
    window.localStorage.setItem(RECENT_LOOKUPS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  return updated;
}

interface MatchHint {
  label: string;
  toneClass: string;
}

function describeMatch(item: VocabLibraryItem, rawQuery: string): MatchHint {
  const q = rawQuery.trim().toLowerCase();
  const hw = item.headword.trim().toLowerCase();
  if (!q) {
    return {
      label: ITEM_TYPE_BADGE[item.item_type] ?? item.item_type,
      toneClass: "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
    };
  }
  if (hw === q) {
    return {
      label: "Exact word",
      toneClass: "bg-[var(--accent-saffron-soft)] text-[var(--accent-saffron-text)]",
    };
  }
  if (hw.startsWith(q)) {
    return {
      label: "Word match",
      toneClass: "bg-[var(--accent-saffron-soft)] text-[var(--accent-saffron-text)]",
    };
  }
  const synMatch = item.synonyms.find(
    (s) => s.trim().toLowerCase() === q || s.trim().toLowerCase().includes(q),
  );
  if (synMatch) {
    return {
      label: `Synonym: "${synMatch}"`,
      toneClass: "bg-[var(--accent-violet-soft)] text-[var(--accent-violet-text)]",
    };
  }
  const antMatch = item.antonyms.find(
    (a) => a.trim().toLowerCase() === q || a.trim().toLowerCase().includes(q),
  );
  if (antMatch) {
    return {
      label: `Antonym: "${antMatch}"`,
      toneClass: "bg-[var(--accent-coral-soft)] text-[var(--accent-coral-text)]",
    };
  }
  if ((item.hindi_gloss || "").toLowerCase().includes(q)) {
    return {
      label: "Hindi match",
      toneClass: "bg-[var(--accent-mint-soft)] text-[var(--accent-mint-text)]",
    };
  }
  if (
    item.meaning.toLowerCase().includes(q) ||
    (item.simple_explanation || "").toLowerCase().includes(q)
  ) {
    return {
      label: "In meaning",
      toneClass: "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
    };
  }
  return {
    label: "Close match",
    toneClass: "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedExample({
  sentence,
  headword,
}: {
  sentence: string;
  headword: string;
}) {
  const clean = headword.trim();
  if (!clean) return <>{sentence}</>;
  const regex = new RegExp(`(${escapeRegExp(clean)})`, "gi");
  const parts = sentence.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === clean.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-[var(--accent-saffron-soft)] px-1 py-0.5 font-semibold text-[var(--accent-saffron-text)]"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export function HomeWordLookup() {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const listboxId = useId();

  const [queryInput, setQueryInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [typeFilter, setTypeFilter] = useState<FilterType>("all");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [results, setResults] = useState<VocabLibraryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<VocabLibraryItem | null>(null);
  const [historyStack, setHistoryStack] = useState<VocabLibraryItem[]>([]);
  const [recentLookups, setRecentLookups] = useState<string[]>(() =>
    readRecentLookups(),
  );
  const [copiedSentenceIdx, setCopiedSentenceIdx] = useState<number | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const lastQueryKeyRef = useRef("");

  const canSpeak =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const bookmarkMutation = useMutation({
    mutationFn: (itemId: number) => toggleStudyBookmark(itemId),
    onSuccess: (res, itemId) => {
      setSelectedItem((prev) => {
        if (!prev || prev.id !== itemId) return prev;
        return {
          ...prev,
          user_progress: prev.user_progress
            ? { ...prev.user_progress, is_bookmarked: res.is_bookmarked }
            : {
                is_bookmarked: res.is_bookmarked,
                is_leech: false,
                state: 1,
                state_label: "Learning",
                due: new Date().toISOString(),
                last_review: null,
                reps: 0,
                lapses: 0,
              },
        };
      });
      void queryClient.invalidateQueries({ queryKey: ["vocab"] });
      void queryClient.invalidateQueries({ queryKey: ["practice"] });
    },
  });

  // Global "/" keyboard shortcut to focus lookup bar
  useEffect(() => {
    function onGlobalKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  // Close dropdown when clicking outside container
  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Debounce input 180ms
  useEffect(() => {
    const trimmed = queryInput.trim();
    if (!trimmed) {
      setDebouncedQ("");
      setResults([]);
      setTotalCount(0);
      setIsSearching(false);
      setSearchError(null);
      setActiveIndex(-1);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQ(trimmed);
      setActiveIndex(-1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  // Execute search with AbortController
  useEffect(() => {
    if (!debouncedQ) return;
    const reqKey = `${debouncedQ}::${typeFilter}`;
    if (lastQueryKeyRef.current === reqKey) {
      return;
    }
    lastQueryKeyRef.current = reqKey;
    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    fetchVocabItems(
      {
        q: debouncedQ,
        type: typeFilter,
        page_size: 8,
      },
      controller.signal,
    )
      .then((res) => {
        setResults(res.results);
        setTotalCount(res.count);
        setIsSearching(false);
      })
      .catch((err) => {
        if (lastQueryKeyRef.current === reqKey) {
          lastQueryKeyRef.current = "";
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setSearchError(
          err instanceof Error ? err.message : "Could not search words right now.",
        );
        setIsSearching(false);
      });

    return () => controller.abort();
  }, [debouncedQ, typeFilter]);

  function handleSelectItem(item: VocabLibraryItem, pushHistory = false) {
    if (pushHistory && selectedItem && selectedItem.id !== item.id) {
      setHistoryStack((prev) => [...prev.slice(-7), selectedItem]);
    } else if (!pushHistory) {
      setHistoryStack([]);
    }
    lastQueryKeyRef.current = `${item.headword}::${typeFilter}`;
    setSelectedItem(item);
    setQueryInput(item.headword);
    setDebouncedQ(item.headword);
    setDropdownOpen(false);
    setActiveIndex(-1);
    setCopiedSentenceIdx(null);
    setRecentLookups(saveRecentLookup(item.headword));
  }

  async function handleTermPivot(term: string) {
    const clean = term.trim();
    if (!clean) return;
    if (selectedItem) {
      setHistoryStack((prev) => [...prev.slice(-7), selectedItem]);
    }
    lastQueryKeyRef.current = `${clean}::all`;
    setQueryInput(clean);
    setDebouncedQ(clean);
    setTypeFilter("all");
    setActiveIndex(-1);
    setIsSearching(true);

    try {
      const res = await fetchVocabItems({ q: clean, page_size: 8 });
      setResults(res.results);
      setTotalCount(res.count);
      const exact = res.results.find(
        (r) => r.headword.trim().toLowerCase() === clean.toLowerCase(),
      );
      if (exact) {
        lastQueryKeyRef.current = `${exact.headword}::all`;
        setSelectedItem(exact);
        setQueryInput(exact.headword);
        setDebouncedQ(exact.headword);
        setDropdownOpen(false);
        setRecentLookups(saveRecentLookup(exact.headword));
      } else {
        setDropdownOpen(true);
      }
    } catch {
      lastQueryKeyRef.current = "";
      setDropdownOpen(true);
    } finally {
      setIsSearching(false);
    }
  }

  function handleGoBackHistory() {
    if (historyStack.length === 0) return;
    const prev = historyStack[historyStack.length - 1];
    lastQueryKeyRef.current = `${prev.headword}::${typeFilter}`;
    setHistoryStack((stack) => stack.slice(0, -1));
    setSelectedItem(prev);
    setQueryInput(prev.headword);
    setDebouncedQ(prev.headword);
    setDropdownOpen(false);
  }

  function handleClear() {
    lastQueryKeyRef.current = "";
    setQueryInput("");
    setDebouncedQ("");
    setResults([]);
    setTotalCount(0);
    setSelectedItem(null);
    setHistoryStack([]);
    setDropdownOpen(false);
    setActiveIndex(-1);
    setSearchError(null);
    inputRef.current?.focus();
  }

  function handleSpeak(word: string) {
    if (!canSpeak) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = "en-US";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis errors
    }
  }

  function handleCopySentence(sentence: string, idx: number) {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(sentence).then(() => {
      setCopiedSentenceIdx(idx);
      window.setTimeout(() => {
        setCopiedSentenceIdx((prev) => (prev === idx ? null : prev));
      }, 1500);
    });
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      if (results.length === 0) return;
      e.preventDefault();
      setDropdownOpen(true);
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      if (results.length === 0) return;
      e.preventDefault();
      setDropdownOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === "Enter") {
      if (results.length > 0) {
        e.preventDefault();
        const chosen = activeIndex >= 0 ? results[activeIndex] : results[0];
        if (chosen) {
          handleSelectItem(chosen);
        }
      }
    } else if (e.key === "Escape") {
      if (dropdownOpen) {
        e.preventDefault();
        setDropdownOpen(false);
        setActiveIndex(-1);
      } else if (queryInput) {
        e.preventDefault();
        handleClear();
      }
    }
  }

  const trimmedInput = queryInput.trim();
  const isWaitingSearch = isSearching || (trimmedInput.length > 0 && trimmedInput !== debouncedQ);
  const showSuggestions = dropdownOpen && trimmedInput.length > 0;
  const selectedTrack = selectedItem
    ? trackFromItemType(selectedItem.item_type)
    : "synonyms";
  const selectedMeta = TRACK_META[selectedTrack];
  const selectedExamples = selectedItem
    ? Array.from(
        new Set(
          [
            ...(selectedItem.example_sentences || []),
            ...(selectedItem.example_sentence ? [selectedItem.example_sentence] : []),
          ]
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ).slice(0, 3)
    : [];
  const isBookmarked = Boolean(selectedItem?.user_progress?.is_bookmarked);
  const cleanSynonyms = (selectedItem?.synonyms || []).map((s) => s.trim()).filter(Boolean);
  const cleanAntonyms = (selectedItem?.antonyms || []).map((a) => a.trim()).filter(Boolean);

  return (
    <section
      ref={containerRef}
      aria-label="Quick Word Lookup"
      className="relative rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <label
            htmlFor={inputId}
            className="block font-display text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg"
          >
            Quick Dictionary &amp; Thesaurus Lookup
          </label>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Search any SSC word, synonym, antonym, or Hindi gloss instantly
          </p>
        </div>

        {/* Category Filter Segmented Controls */}
        <div
          role="group"
          aria-label="Filter word lookup by category"
          className="inline-flex w-fit flex-wrap items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = typeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTypeFilter(opt.value);
                  if (queryInput.trim()) setDropdownOpen(true);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)] ${
                  active
                    ? "bg-[var(--accent-saffron)] text-[var(--text-on-saffron)] shadow-sm"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Combobox Search Input */}
      <div className="relative mt-4 w-full">
        <div className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 transition-colors focus-within:border-[var(--accent-saffron)] focus-within:ring-2 focus-within:ring-[var(--accent-saffron)]/25">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
          >
            <circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M13.25 13.25L17 17"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="search"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={showSuggestions ? listboxId : undefined}
            aria-activedescendant={
              showSuggestions && activeIndex >= 0
                ? `${listboxId}-opt-${activeIndex}`
                : undefined
            }
            value={queryInput}
            onFocus={() => {
              if (queryInput.trim()) setDropdownOpen(true);
            }}
            onChange={(e) => {
              setQueryInput(e.target.value);
              if (e.target.value.trim()) {
                setDropdownOpen(true);
              } else {
                setDropdownOpen(false);
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search a word, synonym, antonym, or Hindi meaning (e.g. Obdurate, Feign, adamant)..."
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <div className="flex shrink-0 items-center gap-2">
            {isWaitingSearch && <Spinner label="Searching words" />}
            {queryInput ? (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-saffron)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-saffron)]"
              >
                Clear
              </button>
            ) : (
              <kbd className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-muted)] sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Instant Dropdown Listbox */}
        {showSuggestions && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
            {searchError ? (
              <div className="p-4 text-xs text-[var(--accent-coral-text)]">
                {searchError}
              </div>
            ) : isWaitingSearch && results.length === 0 ? (
              <div className="flex items-center gap-2.5 p-4 text-xs text-[var(--text-muted)]">
                <Spinner label="Searching..." />
                <span>Searching Word Vault for &ldquo;{debouncedQ || trimmedInput}&rdquo;...</span>
              </div>
            ) : results.length === 0 ? (
              <div className="space-y-3 p-4">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No word matching &ldquo;{debouncedQ || queryInput.trim()}&rdquo; found in your Vault yet.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setDropdownOpen(false);
                      setAddModalOpen(true);
                    }}
                  >
                    + Add &ldquo;{debouncedQ || queryInput.trim()}&rdquo; to Word Vault
                  </Button>
                  <Link
                    to="/library"
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    Browse Word Vault →
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label="Matching words"
                  className="max-h-80 w-full divide-y divide-[var(--border-subtle)] overflow-y-auto"
                >
                  {results.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    const hint = describeMatch(item, debouncedQ || queryInput.trim());
                    return (
                      <li
                        key={item.id}
                        id={`${listboxId}-opt-${idx}`}
                        role="option"
                        aria-selected={isActive}
                        tabIndex={-1}
                        onMouseDown={(e) => {
                          // Prevent input blur before selection fires
                          e.preventDefault();
                        }}
                        onClick={() => handleSelectItem(item)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                          isActive
                            ? "bg-[var(--bg-elevated)]"
                            : "hover:bg-[var(--bg-elevated)]/60"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                              {item.headword}
                            </span>
                            {item.part_of_speech && (
                              <span className="text-[11px] italic text-[var(--text-muted)]">
                                {item.part_of_speech}
                              </span>
                            )}
                            <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--text-muted)]">
                              {ITEM_TYPE_BADGE[item.item_type] ?? item.item_type}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${hint.toneClass}`}
                            >
                              {hint.label}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">
                            {item.simple_explanation.trim() || item.meaning}
                          </p>
                        </div>

                        {(item.synonyms.length > 0 || item.antonyms.length > 0) && (
                          <div className="hidden max-w-[42%] shrink-0 flex-wrap items-center justify-end gap-1.5 md:flex">
                            {item.synonyms.slice(0, 2).map((syn) => (
                              <span
                                key={syn}
                                className="rounded-full bg-[var(--accent-mint-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-mint-text)]"
                              >
                                ≈ {syn}
                              </span>
                            ))}
                            {item.antonyms.slice(0, 1).map((ant) => (
                              <span
                                key={ant}
                                className="rounded-full bg-[var(--accent-coral-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-coral-text)]"
                              >
                                ⇄ {ant}
                              </span>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-4 py-2.5 text-xs">
                  <span className="text-[var(--text-muted)]">
                    Showing {results.length} of {totalCount} matches
                  </span>
                  <Link
                    to={`/library?q=${encodeURIComponent(debouncedQ || queryInput.trim())}`}
                    className="font-semibold text-[var(--accent-saffron-text)] hover:underline"
                  >
                    See all {totalCount} in Word Vault →
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Recent Lookups Strip */}
      {!queryInput && !selectedItem && recentLookups.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-[var(--text-muted)]">Recent:</span>
          {recentLookups.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => {
                void handleTermPivot(word);
              }}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-medium text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
            >
              {word}
            </button>
          ))}
        </div>
      )}

      {/* Rich Expanded Quick Word Card */}
      {selectedItem && (
        <article
          aria-label={`Word card for ${selectedItem.headword}`}
          className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-4 sm:p-5"
        >
          {historyStack.length > 0 && (
            <div className="mb-3">
              <button
                type="button"
                onClick={handleGoBackHistory}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-saffron-text)] hover:underline"
              >
                ← Back to {historyStack[historyStack.length - 1].headword}
              </button>
            </div>
          )}

          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl font-bold"
                style={{
                  backgroundColor: selectedMeta.accentSoft,
                  color: selectedMeta.accentText,
                }}
              >
                {resolveIconEmoji(selectedItem.emoji, selectedTrack)}
              </span>
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                    {selectedItem.headword}
                  </h2>
                  {selectedItem.phonetic && (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {selectedItem.phonetic}
                    </span>
                  )}
                  {selectedItem.part_of_speech && (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium italic text-[var(--text-muted)]">
                      {selectedItem.part_of_speech}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: selectedMeta.accentSoft,
                      color: selectedMeta.accentText,
                    }}
                  >
                    {selectedMeta.label}
                  </span>
                  <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-muted)]">
                    Diff {selectedItem.difficulty}/5
                  </span>
                  {selectedItem.pyq_tags.slice(0, 2).map((tag, idx) => (
                    <span
                      key={`${tag.exam}-${tag.year}-${idx}`}
                      className="rounded-full bg-[var(--accent-saffron-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-saffron-text)]"
                    >
                      {tag.exam} {tag.year}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canSpeak && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Pronounce ${selectedItem.headword}`}
                  onClick={() => handleSpeak(selectedItem.headword)}
                >
                  🔊 Pronounce
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-pressed={isBookmarked}
                disabled={bookmarkMutation.isPending}
                onClick={() => bookmarkMutation.mutate(selectedItem.id)}
              >
                {isBookmarked ? "★ Saved" : "☆ Bookmark"}
              </Button>
              <Link
                to={`/library/${selectedItem.id}`}
                className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-saffron)]"
              >
                Open full entry →
              </Link>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close word card"
                className="inline-flex min-h-[36px] items-center rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                × Close
              </button>
            </div>
          </div>

          {/* Meaning & Hindi Gloss */}
          <div className="mt-4 grid gap-3 sm:grid-cols-[1.5fr_1fr]">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Meaning
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                {selectedItem.meaning}
              </p>
              {selectedItem.simple_explanation.trim() &&
                selectedItem.simple_explanation.trim() !== selectedItem.meaning.trim() && (
                  <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      In simple words:
                    </span>{" "}
                    {selectedItem.simple_explanation}
                  </p>
                )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Hindi Gloss
              </p>
              <p className="mt-1 text-base font-bold text-[var(--text-primary)]">
                {selectedItem.hindi_gloss.trim() || "—"}
              </p>
            </div>
          </div>

          {/* Interactive Synonyms & Antonyms Web */}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-mint-text)]">
                ≈ Synonyms ({cleanSynonyms.length})
              </p>
              {cleanSynonyms.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cleanSynonyms.map((syn) => (
                    <button
                      key={syn}
                      type="button"
                      title={`Look up "${syn}"`}
                      onClick={() => {
                        void handleTermPivot(syn);
                      }}
                      className="rounded-full bg-[var(--accent-mint-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-mint-text)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-mint)]"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  No standalone synonyms for this {selectedItem.item_type} entry.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-coral-text)]">
                ⇄ Antonyms ({cleanAntonyms.length})
              </p>
              {cleanAntonyms.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cleanAntonyms.map((ant) => (
                    <button
                      key={ant}
                      type="button"
                      title={`Look up "${ant}"`}
                      onClick={() => {
                        void handleTermPivot(ant);
                      }}
                      className="rounded-full bg-[var(--accent-coral-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-coral-text)] transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-coral)]"
                    >
                      {ant}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  No standalone antonyms for this {selectedItem.item_type} entry.
                </p>
              )}
            </div>
          </div>

          {/* Example Sentences & Memory Aids */}
          {(selectedExamples.length > 0 ||
            selectedItem.mnemonic.trim() ||
            selectedItem.usage_note.trim()) && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
              {selectedExamples.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Examples
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {selectedExamples.map((sent, idx) => (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-2 text-xs leading-relaxed text-[var(--text-primary)]"
                      >
                        <span>
                          <HighlightedExample
                            sentence={sent}
                            headword={selectedItem.headword}
                          />
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopySentence(sent, idx)}
                          className="shrink-0 rounded-md border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          {copiedSentenceIdx === idx ? "Copied" : "Copy"}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(selectedItem.mnemonic.trim() || selectedItem.usage_note.trim()) && (
                <div className="grid gap-2 border-t border-[var(--border-subtle)] pt-2.5 sm:grid-cols-2">
                  {selectedItem.mnemonic.trim() && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--accent-violet-text)]">
                        Memory hook:
                      </span>{" "}
                      {selectedItem.mnemonic}
                    </p>
                  )}
                  {selectedItem.usage_note.trim() && (
                    <p className="text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Usage note:
                      </span>{" "}
                      {selectedItem.usage_note}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </article>
      )}

      <AddWordModal
        open={addModalOpen}
        initialHeadword={debouncedQ || queryInput.trim()}
        onClose={() => setAddModalOpen(false)}
        onCreated={(created) => {
          handleSelectItem(created);
        }}
      />
    </section>
  );
}
