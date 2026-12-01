import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type {
  AnalyticsOverview,
  AuthPayload,
  LeechListResponse,
  PracticeAnswerResponse,
  PracticeHomeResponse,
  PracticeMistakeListResponse,
  PracticeQuestionPrompt,
} from "../api/types";
import { createAppQueryClient } from "../lib/queryClient";

function makeAuth(darkMode = false, onboardingCompleted = true): AuthPayload {
  return {
    user: {
      id: 7,
      email: "learner@example.com",
      name: "Meera",
      display_name: "Meera",
      xp_total: 120,
      preferences: {
        target_exam: "both",
        daily_new_limit: 20,
        daily_review_limit: 100,
        desired_retention: 0.9,
        daily_goal_xp: 50,
        dark_mode: darkMode,
        onboarding_completed: onboardingCompleted,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    },
    streak: { current: 4, longest: 6, last_study_date: "2026-12-01" },
  };
}

const HOME_DATA: PracticeHomeResponse = {
  display_name: "Meera",
  xp_total: 120,
  level: {
    level: 1,
    xp_into_level: 20,
    xp_for_next_level: 150,
    next_level_threshold: 250,
    xp_to_next_level: 130,
  },
  daily_goal_xp: 50,
  today_xp: 20,
  goal_reached: false,
  streak: { current: 4, longest: 6, last_study_date: "2026-12-01" },
  week_activity: [{ date: "2026-12-01", xp: 20, answered_count: 2 }],
  tracks: [
    {
      track: "synonyms",
      label: "Synonyms",
      total_items: 100,
      seen_items: 12,
      mastered_items: 5,
      mistakes_count: 1,
      accuracy: 85,
      can_start: true,
      min_pool_message: "",
    },
    {
      track: "ows",
      label: "One-Word Substitutions",
      total_items: 6,
      seen_items: 2,
      mastered_items: 1,
      mistakes_count: 0,
      accuracy: 90,
      can_start: true,
      min_pool_message: "",
    },
  ],
  mistakes_total: 1,
  word_of_the_day: {
    id: 10,
    item_type: "synonym",
    headword: "Candid",
    meaning: "Honest and frank",
    emoji: "💬",
    simple_explanation: "Saying exactly what you mean.",
    example_sentence: "She gave a candid answer.",
  },
  suggested_next_track: "synonyms",
};

const QUESTIONS_BATCH_1: PracticeQuestionPrompt[] = [
  {
    id: 901,
    item_id: 11,
    track: "synonyms",
    question_type: "find_synonym",
    prompt: "Pick the synonym of Erroneous",
    options: ["False", "Proper", "Steady", "Calm"],
    emoji: "❌",
    in_mistake_bank: false,
  },
  {
    id: 902,
    item_id: 12,
    track: "synonyms",
    question_type: "find_synonym",
    prompt: "Pick the synonym of Massive",
    options: ["Tiny", "Huge", "Weak", "Brief"],
    emoji: "🏔️",
    in_mistake_bank: false,
  },
  {
    id: 903,
    item_id: 13,
    track: "synonyms",
    question_type: "fill_blank",
    prompt: 'Complete the sentence:\n"She gave a _____ reply during the interview."',
    options: ["Candid", "Secret", "Shy", "Late"],
    emoji: "",
    in_mistake_bank: true,
  },
  {
    id: 904,
    item_id: 14,
    track: "synonyms",
    question_type: "odd_one_out",
    prompt: "Spot the odd one out (does not match Obliterate)",
    options: ["Erase", "Destroy", "Annihilate", "Create"],
    emoji: "",
    in_mistake_bank: false,
  },
];

const QUESTIONS_BATCH_2: PracticeQuestionPrompt[] = [
  {
    id: 905,
    item_id: 15,
    track: "synonyms",
    question_type: "find_synonym",
    prompt: "Pick the synonym of Frugal",
    options: ["Thrifty", "Wasteful", "Loud", "Angry"],
    emoji: "",
    in_mistake_bank: false,
  },
];

const MISTAKES_RESP: PracticeMistakeListResponse = {
  count: 1,
  page: 1,
  page_size: 25,
  results: [
    {
      item_id: 13,
      track: "synonyms",
      headword: "Candid",
      item_type: "synonym",
      emoji: "💬",
      meaning: "Truthful and frank",
      simple_explanation: "Saying what you honestly think.",
      wrong_count: 2,
      correct_streak: 1,
      mastery_level: 1,
      last_wrong_at: "2026-12-01T10:00:00Z",
    },
  ],
};

const ANALYTICS_RESP: AnalyticsOverview = {
  window_days: 30,
  totals: {
    total_reviews: 0,
    window_reviews: 0,
    total_study_days: 0,
    current_streak: 4,
    longest_streak: 6,
  },
  reviews_per_day: [],
  study_days_calendar: [],
  true_retention: { overall: null, total_review_state_reviews: 0, by_item_type: [] },
  reaction_ms: { overall_avg: null, overall_median: null, per_day: [], per_item_type: [] },
  rating_distribution: [],
  maturity: { new: 0, learning: 0, young: 0, mature: 0, total_active: 0 },
  due_forecast: [],
  quiz_trend: [],
  weakest_items: [],
};

const LEECHES_RESP: LeechListResponse = { count: 0, results: [] };

async function expectNoAxe(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations).toEqual([]);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("PracticeSessionPage prefetch, combo, feedback, retry, and a11y", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads questions, handles keyboard answers + transient 503 retry, updates combo, prefetches with exclude_ids, shows FeedbackSheet, and finishes to recap", async () => {
    const nextCalls: Array<{ exclude_ids?: number[]; variety?: boolean }> = [];
    let answerAttempt = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return jsonResponse(makeAuth());
        }
        if (url === "/api/practice/home/") {
          return jsonResponse(HOME_DATA);
        }
        if (url === "/api/practice/tracks/") {
          return jsonResponse({ tracks: HOME_DATA.tracks });
        }
        if (url === "/api/practice/next/" && init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as {
            exclude_ids?: number[];
            variety?: boolean;
          };
          nextCalls.push(body);
          const batch = nextCalls.length === 1 ? QUESTIONS_BATCH_1 : QUESTIONS_BATCH_2;
          return jsonResponse({ track: "synonyms", questions: batch });
        }
        if (url === "/api/practice/answer/" && init?.method === "POST") {
          answerAttempt += 1;
          // Transient 503 on very first answer submit to test backoff retry
          if (answerAttempt === 1) {
            return jsonResponse({ error: { code: "unavailable", message: "retry" } }, 503);
          }
          const body = JSON.parse(String(init.body)) as {
            question_id: number;
            selected_index: number;
          };
          const isWrong = body.question_id === 902;
          const resp: PracticeAnswerResponse = {
            question_id: body.question_id,
            already_answered: false,
            correct: !isWrong,
            correct_index: isWrong ? 1 : 0,
            selected_index: body.selected_index,
            feedback: {
              item_id: body.question_id === 901 ? 11 : 12,
              headword: body.question_id === 901 ? "Erroneous" : "Massive",
              emoji: "⚡",
              meaning: isWrong ? "Very large" : "Wrong or incorrect",
              simple_explanation: "",
              hindi_gloss: isWrong ? "विशाल" : "गलत",
              example_sentences: ["A massive hill rose ahead."],
              mnemonic: "Mass = huge",
              usage_note: "",
              synonyms: ["Huge"],
              antonyms: ["Tiny"],
              distractor_explanation: isWrong
                ? "Tiny means the exact opposite of Massive."
                : "",
            },
            xp_gained: isWrong ? 2 : 12,
            xp_total: 132,
            level: {
              level: 1,
              xp_into_level: 32,
              xp_for_next_level: 150,
              next_level_threshold: 250,
              xp_to_next_level: 118,
            },
            level_up: !isWrong && body.question_id === 901,
            today_xp: 50,
            goal_just_reached: !isWrong && body.question_id === 901,
            mastery_level_before: 0,
            mastery_level_after: isWrong ? 0 : 1,
            in_mistake_bank_after: isWrong,
            streak: { current: 4, longest: 6, last_study_date: "2026-12-01" },
          };
          return jsonResponse(resp);
        }
        return jsonResponse({}, 404);
      }),
    );

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/practice/synonyms"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText("Pick the synonym of Erroneous");
    expect(nextCalls[0].variety).toBe(true);

    // Sound mute toggle flips aria-pressed
    const soundBtn = screen.getByRole("button", { name: /Mute practice sound effects/i });
    expect(soundBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(soundBtn);
    expect(
      screen.getByRole("button", { name: /Enable practice sound effects/i }),
    ).toHaveAttribute("aria-pressed", "false");

    // Keyboard pick '1' triggers transient 503 then auto-recovers
    fireEvent.keyDown(window, { key: "1" });
    await screen.findByText(/Spot on!/i);
    expect(screen.getByText(/Level up! You reached Level 2!/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily XP goal complete/i)).toBeInTheDocument();
    expect(screen.getByText("1x")).toBeInTheDocument();

    // Enter advances to Question 2 (#902 Massive)
    fireEvent.keyDown(window, { key: "Enter" });
    await screen.findByText("Pick the synonym of Massive");

    // Answer wrong (index 0 = "Tiny") -> opens Why not "Tiny"? + Mistake Bank badge + resets combo
    fireEvent.keyDown(window, { key: "1" });
    await screen.findByText(/Why not "Tiny"\?/i);
    expect(screen.getByText(/Tiny means the exact opposite/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Added to Mistake Bank/i).length).toBeGreaterThan(0);

    // Trigger prefetch (<= 2 left happens after moving to index 1 when length 4 -> remaining 2!)
    await waitFor(() => {
      expect(nextCalls.length).toBeGreaterThanOrEqual(2);
    });
    expect(nextCalls[1].exclude_ids).toEqual([11, 12, 13, 14]);

    // Advance to Q3 (fill_blank context question) & Q4 (odd_one_out)
    fireEvent.keyDown(window, { key: "Enter" });
    await screen.findByText("Fill in the blank");
    expect(screen.getByText("_____")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "1" });
    await screen.findByText(/Spot on!/i);
    fireEvent.keyDown(window, { key: "Enter" });
    await screen.findByText("Odd one out");
    expect(
      screen.getByText(/Spot the odd one out \(does not match Obliterate\)/i),
    ).toBeInTheDocument();

    // Esc opens Finish confirmation dialog -> confirm ends to Recap screen
    fireEvent.keyDown(window, { key: "Escape" });
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /Finish & see recap/i }));
    await screen.findByText(/Synonyms Recap/i);
    expect(screen.getByText("+26")).toBeInTheDocument();
  });

  it("passes axe-core checks on all new screens in both light and dark modes", async () => {
    for (const darkMode of [false, true]) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me/") {
            return jsonResponse(makeAuth(darkMode, true));
          }
          if (url === "/api/practice/home/") {
            return jsonResponse(HOME_DATA);
          }
          if (url === "/api/study/summary/") {
            return jsonResponse({
              due_count: 3,
              new_remaining_today: 5,
              reviewed_today: 2,
              total_learned: 20,
              streak: HOME_DATA.streak,
            });
          }
          if (url === "/api/practice/tracks/") {
            return jsonResponse({ tracks: HOME_DATA.tracks });
          }
          if (url === "/api/practice/next/" && init?.method === "POST") {
            return jsonResponse({ track: "synonyms", questions: QUESTIONS_BATCH_1 });
          }
          if (url.startsWith("/api/practice/mistakes/")) {
            return jsonResponse(MISTAKES_RESP);
          }
          if (url.startsWith("/api/analytics/overview/")) {
            return jsonResponse(ANALYTICS_RESP);
          }
          if (url === "/api/study/leeches/") {
            return jsonResponse(LEECHES_RESP);
          }
          return jsonResponse({}, 404);
        }),
      );

      const routes = [
        { path: "/dashboard", waitForText: /Good (morning|afternoon|evening), Meera/i },
        { path: "/practice", waitForText: /Choose your sprint track/i },
        { path: "/practice/synonyms", waitForText: /Pick the synonym of Erroneous/i },
        { path: "/practice/mistakes", waitForText: /Mistake Bank/i },
        { path: "/progress", waitForText: /Your Progress & Recovery/i },
      ];

      for (const r of routes) {
        const view = render(
          <QueryClientProvider client={createAppQueryClient()}>
            <MemoryRouter initialEntries={[r.path]}>
              <AppRoutes />
            </MemoryRouter>
          </QueryClientProvider>,
        );
        await screen.findByText(r.waitForText);
        await expectNoAxe(view.container);
        view.unmount();
      }
    }
  }, 25000);

  it("renders Daily Mix CTA + streak freezes on Home and supports /practice/daily?list=5", async () => {
    const nextPayloads: Array<{ track?: string; list_id?: number | null }> = [];
    const homeWithFreezes: PracticeHomeResponse = {
      ...HOME_DATA,
      streak: { current: 7, longest: 7, last_study_date: "2026-12-01", freezes: 2 },
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/auth/me/") return jsonResponse(makeAuth());
        if (url === "/api/practice/home/") return jsonResponse(homeWithFreezes);
        if (url === "/api/study/summary/") {
          return jsonResponse({
            due_count: 1,
            new_remaining_today: 2,
            reviewed_today: 0,
            total_learned: 5,
            streak: homeWithFreezes.streak,
          });
        }
        if (url === "/api/practice/tracks/") {
          return jsonResponse({ tracks: HOME_DATA.tracks });
        }
        if (url === "/api/practice/next/" && init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as {
            track?: string;
            list_id?: number | null;
          };
          nextPayloads.push(body);
          return jsonResponse({
            track: body.track ?? "daily",
            questions: QUESTIONS_BATCH_1,
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    const homeView = render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText(/Start Daily Mix/i);
    expect(screen.getByText(/2 freezes/i)).toBeInTheDocument();
    homeView.unmount();

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/practice/daily?list=5"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText("Pick the synonym of Erroneous");
    expect(nextPayloads[0]).toMatchObject({ track: "daily", list_id: 5 });
    expect(screen.getByText("Daily Mix")).toBeInTheDocument();
    expect(screen.getByText("Custom List")).toBeInTheDocument();
  });
});
