import type { BackendErrorResponse, ErrorDetails } from "./types";

export class ApiError extends Error {
  status: number;
  code: string;
  details: ErrorDetails;

  constructor(status: number, code: string, message: string, details: ErrorDetails = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) {
    return null;
  }
  const cookies = document.cookie.split(";");
  for (const raw of cookies) {
    const trimmed = raw.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.slice(name.length + 1));
    }
  }
  return null;
}

export async function ensureCsrfCookie(): Promise<string | null> {
  const existing = getCookie("csrftoken");
  if (existing) {
    return existing;
  }
  await fetch("/api/auth/csrf/", {
    method: "GET",
    credentials: "include",
  });
  return getCookie("csrftoken");
}

function isMutatingMethod(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method.toUpperCase());
}

function isLoginOrRegisterEndpoint(path: string): boolean {
  return (
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/register") ||
    path.startsWith("/api/auth/device")
  );
}

function extractErrorFields(
  status: number,
  body: unknown,
): { code: string; message: string; details: ErrorDetails } {
  if (body && typeof body === "object" && "error" in body) {
    const err = (body as BackendErrorResponse).error;
    if (err && typeof err === "object") {
      return {
        code: typeof err.code === "string" ? err.code : `http_${status}`,
        message: typeof err.message === "string" ? err.message : `Request failed (${status}).`,
        details: err.details ?? null,
      };
    }
  }
  return {
    code: `http_${status}`,
    message: `Request failed with status ${status}.`,
    details: null,
  };
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const headers = new Headers(options.headers);

  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (isMutatingMethod(method)) {
    const csrfToken = await ensureCsrfCookie();
    if (csrfToken && !headers.has("X-CSRFToken")) {
      headers.set("X-CSRFToken", csrfToken);
    }
  }

  const response = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: "include",
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !isLoginOrRegisterEndpoint(path)) {
      unauthorizedHandler?.();
    }
    const { code, message, details } = extractErrorFields(response.status, parsedBody);
    throw new ApiError(response.status, code, message, details);
  }

  return parsedBody as T;
}
