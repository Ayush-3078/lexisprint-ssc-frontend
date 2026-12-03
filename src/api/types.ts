export type TargetExam = "tier1" | "tier2" | "both";

export type LearningReason =
  | "ssc_cgl"
  | "daily_fluency"
  | "academic_reading"
  | "career_interviews"
  | "general";

export type CurrentLevel = "beginner" | "intermediate" | "advanced";

export interface LearnerProfile {
  learning_reason: LearningReason;
  current_level: CurrentLevel;
  focus_tracks: PracticeTrack[];
  known_topics_note: string;
  learning_goals_note: string;
  weekly_study_days: number;
  daily_minutes_goal: number;
  created_at?: string;
  updated_at?: string;
}

export interface Preferences {
  target_exam: TargetExam;
  daily_new_limit: number;
  daily_review_limit: number;
  desired_retention: number;
  daily_goal_xp: number;
  dark_mode: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  email: string;
  email_verified?: boolean;
  first_name?: string;
  last_name?: string;
  name: string;
  display_name: string;
  xp_total: number;
  date_joined?: string;
  preferences: Preferences;
  profile?: LearnerProfile;
}

export interface RequestOtpResponse {
  detail: string;
  email: string;
  expires_in_seconds: number;
  resend_cooldown_seconds: number;
  delivery_mode: "brevo" | "dev_console";
  dev_otp_preview?: string;
}

export interface VerifyOtpResponse {
  verified: boolean;
  email: string;
  verification_token: string;
}

export interface CompleteOtpResponse {
  created: boolean;
  email: string;
  email_verified: boolean;
  message: string;
}

export interface ProfilePayload extends AuthPayload {
  profile: LearnerProfile;
}

export interface StreakStats {
  current: number;
  longest: number;
  last_study_date: string | null;
  freezes?: number;
  freeze_used_on?: string | null;
}

export interface DeviceSessionInfo {
  is_device_remembered: boolean;
  quick_sign_in_saved: boolean;
  device_label: string;
}

export interface SavedDeviceMember {
  email: string;
  first_name: string;
  last_name: string;
  name: string;
  display_name: string;
  email_verified: boolean;
  device_label: string;
  auto_sign_in: boolean;
  last_used_at: string;
}

export interface DeviceStatusResponse {
  recognized: boolean;
  member?: SavedDeviceMember;
}

export interface AuthPayload {
  user: User;
  streak: StreakStats;
  device_session?: DeviceSessionInfo;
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

export type QuizMode =
  | "mixed"
  | "synonyms"
  | "antonyms"
  | "idioms"
  | "bookmarked"
  | "leeches"
  | "weak";

export interface QuizPreset {
  code: string;
  name: string;
  description: string;
  question_count: number;
  positive_mark: number;
  negative_mark: number;
  seconds_per_question: number;
  allowed_item_types: string[];
}

export interface QuizQuestionInProgress {
  id: number;
  position: number;
  question_type: "find_synonym" | "find_antonym" | "idiom_meaning";
  prompt: string;
  options: string[];
  selected_index: number | null;
  time_spent_ms: number;
}

export interface QuizSessionInProgress {
  id: number;
  preset_code: string;
  preset_name: string;
  mode: QuizMode;
  status: "in_progress";
  question_count: number;
  positive_mark: number;
  negative_mark: number;
  seconds_per_question: number;
  started_at: string;
  deadline_at: string;
  server_time: string;
  questions: QuizQuestionInProgress[];
}

export interface QuizQuestionReview {
  id: number;
  position: number;
  item_id: number;
  headword: string;
  question_type: "find_synonym" | "find_antonym" | "idiom_meaning";
  prompt: string;
  options: string[];
  correct_index: number;
  selected_index: number | null;
  is_correct: boolean | null;
  time_spent_ms: number;
  explanation: string;
  distractor_notes: Record<string, string>;
}

export interface QuizSessionSummary {
  id: number;
  preset_code: string;
  preset_name: string;
  mode: QuizMode;
  status: "submitted" | "expired";
  question_count: number;
  positive_mark: number;
  negative_mark: number;
  seconds_per_question: number;
  score: number;
  max_score: number;
  correct_count: number;
  wrong_count: number;
  skipped_count: number;
  accuracy: number;
  total_time_ms: number;
  requeued_count: number;
  started_at: string;
  deadline_at: string;
  finished_at: string | null;
}

export interface QuizSessionResult extends QuizSessionSummary {
  server_time: string;
  questions: QuizQuestionReview[];
}

export interface QuizHistoryResponse {
  count: number;
  page: number;
  page_size: number;
  results: QuizSessionSummary[];
}

export interface VocabUserProgress {
  is_bookmarked: boolean;
  is_leech: boolean;
  state: number;
  state_label: string;
  due: string;
  last_review: string | null;
  reps: number;
  lapses: number;
}

export interface VocabLibraryItem {
  id: number;
  item_type: VocabItemType;
  headword: string;
  slug: string;
  phonetic: string;
  part_of_speech: string;
  meaning: string;
  simple_explanation: string;
  hindi_gloss: string;
  synonyms: string[];
  antonyms: string[];
  example_sentence: string;
  example_sentences: string[];
  mnemonic: string;
  usage_note: string;
  emoji: string;
  difficulty: number;
  pyq_tags: PyqTag[];
  user_progress: VocabUserProgress | null;
}

export interface VocabLibraryResponse {
  count: number;
  page: number;
  page_size: number;
  results: VocabLibraryItem[];
}

export interface VocabItemDetail extends VocabLibraryItem {
  related_items: Array<{
    id: number;
    item_type: VocabItemType;
    headword: string;
    meaning: string;
  }>;
}

export interface LeechItem {
  item_id: number;
  item_type: VocabItemType;
  headword: string;
  meaning: string;
  hindi_gloss: string;
  lapses: number;
  reps: number;
  state: number;
  state_label: string;
  due: string;
  last_review: string | null;
  is_bookmarked: boolean;
}

export interface LeechListResponse {
  count: number;
  results: LeechItem[];
}

export interface HealthStatus {
  status: "ok" | "error";
  db: "up" | "down";
}

export type StudyMode = "leech" | "bookmarked" | "weak";

export interface AnalyticsOverview {
  window_days: 30 | 90 | 365;
  totals: {
    total_reviews: number;
    window_reviews: number;
    total_study_days: number;
    current_streak: number;
    longest_streak: number;
  };
  reviews_per_day: Array<{ date: string; count: number }>;
  study_days_calendar: Array<{ date: string; count: number }>;
  true_retention: {
    overall: number | null;
    total_review_state_reviews: number;
    by_item_type: Array<{ item_type: VocabItemType; retention: number; total: number }>;
  };
  reaction_ms: {
    overall_avg: number | null;
    overall_median: number | null;
    per_day: Array<{ date: string; avg_ms: number; median_ms: number; count: number }>;
    per_item_type: Array<{
      item_type: VocabItemType;
      avg_ms: number;
      median_ms: number;
      count: number;
    }>;
  };
  rating_distribution: Array<{ rating: number; label: string; count: number }>;
  maturity: {
    new: number;
    learning: number;
    young: number;
    mature: number;
    total_active: number;
  };
  due_forecast: Array<{ date: string; due_count: number }>;
  quiz_trend: Array<{
    session_id: number;
    date: string;
    preset_code: string;
    mode: string;
    score: number;
    max_score: number;
    score_percentage: number;
    accuracy: number;
  }>;
  weakest_items: Array<{
    item_id: number;
    headword: string;
    item_type: VocabItemType;
    meaning: string;
    lapses: number;
    is_leech: boolean;
    quiz_attempts: number;
    quiz_accuracy: number | null;
    reason: string;
  }>;
}

export interface AnalyticsImportResponse {
  imported: {
    preferences_updated: boolean;
    progress_upserted: number;
    review_logs_added: number;
    quiz_sessions_added: number;
  };
  skipped_unknown_slugs: string[];
}

export type PracticeTrack = "synonyms" | "antonyms" | "ows" | "idioms";

export type PracticeTrackFilter = PracticeTrack | "daily";

export interface WordList {
  id: number;
  name: string;
  description: string;
  item_count: number;
  item_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface WordListResponse {
  results: WordList[];
}

export type PracticeQuestionType =
  | "find_synonym"
  | "find_antonym"
  | "ows_word"
  | "idiom_meaning"
  | "fill_blank"
  | "odd_one_out";

export interface LevelInfo {
  level: number;
  xp_into_level: number;
  xp_for_next_level: number;
  next_level_threshold: number;
  xp_to_next_level: number;
}

export interface TrackSummary {
  track: PracticeTrack;
  label: string;
  total_items: number;
  seen_items: number;
  mastered_items: number;
  mistakes_count: number;
  accuracy: number | null;
  can_start: boolean;
  min_pool_message: string;
  is_focus?: boolean;
}

export interface OverallProgressSummary {
  total_items: number;
  seen_items: number;
  mastered_items: number;
  remaining_to_master: number;
  unseen_items: number;
  completion_pct: number;
}

export interface WeekActivityDay {
  date: string;
  xp: number;
  answered_count: number;
}

export interface WordOfTheDay {
  id: number;
  item_type: VocabItemType;
  headword: string;
  meaning: string;
  emoji: string;
  simple_explanation: string;
  example_sentence: string;
}

export interface PracticeHomeResponse {
  display_name: string;
  xp_total: number;
  level: LevelInfo;
  daily_goal_xp: number;
  today_xp: number;
  goal_reached: boolean;
  streak: StreakStats;
  week_activity: WeekActivityDay[];
  tracks: TrackSummary[];
  mistakes_total: number;
  word_of_the_day: WordOfTheDay | null;
  suggested_next_track: PracticeTrack;
  focus_tracks?: PracticeTrack[];
  learning_reason?: LearningReason;
  current_level?: CurrentLevel;
  overall_progress?: OverallProgressSummary;
}

export interface PracticeQuestionPrompt {
  id: number;
  item_id: number;
  track: PracticeTrack;
  question_type: PracticeQuestionType;
  prompt: string;
  options: string[];
  emoji: string;
  in_mistake_bank: boolean;
}

export interface PracticeNextResponse {
  track: PracticeTrack;
  questions: PracticeQuestionPrompt[];
}

export interface PracticeFeedbackBlock {
  item_id: number;
  headword: string;
  emoji: string;
  meaning: string;
  simple_explanation: string;
  hindi_gloss: string;
  example_sentences: string[];
  mnemonic: string;
  usage_note: string;
  synonyms: string[];
  antonyms: string[];
  distractor_explanation: string;
}

export interface PracticeAnswerResponse {
  question_id: number;
  already_answered: boolean;
  correct: boolean;
  correct_index: number;
  selected_index: number | null;
  feedback: PracticeFeedbackBlock;
  xp_gained: number;
  xp_total: number;
  level: LevelInfo;
  level_up: boolean;
  today_xp: number;
  goal_just_reached: boolean;
  mastery_level_before: number;
  mastery_level_after: number;
  in_mistake_bank_after: boolean;
  streak: StreakStats;
}

export interface PracticeMistakeItem {
  item_id: number;
  track: PracticeTrack;
  headword: string;
  item_type: VocabItemType;
  emoji: string;
  meaning: string;
  simple_explanation: string;
  wrong_count: number;
  correct_streak: number;
  mastery_level: number;
  last_wrong_at: string | null;
}

export interface PracticeMistakeListResponse {
  count: number;
  page: number;
  page_size: number;
  results: PracticeMistakeItem[];
}

export type ErrorDetails = Record<string, string[]> | string[] | null;

export interface BackendErrorResponse {
  error: {
    code: string;
    message: string;
    details: ErrorDetails;
  };
}
