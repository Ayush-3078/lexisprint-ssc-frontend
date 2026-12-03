import { apiFetch } from "./client";
import type {
  AnalyticsImportResponse,
  AnalyticsOverview,
  AuthPayload,
  CompleteOtpResponse,
  CurrentLevel,
  DeviceSessionInfo,
  DeviceStatusResponse,
  HealthStatus,
  LearningReason,
  LeechListResponse,
  PracticeAnswerResponse,
  PracticeHomeResponse,
  PracticeMistakeListResponse,
  PracticeNextResponse,
  PracticeTrack,
  PracticeTrackFilter,
  Preferences,
  ProfilePayload,
  QuizHistoryResponse,
  QuizMode,
  QuizPreset,
  QuizSessionInProgress,
  QuizSessionResult,
  RequestOtpResponse,
  ReviewRating,
  ReviewSubmitResponse,
  StudyMode,
  StudyQueueResponse,
  StudySummary,
  TargetExam,
  TrackSummary,
  VerifyOtpResponse,
  VocabItemDetail,
  VocabLibraryItem,
  VocabLibraryResponse,
  WordList,
  WordListResponse,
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

export function login(payload: {
  email: string;
  password: string;
  remember_me?: boolean;
  save_member_details?: boolean;
}): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/api/auth/login/", {
    method: "POST",
    body: payload,
  });
}

export function fetchDeviceStatus(): Promise<DeviceStatusResponse> {
  return apiFetch<DeviceStatusResponse>("/api/auth/device/");
}

export function loginWithSavedDevice(payload?: {
  keep_signed_in?: boolean;
}): Promise<AuthPayload> {
  return apiFetch<AuthPayload>("/api/auth/device/login/", {
    method: "POST",
    body: payload ?? {},
  });
}

export function updateDevicePersistence(payload: {
  keep_signed_in: boolean;
  save_member_details?: boolean;
}): Promise<{ ok: boolean; device_session: DeviceSessionInfo }> {
  return apiFetch<{ ok: boolean; device_session: DeviceSessionInfo }>(
    "/api/auth/device/remember/",
    {
      method: "POST",
      body: payload,
    },
  );
}

export function forgetSavedDevice(): Promise<{ ok: boolean; recognized: boolean }> {
  return apiFetch<{ ok: boolean; recognized: boolean }>("/api/auth/device/forget/", {
    method: "POST",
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

export function requestRegistrationOtp(payload: {
  email: string;
  first_name: string;
  last_name: string;
}): Promise<RequestOtpResponse> {
  return apiFetch<RequestOtpResponse>("/api/auth/register/request-otp/", {
    method: "POST",
    body: payload,
  });
}

export function verifyRegistrationOtp(payload: {
  email: string;
  otp: string;
}): Promise<VerifyOtpResponse> {
  return apiFetch<VerifyOtpResponse>("/api/auth/register/verify-otp/", {
    method: "POST",
    body: payload,
  });
}

export function completeOtpRegistration(payload: {
  email: string;
  verification_token: string;
  password: string;
  confirm_password: string;
  first_name: string;
  last_name: string;
}): Promise<CompleteOtpResponse> {
  return apiFetch<CompleteOtpResponse>("/api/auth/register/complete/", {
    method: "POST",
    body: payload,
  });
}

export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  name?: string;
  display_name?: string;
  learning_reason?: LearningReason;
  current_level?: CurrentLevel;
  focus_tracks?: PracticeTrack[];
  known_topics_note?: string;
  learning_goals_note?: string;
  weekly_study_days?: number;
  daily_minutes_goal?: number;
}

export function fetchProfile(): Promise<ProfilePayload> {
  return apiFetch<ProfilePayload>("/api/auth/profile/");
}

export function updateProfile(payload: UpdateProfilePayload): Promise<ProfilePayload> {
  return apiFetch<ProfilePayload>("/api/auth/profile/", {
    method: "PATCH",
    body: payload,
  });
}

export function logout(payload?: { forget_device?: boolean }): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>("/api/auth/logout/", {
    method: "POST",
    ...(payload !== undefined ? { body: payload } : {}),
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
  daily_goal_xp?: number;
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

export function fetchStudyQueue(
  limit = 50,
  mode?: StudyMode,
): Promise<StudyQueueResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (mode) {
    params.set("mode", mode);
  }
  return apiFetch<StudyQueueResponse>(`/api/study/queue/?${params.toString()}`);
}

export function fetchLeeches(): Promise<LeechListResponse> {
  return apiFetch<LeechListResponse>("/api/study/leeches/");
}

export function fetchQuizPresets(): Promise<{ presets: QuizPreset[] }> {
  return apiFetch<{ presets: QuizPreset[] }>("/api/quiz/presets/");
}

export function startQuiz(payload: {
  preset_code: string;
  mode: QuizMode;
  question_count?: number;
  seconds_per_question?: number;
}): Promise<QuizSessionInProgress> {
  return apiFetch<QuizSessionInProgress>("/api/quiz/start/", {
    method: "POST",
    body: payload,
  });
}

export function fetchQuizSession(
  quizId: number | string,
): Promise<QuizSessionInProgress | QuizSessionResult> {
  return apiFetch<QuizSessionInProgress | QuizSessionResult>(`/api/quiz/${quizId}/`);
}

export function saveQuizAnswer(
  quizId: number | string,
  payload: {
    question_id: number;
    selected_index: number | null;
    time_spent_ms: number;
  },
): Promise<{
  question_id: number;
  selected_index: number | null;
  time_spent_ms: number;
  server_time: string;
}> {
  return apiFetch(`/api/quiz/${quizId}/answer/`, {
    method: "POST",
    body: payload,
  });
}

export function submitQuiz(quizId: number | string): Promise<QuizSessionResult> {
  return apiFetch<QuizSessionResult>(`/api/quiz/${quizId}/submit/`, {
    method: "POST",
  });
}

export function fetchQuizHistory(page = 1): Promise<QuizHistoryResponse> {
  return apiFetch<QuizHistoryResponse>(`/api/quiz/history/?page=${page}`);
}

export interface VocabSearchParams {
  q?: string;
  type?: string;
  difficulty?: string;
  bookmarked?: boolean;
  leech?: boolean;
  pyq?: string;
  list_id?: number;
  page?: number;
  page_size?: number;
}

export function fetchVocabItems(
  params: VocabSearchParams,
  signal?: AbortSignal,
): Promise<VocabLibraryResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.type && params.type !== "all") qs.set("type", params.type);
  if (params.difficulty && params.difficulty !== "all") qs.set("difficulty", params.difficulty);
  if (params.bookmarked) qs.set("bookmarked", "true");
  if (params.leech) qs.set("leech", "true");
  if (params.pyq) qs.set("pyq", params.pyq);
  if (params.list_id) qs.set("list_id", String(params.list_id));
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  const query = qs.toString();
  return apiFetch<VocabLibraryResponse>(`/api/vocab/items/${query ? `?${query}` : ""}`, {
    signal,
  });
}

export function fetchWordLists(): Promise<WordListResponse> {
  return apiFetch<WordListResponse>("/api/vocab/lists/");
}

export function createWordList(payload: {
  name: string;
  description?: string;
}): Promise<WordList> {
  return apiFetch<WordList>("/api/vocab/lists/", {
    method: "POST",
    body: payload,
  });
}

export function deleteWordList(listId: number): Promise<void> {
  return apiFetch<void>(`/api/vocab/lists/${listId}/`, {
    method: "DELETE",
  });
}

export function mutateWordListItem(payload: {
  list_id: number;
  item_id: number;
  action?: "add" | "remove" | "toggle";
}): Promise<WordList> {
  return apiFetch<WordList>(`/api/vocab/lists/${payload.list_id}/items/`, {
    method: "POST",
    body: {
      item_id: payload.item_id,
      action: payload.action ?? "toggle",
    },
  });
}

export function fetchVocabItemDetail(itemId: number | string): Promise<VocabItemDetail> {
  return apiFetch<VocabItemDetail>(`/api/vocab/items/${itemId}/`);
}

export interface CreateVocabItemPayload {
  item_type: "synonym" | "antonym" | "ows" | "idiom" | "confused" | "spelling";
  headword: string;
  part_of_speech?: string;
  meaning: string;
  simple_explanation?: string;
  hindi_gloss?: string;
  synonyms?: string[];
  antonyms?: string[];
  example_sentences?: string[];
  mnemonic?: string;
  usage_note?: string;
  emoji?: string;
  difficulty?: number;
}

export function createVocabItem(
  payload: CreateVocabItemPayload,
): Promise<VocabLibraryItem> {
  return apiFetch<VocabLibraryItem>("/api/vocab/items/", {
    method: "POST",
    body: payload,
  });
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

export function resetStudyItemProgress(
  itemId: number,
): Promise<{ item_id: number; reset: boolean; user_progress: null }> {
  return apiFetch<{ item_id: number; reset: boolean; user_progress: null }>(
    `/api/study/items/${itemId}/reset/`,
    { method: "POST" },
  );
}

export function fetchAnalyticsOverview(
  days: 30 | 90 | 365 = 30,
): Promise<AnalyticsOverview> {
  return apiFetch<AnalyticsOverview>(`/api/analytics/overview/?days=${days}`);
}

export async function downloadAnalyticsExport(): Promise<void> {
  const res = await fetch("/api/analytics/export/", {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Export failed with HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `lexisprint-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function importAnalyticsBackup(
  payload: unknown,
): Promise<AnalyticsImportResponse> {
  return apiFetch<AnalyticsImportResponse>("/api/analytics/import/", {
    method: "POST",
    body: payload,
  });
}

export function fetchPracticeHome(): Promise<PracticeHomeResponse> {
  return apiFetch<PracticeHomeResponse>("/api/practice/home/");
}

export function fetchPracticeTracks(): Promise<{ tracks: TrackSummary[] }> {
  return apiFetch<{ tracks: TrackSummary[] }>("/api/practice/tracks/");
}

export function fetchPracticeNext(payload: {
  track: PracticeTrackFilter;
  count?: number;
  exclude_ids?: number[];
  mistakes_only?: boolean;
  variety?: boolean;
  list_id?: number | null;
}): Promise<PracticeNextResponse> {
  return apiFetch<PracticeNextResponse>("/api/practice/next/", {
    method: "POST",
    body: payload,
  });
}

export function submitPracticeAnswer(payload: {
  question_id: number;
  selected_index: number | null;
  time_ms: number;
  combo: number;
}): Promise<PracticeAnswerResponse> {
  return apiFetch<PracticeAnswerResponse>("/api/practice/answer/", {
    method: "POST",
    body: payload,
  });
}

export function fetchPracticeMistakes(params: {
  track?: PracticeTrack | "";
  page?: number;
  page_size?: number;
}): Promise<PracticeMistakeListResponse> {
  const qs = new URLSearchParams();
  if (params.track) qs.set("track", params.track);
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  const query = qs.toString();
  return apiFetch<PracticeMistakeListResponse>(
    `/api/practice/mistakes/${query ? `?${query}` : ""}`,
  );
}

export function clearPracticeMistake(
  itemId: number,
  track?: PracticeTrack,
): Promise<{ item_id: number; track: string; cleared_count: number }> {
  const qs = track ? `?track=${encodeURIComponent(track)}` : "";
  return apiFetch<{ item_id: number; track: string; cleared_count: number }>(
    `/api/practice/mistakes/${itemId}/clear/${qs}`,
    { method: "POST" },
  );
}

