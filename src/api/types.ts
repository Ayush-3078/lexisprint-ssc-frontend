export type TargetExam = "tier1" | "tier2" | "both";

export interface Preferences {
  target_exam: TargetExam;
  daily_new_limit: number;
  daily_review_limit: number;
  desired_retention: number;
  dark_mode: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  preferences: Preferences;
}

export interface StreakStats {
  current: number;
  longest: number;
  last_study_date: string | null;
}

export interface AuthPayload {
  user: User;
  streak: StreakStats;
}

export interface StudySummary {
  due_count: number;
  new_remaining_today: number;
  reviewed_today: number;
  total_learned: number;
  streak: StreakStats;
}

export interface HealthStatus {
  status: "ok" | "error";
  db: "up" | "down";
}

export type ErrorDetails = Record<string, string[]> | string[] | null;

export interface BackendErrorResponse {
  error: {
    code: string;
    message: string;
    details: ErrorDetails;
  };
}
