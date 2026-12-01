import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type { AuthPayload, QuizSessionInProgress, QuizSessionResult } from "../api/types";
import { computeRemainingMs, computeServerOffsetMs } from "../features/quiz/quizTimer";
import { createAppQueryClient } from "../lib/queryClient";

const AUTH_USER: AuthPayload = {
  user: {
    id: 1,
    email: "aarav@example.com",
    name: "Aarav",
    display_name: "Aarav",
    xp_total: 0,
    preferences: {
      target_exam: "tier1",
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
  streak: { current: 2, longest: 4, last_study_date: "2026-12-01" },
};

describe("QuizTimer, QuizTakePage, and QuizResultPage", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("derives countdown from deadline_at across remounts, handles answer keys, and auto-submits on expiry", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const baseNow = new Date("2026-12-01T10:00:00.000Z").getTime();
    vi.setSystemTime(baseNow);

    // Verify pure timer survives across time advances (remount)
    const serverOffset = computeServerOffsetMs("2026-12-01T10:00:00.000Z", baseNow);
    const deadlineIso = "2026-12-01T10:00:10.000Z"; // 10s left
    expect(computeRemainingMs(deadlineIso, serverOffset, baseNow)).toBe(10_000);
    expect(computeRemainingMs(deadlineIso, serverOffset, baseNow + 4000)).toBe(6_000);

    const answerCalls: Array<{ question_id: number; selected_index: number | null }> = [];
    let submitCalled = false;

    const inProgressPayload = (): QuizSessionInProgress => ({
      id: 77,
      preset_code: "tier1",
      preset_name: "Tier 1 English",
      mode: "mixed",
      status: "in_progress",
      question_count: 2,
      positive_mark: 2,
      negative_mark: 0.5,
      seconds_per_question: 5,
      started_at: "2026-12-01T10:00:00.000Z",
      deadline_at: deadlineIso,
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
        {
          id: 502,
          position: 2,
          question_type: "idiom_meaning",
          prompt: "Choose the meaning of the idiom 'Break the ice'",
          options: ["Freeze water", "Ease tension", "Fall down", "Leave early"],
          selected_index: null,
          time_spent_ms: 0,
        },
      ],
    });

    const resultPayload: QuizSessionResult = {
      id: 77,
      preset_code: "tier1",
      preset_name: "Tier 1 English",
      mode: "mixed",
      status: "submitted",
      question_count: 4,
      positive_mark: 2,
      negative_mark: 0.5,
      seconds_per_question: 36,
      score: 3.5,
      max_score: 8,
      correct_count: 2,
      wrong_count: 1,
      skipped_count: 1,
      accuracy: 50.0,
      total_time_ms: 8000,
      requeued_count: 1,
      started_at: "2026-12-01T10:00:00.000Z",
      deadline_at: deadlineIso,
      finished_at: "2026-12-01T10:00:10.000Z",
      server_time: "2026-12-01T10:00:10.000Z",
      questions: [],
    };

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
        if (url === "/api/quiz/77/" && (!init?.method || init.method === "GET")) {
          return new Response(
            JSON.stringify(submitCalled ? resultPayload : inProgressPayload()),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url === "/api/quiz/77/answer/") {
          const body = JSON.parse(String(init?.body));
          answerCalls.push({
            question_id: body.question_id,
            selected_index: body.selected_index,
          });
          return new Response(
            JSON.stringify({
              question_id: body.question_id,
              selected_index: body.selected_index,
              time_spent_ms: body.time_spent_ms,
              server_time: new Date().toISOString(),
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (url === "/api/quiz/77/submit/") {
          submitCalled = true;
          return new Response(JSON.stringify(resultPayload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const qc1 = createAppQueryClient();
    const firstMount = render(
      <QueryClientProvider client={qc1}>
        <MemoryRouter initialEntries={["/quiz/77"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("timer")).toHaveTextContent("00:10");
    });

    // Flush passive React useEffects under fake timers before dispatching keydown
    await act(async () => {
      vi.advanceTimersByTime(50);
    });

    // Key 'B' selects index 1 and posts answer
    fireEvent.keyDown(window, { key: "b" });
    await waitFor(() => {
      expect(answerCalls).toContainEqual({ question_id: 501, selected_index: 1 });
    });

    // ArrowRight moves to Q2 and key '2' selects index 1 on Q2
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => {
      expect(screen.getByText(/Choose the meaning of the idiom/i)).toBeInTheDocument();
    });
    fireEvent.keyDown(window, { key: "2" });
    await waitFor(() => {
      expect(answerCalls).toContainEqual({ question_id: 502, selected_index: 1 });
    });

    // Unmount, advance 4s, remount -> timer resumes at 00:06 (not 00:10!)
    firstMount.unmount();
    vi.setSystemTime(baseNow + 4000);

    const qc2 = createAppQueryClient();
    render(
      <QueryClientProvider client={qc2}>
        <MemoryRouter initialEntries={["/quiz/77"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("timer")).toHaveTextContent("00:06");
    });

    // Advance past deadline -> auto-submits and shows marks arithmetic on Result page
    await act(async () => {
      vi.setSystemTime(baseNow + 11_000);
      vi.advanceTimersByTime(1000);
    });

    await waitFor(() => {
      expect(submitCalled).toBe(true);
      expect(screen.getByText(/Tier 1 English — Results/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/\(2 × \+2\) − \(1 × 0\.5\) \+ \(1 × 0\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/3\.5 \/ 8/).length).toBeGreaterThanOrEqual(1);
  });
});
