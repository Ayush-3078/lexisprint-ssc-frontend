import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type {
  AnalyticsOverview,
  AuthPayload,
  PracticeHomeResponse,
  QuizSessionInProgress,
  QuizSessionResult,
  StudyQueueResponse,
  StudySummary,
  VocabItemDetail,
  VocabLibraryResponse,
} from "../api/types";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { createAppQueryClient } from "../lib/queryClient";

const AUTH_USER: AuthPayload = {
  user: {
    id: 1,
    email: "aarav@example.com",
    name: "Aarav",
    display_name: "Aarav",
    xp_total: 50,
    preferences: {
      target_exam: "both",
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
  streak: { current: 3, longest: 5, last_study_date: "2026-12-01" },
};

const SUMMARY: StudySummary = {
  due_count: 2,
  new_remaining_today: 10,
  reviewed_today: 4,
  total_learned: 12,
  streak: { current: 3, longest: 5, last_study_date: "2026-12-01" },
};

const STUDY_QUEUE: StudyQueueResponse = {
  due_count: 1,
  new_remaining_today: 10,
  new_count: 1,
  streak: { current: 3, longest: 5, last_study_date: "2026-12-01" },
  cards: [
    {
      id: 10,
      item_type: "synonym",
      headword: "Obdurate",
      meaning: "Stubbornly refusing to change.",
      hindi_gloss: "ज़िद्दी",
      synonyms: ["adamant", "inflexible"],
      antonyms: ["compliant", "yielding"],
      example_sentence: "An obdurate decision.",
      mnemonic: "OB + DUR -> hard",
      difficulty: 3,
      pyq_tags: [{ exam: "SSC CGL", year: 2023, tier: "Tier-2", shift: "", asked_as: "antonym" }],
      is_bookmarked: false,
      is_new: true,
    },
  ],
};

const QUIZ_IN_PROGRESS: QuizSessionInProgress = {
  id: 77,
  preset_code: "tier1",
  preset_name: "Tier 1 English",
  mode: "mixed",
  status: "in_progress",
  question_count: 1,
  positive_mark: 2,
  negative_mark: 0.5,
  seconds_per_question: 36,
  started_at: new Date().toISOString(),
  deadline_at: new Date(Date.now() + 300_000).toISOString(),
  server_time: new Date().toISOString(),
  questions: [
    {
      id: 501,
      position: 1,
      question_type: "find_synonym",
      prompt: "Select the word most similar in meaning to Candid",
      options: ["Frank", "Shy", "Vague", "Harsh"],
      selected_index: null,
      time_spent_ms: 0,
    },
  ],
};

const QUIZ_RESULT: QuizSessionResult = {
  id: 88,
  preset_code: "tier1",
  preset_name: "Tier 1 English",
  mode: "mixed",
  status: "submitted",
  question_count: 1,
  positive_mark: 2,
  negative_mark: 0.5,
  seconds_per_question: 36,
  score: 2,
  max_score: 2,
  correct_count: 1,
  wrong_count: 0,
  skipped_count: 0,
  accuracy: 100,
  total_time_ms: 1500,
  requeued_count: 0,
  started_at: new Date().toISOString(),
  deadline_at: new Date().toISOString(),
  finished_at: new Date().toISOString(),
  server_time: new Date().toISOString(),
  questions: [
    {
      id: 601,
      position: 1,
      item_id: 10,
      headword: "Candid",
      question_type: "find_synonym",
      prompt: "Select the word most similar in meaning to Candid",
      options: ["Frank", "Shy", "Vague", "Harsh"],
      correct_index: 0,
      selected_index: 0,
      is_correct: true,
      time_spent_ms: 1500,
      explanation: "'Frank' is correct.",
      distractor_notes: {},
    },
  ],
};

const LIBRARY_RESP: VocabLibraryResponse = {
  count: 1,
  page: 1,
  page_size: 20,
  results: [
    {
      id: 10,
      item_type: "synonym",
      headword: "Obdurate",
      slug: "obdurate-synonym",
      phonetic: "",
      part_of_speech: "adj",
      meaning: "Stubbornly refusing to change.",
      simple_explanation: "Refusing to give in even when asked nicely.",
      hindi_gloss: "ज़िद्दी",
      synonyms: ["adamant"],
      antonyms: ["compliant"],
      example_sentence: "An obdurate stance.",
      example_sentences: ["An obdurate stance kept talks stalled."],
      mnemonic: "hard",
      usage_note: "",
      emoji: "🪨",
      difficulty: 3,
      pyq_tags: [],
      user_progress: {
        is_bookmarked: false,
        is_leech: false,
        state: 2,
        state_label: "Review",
        due: new Date().toISOString(),
        last_review: new Date().toISOString(),
        reps: 2,
        lapses: 1,
      },
    },
  ],
};

const ANALYTICS_DATA: AnalyticsOverview = {
  window_days: 30,
  totals: {
    total_reviews: 10,
    window_reviews: 10,
    total_study_days: 3,
    current_streak: 3,
    longest_streak: 5,
  },
  reviews_per_day: [
    { date: "2026-11-30", count: 4 },
    { date: "2026-12-01", count: 6 },
  ],
  study_days_calendar: [
    { date: "2026-11-30", count: 4 },
    { date: "2026-12-01", count: 6 },
  ],
  true_retention: {
    overall: 0.9,
    total_review_state_reviews: 5,
    by_item_type: [{ item_type: "synonym", retention: 0.9, total: 5 }],
  },
  reaction_ms: {
    overall_avg: 2800,
    overall_median: 2600,
    per_day: [
      { date: "2026-11-30", avg_ms: 3000, median_ms: 2800, count: 4 },
      { date: "2026-12-01", avg_ms: 2600, median_ms: 2400, count: 6 },
    ],
    per_item_type: [{ item_type: "synonym", avg_ms: 2800, median_ms: 2600, count: 10 }],
  },
  rating_distribution: [
    { rating: 1, label: "Again", count: 1 },
    { rating: 2, label: "Hard", count: 2 },
    { rating: 3, label: "Good", count: 5 },
    { rating: 4, label: "Easy", count: 2 },
  ],
  maturity: { new: 10, learning: 4, young: 4, mature: 2, total_active: 20 },
  due_forecast: [
    { date: "2026-12-01", due_count: 3 },
    { date: "2026-12-02", due_count: 5 },
  ],
  quiz_trend: [
    {
      session_id: 88,
      date: "2026-12-01",
      preset_code: "tier1",
      mode: "mixed",
      score: 16,
      max_score: 20,
      score_percentage: 80,
      accuracy: 80,
    },
  ],
  weakest_items: [
    {
      item_id: 10,
      headword: "Obdurate",
      item_type: "synonym",
      meaning: "Stubbornly refusing to change.",
      lapses: 3,
      is_leech: true,
      quiz_attempts: 2,
      quiz_accuracy: 50,
      reason: "Leech (3 lapses); 50.0% quiz accuracy (2 tries)",
    },
  ],
};

async function expectNoAxeViolations(container: HTMLElement) {
  // jsdom has no <canvas> / layout engine for computed color-contrast; contrast is verified in Chromium E2E
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations).toEqual([]);
}

function stubApi({ authenticated = true }: { authenticated?: boolean } = {}) {
  let itemDetail: VocabItemDetail = {
    ...LIBRARY_RESP.results[0],
    related_items: [],
  };

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/auth/me/") {
        if (!authenticated) {
          return new Response(
            JSON.stringify({ error: { code: "not_authenticated", message: "Auth required", details: null } }),
            { status: 401, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify(AUTH_USER), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/study/summary/") {
        return new Response(JSON.stringify(SUMMARY), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url === "/api/practice/home/") {
        const home: PracticeHomeResponse = {
          display_name: "Aarav",
          xp_total: 50,
          level: {
            level: 0,
            xp_into_level: 50,
            xp_for_next_level: 100,
            next_level_threshold: 100,
            xp_to_next_level: 50,
          },
          daily_goal_xp: 50,
          today_xp: 20,
          goal_reached: false,
          streak: { current: 3, longest: 5, last_study_date: "2026-12-01" },
          week_activity: [{ date: "2026-12-01", xp: 20, answered_count: 2 }],
          tracks: [
            {
              track: "synonyms",
              label: "Synonyms",
              total_items: 20,
              seen_items: 5,
              mastered_items: 2,
              mistakes_count: 0,
              accuracy: 90,
              can_start: true,
              min_pool_message: "",
            },
          ],
          mistakes_total: 0,
          word_of_the_day: null,
          suggested_next_track: "synonyms",
        };
        return new Response(JSON.stringify(home), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.startsWith("/api/study/queue/")) {
        return new Response(JSON.stringify(STUDY_QUEUE), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url === "/api/quiz/77/") {
        return new Response(JSON.stringify(QUIZ_IN_PROGRESS), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url === "/api/quiz/88/") {
        return new Response(JSON.stringify(QUIZ_RESULT), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.startsWith("/api/vocab/items/10/") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(itemDetail), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.startsWith("/api/vocab/items/")) {
        return new Response(JSON.stringify(LIBRARY_RESP), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.startsWith("/api/analytics/overview/")) {
        return new Response(JSON.stringify(ANALYTICS_DATA), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url === "/api/study/items/10/reset/" && init?.method === "POST") {
        itemDetail = { ...itemDetail, user_progress: null };
        return new Response(JSON.stringify({ item_id: 10, reset: true, user_progress: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/auth/preferences/" && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        return new Response(
          JSON.stringify({ preferences: { ...AUTH_USER.user.preferences, ...body } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 404 });
    }),
  );
}

describe("Accessibility (axe-core), Analytics, Settings, Reset, and ErrorBoundary", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("passes axe checks on login, dashboard, study (front & back), quiz take, result, library, analytics, settings", async () => {
    stubApi({ authenticated: false });
    const loginView = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/login"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("heading", { name: /Sign in/i });
    await expectNoAxeViolations(loginView.container);
    loginView.unmount();

    stubApi({ authenticated: true });
    const protectedRoutes = [
      { path: "/dashboard", waitText: /Good (morning|afternoon|evening), Aarav/i },
      { path: "/quiz/77", waitText: /Select the word most similar/i },
      { path: "/quiz/88/result", waitText: /Tier 1 English — Results/i },
      { path: "/library", waitText: /Vocabulary & Idioms Library/i },
      { path: "/analytics", waitText: /12-Week Study Heatmap/i },
      { path: "/settings", waitText: /Settings & Data Portability/i },
    ];

    for (const route of protectedRoutes) {
      const view = render(
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter initialEntries={[route.path]}>
            <AppRoutes />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      await screen.findByText(route.waitText);
      await expectNoAxeViolations(view.container);
      view.unmount();
    }

    // Study front AND back
    const studyView = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/study"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText("Obdurate");
    await expectNoAxeViolations(studyView.container);

    fireEvent.click(screen.getByRole("button", { name: /Show answer/i }));
    await screen.findByText(/Mnemonic Hook/i);
    await expectNoAxeViolations(studyView.container);
    studyView.unmount();
  }, 20000);

  it("updates retention settings, resets one item with confirm dialog, and renders ErrorBoundary fallback", async () => {
    stubApi({ authenticated: true });

    // Settings update flow
    const settingsView = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/settings"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const retentionInput = await screen.findByLabelText(/Desired retention numeric value/i);
    fireEvent.change(retentionInput, { target: { value: "0.94" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Preferences/i }));
    await screen.findByText(/Settings saved/i);
    settingsView.unmount();

    // Library detail reset confirm dialog
    const detailView = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/library/10"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const resetBtn = await screen.findByRole("button", { name: /Reset progress/i });
    fireEvent.click(resetBtn);
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /Confirm Reset/i }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Reset progress/i })).not.toBeInTheDocument();
    });
    detailView.unmount();

    // ErrorBoundary fallback
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    function Bomb(): never {
      throw new Error("Boom test crash");
    }
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Boom test crash/i)).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
