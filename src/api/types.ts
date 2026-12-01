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

export interface PyqTag {
  exam: string;
  year: number;
  tier: string;
  shift: string;
  asked_as: string;
}

export type VocabItemType =
  | "synonym"
  | "antonym"
  | "idiom"
  | "ows"
  | "confused"
  | "spelling";

export interface StudyCard {
  id: number;
  item_type: VocabItemType;
  headword: string;
  meaning: string;
  hindi_gloss: string;
  synonyms: string[];
  antonyms: string[];
  example_sentence: string;
  mnemonic: string;
  difficulty: number;
  pyq_tags: PyqTag[];
  is_bookmarked: boolean;
  is_new: boolean;
}

export interface StudyQueueResponse {
  due_count: number;
  new_remaining_today: number;
  new_count: number;
  streak: StreakStats;
  cards: StudyCard[];
}

export type ReviewRating = 1 | 2 | 3 | 4;

export interface ReviewSubmitResponse {
  item_id: number;
  due: string;
  scheduled_days: number;
  state: number;
  state_label: string;
  speed_gate_applied: boolean;
  is_leech: boolean;
  lapses: number;
  reps: number;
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
