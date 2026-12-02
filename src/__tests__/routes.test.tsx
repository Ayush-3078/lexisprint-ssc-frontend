import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type { AuthPayload, PracticeHomeResponse, StudySummary } from "../api/types";
import { createAppQueryClient } from "../lib/queryClient";

function makeAuthPayload(onboardingCompleted: boolean): AuthPayload {
  return {
    user: {
      id: 1,
      email: "aarav@example.com",
      name: "Aarav",
      display_name: "Aarav",
      xp_total: 120,
      preferences: {
        target_exam: "tier2",
        daily_new_limit: 20,
        daily_review_limit: 100,
        desired_retention: 0.9,
        daily_goal_xp: 50,
        dark_mode: false,
        onboarding_completed: onboardingCompleted,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    },
    streak: { current: 5, longest: 9, last_study_date: "2026-12-01" },
  };
}

function renderWithRoute(initialPath: string) {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Route guards and Home", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redirects logged-out user from /dashboard to /login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            error: { code: "not_authenticated", message: "Not logged in", details: null },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    renderWithRoute("/dashboard");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /sign in to your account/i })).toBeInTheDocument();
    });
  });

  it("redirects authenticated user without onboarding from /dashboard to /onboarding", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(makeAuthPayload(false)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderWithRoute("/dashboard");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /personalise your daily habit/i })).toBeInTheDocument();
    });
  });

  it("redirects onboarded user from /login to /dashboard and renders Home overview", async () => {
    const summary: StudySummary = {
      due_count: 14,
      new_remaining_today: 18,
      reviewed_today: 7,
      total_learned: 120,
      streak: { current: 5, longest: 9, last_study_date: "2026-12-01" },
    };

    const practiceHome: PracticeHomeResponse = {
      display_name: "Aarav",
      xp_total: 120,
      level: {
        level: 1,
        xp_into_level: 20,
        xp_for_next_level: 150,
        next_level_threshold: 250,
        xp_to_next_level: 130,
      },
      daily_goal_xp: 50,
      today_xp: 35,
      goal_reached: false,
      streak: { current: 5, longest: 9, last_study_date: "2026-12-01" },
      week_activity: [
        { date: "2026-11-25", xp: 0, answered_count: 0 },
        { date: "2026-11-26", xp: 20, answered_count: 2 },
        { date: "2026-11-27", xp: 50, answered_count: 5 },
        { date: "2026-11-28", xp: 10, answered_count: 1 },
        { date: "2026-11-29", xp: 60, answered_count: 6 },
        { date: "2026-11-30", xp: 40, answered_count: 4 },
        { date: "2026-12-01", xp: 35, answered_count: 3 },
      ],
      tracks: [
        {
          track: "synonyms",
          label: "Synonyms",
          total_items: 100,
          seen_items: 25,
          mastered_items: 10,
          mistakes_count: 2,
          accuracy: 88,
          can_start: true,
          min_pool_message: "",
        },
        {
          track: "antonyms",
          label: "Antonyms",
          total_items: 100,
          seen_items: 10,
          mastered_items: 4,
          mistakes_count: 0,
          accuracy: 92,
          can_start: true,
          min_pool_message: "",
        },
        {
          track: "ows",
          label: "One-Word Substitutions",
          total_items: 6,
          seen_items: 2,
          mastered_items: 0,
          mistakes_count: 1,
          accuracy: 75,
          can_start: true,
          min_pool_message: "",
        },
        {
          track: "idioms",
          label: "Idioms & Phrases",
          total_items: 2,
          seen_items: 0,
          mastered_items: 0,
          mistakes_count: 0,
          accuracy: 0,
          can_start: false,
          min_pool_message: "Add at least 4 Idioms & Phrases to start this track.",
        },
      ],
      mistakes_total: 3,
      word_of_the_day: {
        id: 1,
        item_type: "synonym",
        headword: "Candid",
        meaning: "Truthful and straightforward; frank.",
        emoji: "💬",
        simple_explanation: "Saying what you honestly think without hiding it.",
        example_sentence: "She gave a candid answer during the interview.",
      },
      suggested_next_track: "synonyms",
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return new Response(JSON.stringify(makeAuthPayload(true)), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/study/summary/") {
          return new Response(JSON.stringify(summary), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/practice/home/") {
          return new Response(JSON.stringify(practiceHome), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("{}", { status: 404 });
      }),
    );

    renderWithRoute("/login");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /good (morning|afternoon|evening), aarav/i }),
      ).toBeInTheDocument();
    });

    // API level 1 displays as Level 2
    expect(screen.getByText("Level 2")).toBeInTheDocument();
    expect(screen.getByText("35 / 50 XP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /continue: synonyms/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /32 reviews due/i })).toBeInTheDocument();
    expect(screen.getByText(/only 6 words here yet/i)).toBeInTheDocument();
    expect(screen.getByText(/add at least 4 idioms/i)).toBeInTheDocument();
    expect(screen.getByText("Candid")).toBeInTheDocument();

    // Primary navigation is simplified to 4 clear destinations
    const primaryNav = screen.getByRole("navigation", { name: /Primary navigation/i });
    const navLinks = within(primaryNav).getAllByRole("link");
    expect(navLinks.map((el) => el.textContent)).toEqual([
      "Home",
      "Practice",
      "Word Vault",
      "Profile & Stats",
    ]);

    const mobileNav = screen.getByRole("navigation", { name: /Mobile navigation/i });
    const mobileLinks = within(mobileNav).getAllByRole("link");
    expect(mobileLinks).toHaveLength(4);
  });
});
