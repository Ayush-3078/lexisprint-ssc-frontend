import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import type { AuthPayload, StudySummary } from "../api/types";
import { createAppQueryClient } from "../lib/queryClient";

function makeAuthPayload(onboardingCompleted: boolean): AuthPayload {
  return {
    user: {
      id: 1,
      email: "aarav@example.com",
      name: "Aarav",
      preferences: {
        target_exam: "tier2",
        daily_new_limit: 20,
        daily_review_limit: 100,
        desired_retention: 0.9,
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

describe("Route guards and Dashboard", () => {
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
      expect(screen.getByRole("heading", { name: /personalize your study plan/i })).toBeInTheDocument();
    });
  });

  it("redirects onboarded user from /login to /dashboard and renders summary stats", async () => {
    const summary: StudySummary = {
      due_count: 14,
      new_remaining_today: 18,
      reviewed_today: 7,
      total_learned: 120,
      streak: { current: 5, longest: 9, last_study_date: "2026-12-01" },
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
        return new Response("{}", { status: 404 });
      }),
    );

    renderWithRoute("/login");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /welcome back, aarav/i })).toBeInTheDocument();
      expect(screen.getByText("14")).toBeInTheDocument();
    });
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByText("5d")).toBeInTheDocument();
    expect(screen.getByText("9d")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start daily session/i })).toBeInTheDocument();
  });
});
