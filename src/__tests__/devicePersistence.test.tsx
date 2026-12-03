import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { createAppQueryClient } from "../lib/queryClient";
import { HomePage } from "../pages/HomePage";
import { AUTH_ME_QUERY_KEY } from "../lib/queryClient";

function makeAuthPayload(isDeviceRemembered: boolean) {
  return {
    user: {
      id: 9,
      email: "aarav@example.com",
      email_verified: true,
      first_name: "Aarav",
      last_name: "Patel",
      name: "Aarav Patel",
      display_name: "Aarav",
      xp_total: 120,
      date_joined: "2026-12-01T00:00:00Z",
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
      profile: {
        learning_reason: "ssc_cgl",
        current_level: "intermediate",
        focus_tracks: ["synonyms", "antonyms", "ows", "idioms"],
        known_topics_note: "",
        learning_goals_note: "",
        weekly_study_days: 5,
        daily_minutes_goal: 15,
      },
    },
    streak: { current: 2, longest: 4, last_study_date: "2026-12-02" },
    device_session: {
      is_device_remembered: isDeviceRemembered,
      quick_sign_in_saved: isDeviceRemembered,
      device_label: "Chrome on Windows",
    },
  };
}

describe("Saved-member device recognition & stay-signed-in UX", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=testcsrf; path=/";
    document.cookie = "lexi_device_hint=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.sessionStorage.clear();
  });

  afterEach(() => {
    document.cookie = "lexi_device_hint=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    vi.restoreAllMocks();
  });

  it("shows saved member prompt on LoginPage, allows 1-click sign-in and forget", async () => {
    const user = userEvent.setup();
    document.cookie = "lexi_device_hint=1; path=/";

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/auth/device/") {
        return new Response(
          JSON.stringify({
            recognized: true,
            member: {
              email: "aarav@example.com",
              first_name: "Aarav",
              last_name: "Patel",
              name: "Aarav Patel",
              display_name: "Aarav",
              email_verified: true,
              device_label: "Chrome on Windows",
              auto_sign_in: false,
              last_used_at: "2026-12-03T10:00:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/auth/device/login/") {
        return new Response(JSON.stringify(makeAuthPayload(true)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/auth/device/forget/") {
        return new Response(JSON.stringify({ ok: true, recognized: false }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const queryClient = createAppQueryClient();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Aarav/i)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/You're a LexiSprint member and your sign-in details are saved on this device/i),
    ).toBeInTheDocument();
    expect(screen.getByText("aarav@example.com")).toBeInTheDocument();

    const axeResults = await axe.run(view.container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(axeResults.violations).toEqual([]);

    // Clicking "Yes, sign in as Aarav" hits /api/auth/device/login/
    await user.click(screen.getByRole("button", { name: /Yes, sign in as Aarav/i }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/auth/device/login/",
        expect.objectContaining({ method: "POST" }),
      );
    });

    // Clicking "Remove saved details" hits /api/auth/device/forget/ and falls back to email form
    await user.click(screen.getByRole("button", { name: /Remove saved details/i }));
    await waitFor(() => {
      expect(screen.getByLabelText("Email")).toBeInTheDocument();
    });
  });

  it("offers existing member redirect on RegisterPage when email already exists", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/register/request-otp/") {
          return new Response(
            JSON.stringify({
              error: {
                code: "validation_error",
                message: "Validation failed.",
                details: {
                  email: ["An account with this email already exists. Try signing in instead."],
                },
              },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <MemoryRouter initialEntries={["/register"]}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText("First name"), "Aarav");
    await user.type(screen.getByLabelText("Surname"), "Patel");
    await user.type(screen.getByLabelText("Email"), "aarav@example.com");
    await user.click(screen.getByRole("button", { name: /Send 6-digit code/i }));

    await waitFor(() => {
      expect(screen.getByText(/You're already a LexiSprint member!/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Yes, sign in as aarav@example\.com/i }));
    await waitFor(() => {
      expect(screen.getByLabelText("Email")).toHaveValue("aarav@example.com");
    });
  });

  it("asks temporary-session users on HomePage whether to stay signed in", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/auth/me/") {
        return new Response(JSON.stringify(makeAuthPayload(false)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/practice/home/") {
        return new Response(
          JSON.stringify({
            today_xp: 0,
            daily_goal_xp: 50,
            goal_reached: false,
            streak: { current: 2, longest: 4, freezes: 0 },
            level: { level: 2, xp_into_level: 20, xp_for_next_level: 100, xp_to_next_level: 80 },
            overall_progress: {
              total_items: 273,
              seen_items: 10,
              mastered_items: 4,
              remaining_to_master: 269,
              unseen_items: 263,
              completion_pct: 1.5,
            },
            tracks: [],
            week_activity: [],
            suggested_next_track: "synonyms",
            due_review_count: 3,
            mistake_count: 1,
            leech_count: 0,
            focus_tracks: ["synonyms", "antonyms", "ows", "idioms"],
            learning_reason: "ssc_cgl",
            current_level: "intermediate",
            word_of_the_day: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/study/summary/") {
        return new Response(
          JSON.stringify({
            due_count: 3,
            new_remaining_today: 20,
            reviewed_today: 0,
            total_learned: 4,
            streak: { current: 2, longest: 4, last_study_date: "2026-12-02" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/auth/device/remember/") {
        return new Response(
          JSON.stringify({
            ok: true,
            device_session: {
              is_device_remembered: true,
              quick_sign_in_saved: true,
              device_label: "Chrome on Windows",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const queryClient = createAppQueryClient();
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, makeAuthPayload(false));

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Want to stay signed in on this device\?/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Yes, keep me signed in/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Saved! You'll stay signed in on this device/i),
      ).toBeInTheDocument();
    });
  });
});
