import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type { AuthPayload, StudyQueueResponse } from "../api/types";
import { createAppQueryClient } from "../lib/queryClient";

const AUTH_USER: AuthPayload = {
  user: {
    id: 1,
    email: "aarav@example.com",
    name: "Aarav",
    display_name: "Aarav",
    xp_total: 0,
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

const TWO_CARD_QUEUE: StudyQueueResponse = {
  due_count: 1,
  new_remaining_today: 19,
  new_count: 1,
  streak: { current: 3, longest: 5, last_study_date: "2026-12-01" },
  cards: [
    {
      id: 101,
      item_type: "antonym",
      headword: "Ephemeral",
      meaning: "Lasting for a very short time.",
      hindi_gloss: "क्षणिक",
      synonyms: ["transient", "fleeting"],
      antonyms: ["perpetual", "permanent"],
      example_sentence: "Morning dew is ephemeral.",
      mnemonic: "Ephemeral fades fast.",
      difficulty: 2,
      pyq_tags: [{ exam: "SSC CGL", year: 2023, tier: "Tier-1", shift: "", asked_as: "" }],
      is_bookmarked: false,
      is_new: false,
    },
    {
      id: 102,
      item_type: "idiom",
      headword: "Bite the bullet",
      meaning: "Face a difficult situation with courage.",
      hindi_gloss: "",
      synonyms: [],
      antonyms: [],
      example_sentence: "We had to bite the bullet.",
      mnemonic: "",
      difficulty: 1,
      pyq_tags: [],
      is_bookmarked: false,
      is_new: true,
    },
  ],
};

function renderStudyApp() {
  const queryClient = createAppQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/study"]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StudyPage flashcard player", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supports Space reveal, 1-4 rating only after reveal, ignores key repeat, and reaches summary", async () => {
    const reviewBodies: Array<{ item_id: number; rating: number; reaction_ms: number }> = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return new Response(JSON.stringify(AUTH_USER), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.startsWith("/api/study/queue/")) {
          return new Response(JSON.stringify(TWO_CARD_QUEUE), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/study/review/") {
          const body = JSON.parse(String(init?.body));
          reviewBodies.push(body);
          return new Response(
            JSON.stringify({
              item_id: body.item_id,
              due: "2026-12-02T10:00:00Z",
              scheduled_days: 1,
              state: 2,
              state_label: "Review",
              speed_gate_applied: false,
              is_leech: false,
              lapses: 0,
              reps: 2,
              streak: { current: 4, longest: 5, last_study_date: "2026-12-01" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    renderStudyApp();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ephemeral" })).toBeInTheDocument();
    });

    // Pressing '3' on FRONT must do nothing (still on Ephemeral front)
    fireEvent.keyDown(window, { key: "3" });
    expect(screen.getByRole("button", { name: /show answer/i })).toBeInTheDocument();

    // Repeated Space keydown must be ignored
    fireEvent.keyDown(window, { key: " ", repeat: true });
    expect(screen.getByRole("button", { name: /show answer/i })).toBeInTheDocument();

    // Valid Space reveals back; Antonyms shown before Synonyms for antonym cards
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByText("Lasting for a very short time.")).toBeInTheDocument();
    const headings = screen.getAllByText(/^(Antonyms|Synonyms)$/);
    expect(headings.map((el) => el.textContent)).toEqual(["Antonyms", "Synonyms"]);

    // Repeated '3' keydown must be ignored; real '3' rates and moves to Card 2
    fireEvent.keyDown(window, { key: "3", repeat: true });
    expect(screen.getByRole("heading", { name: "Ephemeral" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "3" });
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Bite the bullet" })).toBeInTheDocument();
    });

    // Reveal Card 2 and rate Easy (4) -> reaches Summary
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "4" });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /session complete/i })).toBeInTheDocument();
    });
    expect(reviewBodies).toHaveLength(2);
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText(/4d/)).toBeInTheDocument();
  });

  it("marks Easy as 'counts as Good' when >10s, opens Esc dialog, and retries failed POST", async () => {
    const user = userEvent.setup();
    let nowMs = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => nowMs);

    let failFirstReview = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/me/") {
          return new Response(JSON.stringify(AUTH_USER), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.startsWith("/api/study/queue/")) {
          return new Response(JSON.stringify(TWO_CARD_QUEUE), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/study/review/") {
          if (failFirstReview) {
            failFirstReview = false;
            return new Response(
              JSON.stringify({
                error: { code: "server_error", message: "Temporary DB hiccup", details: null },
              }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              item_id: 101,
              due: "2026-12-02T10:00:00Z",
              scheduled_days: 1,
              state: 2,
              state_label: "Review",
              speed_gate_applied: true,
              is_leech: false,
              lapses: 0,
              reps: 2,
              streak: { current: 4, longest: 5, last_study_date: "2026-12-01" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    renderStudyApp();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Ephemeral" })).toBeInTheDocument();
    });

    // Advance clock > 10s before reveal
    nowMs += 11500;
    fireEvent.keyDown(window, { key: " " });

    expect(screen.getByText(/slow recall: easy will count as good/i)).toBeInTheDocument();
    expect(screen.getByText(/counts as good/i)).toBeInTheDocument();

    // Rate Easy (4) -> POST fails first time -> advances optimistically and shows retry banner
    fireEvent.keyDown(window, { key: "4" });

    await waitFor(() => {
      expect(screen.getByText(/1 review not saved/i)).toBeInTheDocument();
    });

    // Retry button flushes pending review cleanly
    await user.click(screen.getByRole("button", { name: /^retry$/i }));
    await waitFor(() => {
      expect(screen.queryByText(/1 review not saved/i)).not.toBeInTheDocument();
    });

    // Esc opens End session? confirm dialog
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/end session\?/i)).toBeInTheDocument();
  });
});
