import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  streak: { current: 1, longest: 1, last_study_date: "2026-12-01" },
};

describe("Library debounce cancellation and /study?mode= param", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=test-csrf; path=/";
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("debounces library search and aborts stale requests", async () => {
    const signalsByQuery: Array<{ url: string; signal: AbortSignal | undefined }> = [];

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
        if (url.startsWith("/api/vocab/items/")) {
          signalsByQuery.push({ url, signal: init?.signal ?? undefined });
          // Hold the 'q=obd' response open so typing 'obdurate' cancels it
          if (url.includes("q=obd&")) {
            return new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                reject(new DOMException("Aborted", "AbortError"));
              });
            });
          }
          return Promise.resolve(
            new Response(
              JSON.stringify({ count: 0, page: 1, page_size: 20, results: [] }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          );
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      }),
    );

    const qc = createAppQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/library"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const searchInput = await screen.findByPlaceholderText(/search word/i);
    vi.useFakeTimers({ shouldAdvanceTime: true });

    // Type 'obd' and let debounce fire so an in-flight request starts
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: "obd" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    await waitFor(() => {
      expect(signalsByQuery.some((s) => s.url.includes("q=obd&"))).toBe(true);
    });
    const firstCall = signalsByQuery.find((s) => s.url.includes("q=obd&"));
    expect(firstCall).toBeDefined();
    expect(firstCall?.signal?.aborted).toBe(false);

    // Type 'obdurate' -> new fetch starts and aborts the stale 'q=obd' request
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: "obdurate" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    await waitFor(() => {
      expect(firstCall?.signal?.aborted).toBe(true);
      expect(signalsByQuery.some((s) => s.url.includes("q=obdurate&"))).toBe(true);
    });
  });

  it("passes mode=leech and mode=bookmarked from /study?mode=... to /api/study/queue/", async () => {
    const requestedUrls: string[] = [];
    const emptyQueue: StudyQueueResponse = {
      due_count: 0,
      new_remaining_today: 20,
      new_count: 0,
      streak: { current: 1, longest: 1, last_study_date: "2026-12-01" },
      cards: [],
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        requestedUrls.push(url);
        if (url === "/api/auth/me/") {
          return new Response(JSON.stringify(AUTH_USER), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.startsWith("/api/study/queue/")) {
          return new Response(JSON.stringify(emptyQueue), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const qc1 = createAppQueryClient();
    const first = render(
      <QueryClientProvider client={qc1}>
        <MemoryRouter initialEntries={["/study?mode=leech"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(requestedUrls.some((u) => u === "/api/study/queue/?limit=50&mode=leech")).toBe(true);
    });
    first.unmount();

    const qc2 = createAppQueryClient();
    render(
      <QueryClientProvider client={qc2}>
        <MemoryRouter initialEntries={["/study?mode=bookmarked"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(requestedUrls.some((u) => u === "/api/study/queue/?limit=50&mode=bookmarked")).toBe(true);
    });
  });

  it("creates a custom Word List and filters Library items by list_id", async () => {
    const requestedUrls: string[] = [];
    let lists = [
      {
        id: 11,
        name: "Everyday Favorites",
        description: "",
        item_count: 1,
        item_ids: [101],
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        requestedUrls.push(url);
        if (url === "/api/auth/me/") {
          return new Response(JSON.stringify(AUTH_USER), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/vocab/lists/" && (!init?.method || init.method === "GET")) {
          return new Response(JSON.stringify({ results: lists }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url === "/api/vocab/lists/" && init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as { name: string };
          const created = {
            id: 12,
            name: body.name,
            description: "",
            item_count: 0,
            item_ids: [],
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          };
          lists = [...lists, created];
          return new Response(JSON.stringify(created), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.startsWith("/api/vocab/items/")) {
          return new Response(
            JSON.stringify({
              count: 1,
              page: 1,
              page_size: 20,
              results: [
                {
                  id: 101,
                  slug: "candid",
                  item_type: "synonym",
                  headword: "Candid",
                  meaning: "Truthful and straightforward",
                  hindi_gloss: "स्पष्टवादी",
                  difficulty: 2,
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    const qc = createAppQueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/library"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText("Everyday Favorites (1)");
    fireEvent.click(screen.getByText("Everyday Favorites (1)"));

    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("list_id=11"))).toBe(true);
    });

    fireEvent.click(screen.getByText("+ New List"));
    const input = await screen.findByLabelText("New list name");
    fireEvent.change(input, { target: { value: "Work Meetings" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    await screen.findByText("Work Meetings (0)");
  });
});
