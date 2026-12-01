import { apiFetch } from "./client";
import type {
  AuthPayload,
  HealthStatus,
  Preferences,
  ReviewRating,
  ReviewSubmitResponse,
  StudyQueueResponse,
  StudySummary,
  TargetExam,
} from "./types";

export function fetchHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>("/api/health/");
}

export function fetchCsrf(): Promise<{ detail: string }> {
  return apiFetch<{ detail: string }>("/api/auth/csrf/");
}

export function fetchMe(): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/api/auth/me/");
}

export function login(payload: { email: string; password: string }): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/api/auth/login/", {
    method: "POST",
    body: payload,
  });
}

export function register(payload: {
  email: string;
  password: string;
  name?: string;
}): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/api/auth/register/", {
    method: "POST",
    body: payload,
  });
}

export function logout(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>("/api/auth/logout/", {
    method: "POST",
  });
}

export function fetchPreferences(): Promise<{ preferences: Preferences }> {
  return apiFetch<{ preferences: Preferences }>("/api/auth/preferences/");
}

export interface UpdatePreferencesPayload {
  target_exam?: TargetExam;
  daily_new_limit?: number;
  daily_review_limit?: number;
  desired_retention?: number;
  dark_mode?: boolean;
  onboarding_completed?: boolean;
}

export function updatePreferences(
  payload: UpdatePreferencesPayload,
): Promise<{ preferences: Preferences }> {
  return apiFetch<{ preferences: Preferences }>("/api/auth/preferences/", {
    method: "PATCH",
    body: payload,
  });
}

export function fetchStudySummary(): Promise<StudySummary> {
  return apiFetch<StudySummary>("/api/study/summary/");
}

export function fetchStudyQueue(limit = 50): Promise<StudyQueueResponse> {
  return apiFetch<StudyQueueResponse>(`/api/study/queue/?limit=${limit}`);
}

export function submitStudyReview(payload: {
  item_id: number;
  rating: ReviewRating;
  reaction_ms: number;
}): Promise<ReviewSubmitResponse> {
  return apiFetch<ReviewSubmitResponse>("/api/study/review/", {
    method: "POST",
    body: payload,
  });
}

export function toggleStudyBookmark(
  itemId: number,
): Promise<{ item_id: number; is_bookmarked: boolean }> {
  return apiFetch<{ item_id: number; is_bookmarked: boolean }>(
    `/api/study/items/${itemId}/bookmark/`,
    { method: "POST" },
  );
}
