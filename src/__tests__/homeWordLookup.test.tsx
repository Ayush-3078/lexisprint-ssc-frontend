import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type {
  AuthPayload,
  PracticeHomeResponse,
  StudySummary,
  VocabLibraryItem,
} from "../api/types";
import { createAppQueryClient } from "../lib/queryClient";

const AUTH_USER: AuthPayload = {
  user: {
    id: 1,
    email: "aarav@example.com",
    name: "Aarav",
    display_name: "Aarav",
    xp_total: 80,
    preferences: {
      target_exam: "tier2",
      daily_new_limit: 20,
      daily_review_limit: 100,
      desired_retention: 0.9,
      daily_goal_xp: 50,
      dark_mode: false,
      onboarding_completed: true,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
  },
  streak: { current: 1, longest: 1, last_study_date: "2026-12-01" },
};

const PRACTICE_HOME: PracticeHomeResponse = {
  display_name: "Aarav",
  xp_total: 80,
  level: {
    level: 1,
    xp_into_level: 80,
    xp_for_next_level: 100,
    next_level_threshold: 100,
    xp_to_next_level: 20,
  },
  daily_goal_xp: 50,
  today_xp: 0,
  goal_reached: false,
  streak: { current: 1, longest: 1, last_study_date: "2026-12-01" },
  week_activity: [{ date: "2026-12-01", xp: 0, answered_count: 0 }],
  tracks: [
    {
      track: "synonyms",
      label: "Synonyms",
      total_items: 105,
      seen_items: 2,
      mastered_items: 0,
      accuracy: null,
      mistakes_count: 0,
      can_start: true,
      min_pool_message: "",
    },
  ],
  suggested_next_track: "synonyms",
  mistakes_total: 0,
  word_of_the_day: null,
};

const STUDY_SUMMARY: StudySummary = {
  due_count: 10,
  new_remaining_today: 10,
  reviewed_today: 0,
  total_learned: 5,
  streak: { current: 1, longest: 1, last_study_date: "2026-12-01" },
};

const OBDURATE: VocabLibraryItem = {
  id: 21,
  item_type: "synonym",
  headword: "Obdurate",
  slug: "obdurate-synonym",
  phonetic: "/ˈɒb.djʊ.rət/",
  part_of_speech: "adjective",
  meaning: "Stubbornly refusing to change one's opinion or course of action.",
  simple_explanation: "Very stubborn and unmoved by persuasion.",
  hindi_gloss: "ज़िद्दी / हठी",
  synonyms: ["adamant", "inflexible", "unyielding"],
  antonyms: ["compliant", "yielding"],
  example_sentence: "The obdurate official refused every compromise.",
  example_sentences: ["The obdurate official refused every compromise."],
  mnemonic: "Ob-durate: hard (dur) against persuasion.",
  usage_note: "Used in formal editorial writing.",
  emoji: "",
  difficulty: 3,
  pyq_tags: [{ exam: "SSC CGL", year: 2023, tier: "Tier-2", shift: "", asked_as: "" }],
  user_progress: null,
};

const ADAMANT: VocabLibraryItem = {
  id: 42,
  item_type: "synonym",
  headword: "Adamant",
  slug: "adamant-synonym",
  phonetic: "/ˈæd.ə.mənt/",
  part_of_speech: "adjective",
  meaning: "Refusing to be persuaded or to change one's mind.",
  simple_explanation: "Completely firm and unwilling to give in.",
  hindi_gloss: "अटल / अडिग",
  synonyms: ["obdurate", "resolute"],
  antonyms: ["flexible", "yielding"],
  example_sentence: "She was adamant about finishing on time.",
  example_sentences: ["She was adamant about finishing on time."],
  mnemonic: "Adamant like diamond: impossible to bend.",
  usage_note: "Often followed by 'about' or 'that'.",
  emoji: "",
  difficulty: 2,
  pyq_tags: [],
  user_progress: null,
};

describe("HomePage Quick Word Lookup", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("debounces search, shows match badges, opens Quick Word Card, pivots on synonym chips, and bookmarks", async () => {
    const signals: Array<{ url: string; aborted: boolean }> = [];
    let isSaved = false;

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return Promise.resolve(
            new Response(JSON.stringify(AUTH_USER), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url === "/api/practice/home/") {
          return Promise.resolve(
            new Response(JSON.stringify(PRACTICE_HOME), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url === "/api/study/summary/") {
          return Promise.resolve(
            new Response(JSON.stringify(STUDY_SUMMARY), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url.startsWith("/api/vocab/items/")) {
          const tracker = { url, aborted: false };
          signals.push(tracker);
          if (url.includes("q=obd&")) {
            return new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                tracker.aborted = true;
                reject(new DOMException("Aborted", "AbortError"));
              });
            });
          }
          if (url.includes("q=adamant")) {
            return Promise.resolve(
              new Response(
                JSON.stringify({ count: 2, page: 1, page_size: 8, results: [ADAMANT, OBDURATE] }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              ),
            );
          }
          if (url.includes("q=obdurate")) {
            return Promise.resolve(
              new Response(
                JSON.stringify({ count: 1, page: 1, page_size: 8, results: [OBDURATE] }),
                { status: 200, headers: { "Content-Type": "application/json" } },
              ),
            );
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({ count: 0, page: 1, page_size: 8, results: [] }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        if (url === `/api/study/items/${OBDURATE.id}/bookmark/`) {
          isSaved = !isSaved;
          return Promise.resolve(
            new Response(JSON.stringify({ is_bookmarked: isSaved }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      }),
    );

    const qc = createAppQueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = await screen.findByRole("combobox", {
      name: /quick dictionary/i,
    });
    vi.useFakeTimers({ shouldAdvanceTime: true });

    // Rapid typing cancels in-flight "obd" request
    await act(async () => {
      fireEvent.change(input, { target: { value: "obd" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(220);
    });
    await act(async () => {
      fireEvent.change(input, { target: { value: "obdurate" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(220);
    });

    expect(signals.some((s) => s.url.includes("q=obd&") && s.aborted)).toBe(true);

    // Dropdown shows Exact word badge
    const option = await screen.findByRole("option");
    expect(option).toHaveTextContent("Obdurate");
    expect(option).toHaveTextContent("Exact word");

    // Accessibility check while dropdown is open
    const a11yDropdown = await axe.run(container);
    expect(a11yDropdown.violations).toEqual([]);

    // Keyboard select via ArrowDown + Enter
    await act(async () => {
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Enter" });
    });

    const card = await screen.findByRole("article", { name: /word card for obdurate/i });
    expect(card).toHaveTextContent("Stubbornly refusing to change one's opinion");
    expect(card).toHaveTextContent("ज़िद्दी / हठी");
    expect(card).toHaveTextContent("SSC CGL 2023");

    // Bookmark toggle inside card
    const bmBtn = screen.getByRole("button", { name: /bookmark/i });
    await act(async () => {
      fireEvent.click(bmBtn);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /saved/i })).toBeInTheDocument();
    });

    // Click synonym chip "adamant" -> pivots directly to Adamant card & shows Back breadcrumb
    const adamantChip = screen.getByRole("button", { name: "adamant" });
    await act(async () => {
      fireEvent.click(adamantChip);
    });
    await waitFor(() => {
      expect(screen.getByRole("article", { name: /word card for adamant/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /back to obdurate/i })).toBeInTheDocument();
  });

  it("offers prefilled AddWordModal when searched word is missing from Vault", async () => {
    const CREATED_ITEM: VocabLibraryItem = {
      id: 999,
      item_type: "synonym",
      headword: "Serendipity",
      slug: "serendipity-synonym",
      phonetic: "",
      part_of_speech: "noun",
      meaning: "Finding good things without looking for them.",
      simple_explanation: "Lucky accidental discovery.",
      hindi_gloss: "सौभाग्य",
      synonyms: ["fluke", "fortune"],
      antonyms: ["misfortune"],
      example_sentence: "Meeting her mentor was pure serendipity.",
      example_sentences: ["Meeting her mentor was pure serendipity."],
      mnemonic: "",
      usage_note: "",
      emoji: "",
      difficulty: 3,
      pyq_tags: [],
      user_progress: null,
    };

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return Promise.resolve(
            new Response(JSON.stringify(AUTH_USER), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url === "/api/practice/home/") {
          return Promise.resolve(
            new Response(JSON.stringify(PRACTICE_HOME), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url === "/api/study/summary/") {
          return Promise.resolve(
            new Response(JSON.stringify(STUDY_SUMMARY), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url === "/api/vocab/items/" && init?.method === "POST") {
          return Promise.resolve(
            new Response(JSON.stringify(CREATED_ITEM), {
              status: 201,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        if (url.startsWith("/api/vocab/items/")) {
          return Promise.resolve(
            new Response(JSON.stringify({ count: 0, page: 1, page_size: 8, results: [] }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          );
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      }),
    );

    const qc = createAppQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const input = await screen.findByRole("combobox", { name: /quick dictionary/i });
    vi.useFakeTimers({ shouldAdvanceTime: true });

    await act(async () => {
      fireEvent.change(input, { target: { value: "Serendipity" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(220);
    });

    const addBtn = await screen.findByRole("button", { name: /\+ add .*serendipity.* to word vault/i });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Modal input is prefilled with "Serendipity"
    const modalHeadwordInput = await screen.findByLabelText(/word or phrase/i);
    expect(modalHeadwordInput).toHaveValue("Serendipity");

    // Fill meaning + example sentence and save
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/^meaning/i), {
        target: { value: "Finding good things without looking for them." },
      });
      fireEvent.change(screen.getByLabelText(/example sentences/i), {
        target: { value: "Meeting her mentor was pure serendipity." },
      });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /save word/i }));
    });

    await waitFor(() => {
      expect(screen.getByRole("article", { name: /word card for serendipity/i })).toBeInTheDocument();
    });
  });
});
