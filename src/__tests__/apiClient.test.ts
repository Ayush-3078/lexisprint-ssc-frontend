import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, setUnauthorizedHandler } from "../api/client";

function mockJsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiFetch client", () => {
  beforeEach(() => {
    document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("omits X-CSRFToken on GET and attaches it on POST after priming CSRF cookie", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/auth/csrf/") {
        document.cookie = "csrftoken=test-csrf-token-123; path=/";
        return mockJsonResponse(200, { detail: "CSRF cookie set" });
      }
      if (url === "/api/study/summary/") {
        return mockJsonResponse(200, { due_count: 2 });
      }
      if (url === "/api/auth/logout/") {
        const headers = new Headers(init?.headers);
        expect(headers.get("X-CSRFToken")).toBe("test-csrf-token-123");
        return mockJsonResponse(200, { ok: true });
      }
      return mockJsonResponse(404, {});
    });
    vi.stubGlobal("fetch", fetchMock);

    // GET request must not include X-CSRFToken
    await apiFetch("/api/study/summary/");
    const getInit = fetchMock.mock.calls[0][1];
    expect(getInit?.credentials).toBe("include");
    expect(new Headers(getInit?.headers).get("X-CSRFToken")).toBeNull();

    // POST request automatically fetches /api/auth/csrf/ then sends X-CSRFToken
    const logoutRes = await apiFetch<{ ok: boolean }>("/api/auth/logout/", { method: "POST" });
    expect(logoutRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/csrf/", {
      method: "GET",
      credentials: "include",
    });
  });

  it("parses backend error envelope into ApiError and triggers 401 handler for non-login endpoints", async () => {
    document.cookie = "csrftoken=abc; path=/";
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/auth/login/") {
          return mockJsonResponse(401, {
            error: {
              code: "authentication_failed",
              message: "Invalid email or password.",
              details: null,
            },
          });
        }
        return mockJsonResponse(401, {
          error: {
            code: "not_authenticated",
            message: "Authentication credentials were not provided.",
            details: null,
          },
        });
      }),
    );

    // Login 401 must NOT trigger global unauthorized logout handler
    await expect(
      apiFetch("/api/auth/login/", { method: "POST", body: { email: "a@b.com", password: "x" } }),
    ).rejects.toMatchObject({
      status: 401,
      code: "authentication_failed",
      message: "Invalid email or password.",
    });
    expect(onUnauthorized).not.toHaveBeenCalled();

    // Protected endpoint 401 MUST trigger global unauthorized handler
    let caught: unknown;
    try {
      await apiFetch("/api/study/summary/");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
