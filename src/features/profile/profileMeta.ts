import type {
  CurrentLevel,
  LearningReason,
  PracticeTrack,
  TargetExam,
} from "../../api/types";

export const LEARNING_REASON_OPTIONS: Array<{
  value: LearningReason;
  label: string;
  description: string;
}> = [
  {
    value: "ssc_cgl",
    label: "SSC CGL & Competitive Exams",
    description: "Exam-grade synonyms, antonyms, idioms, and PYQ patterns.",
  },
  {
    value: "daily_fluency",
    label: "Everyday Fluency & Speaking",
    description: "Natural expressions and confident daily English usage.",
  },
  {
    value: "academic_reading",
    label: "Reading & Academic Writing",
    description: "Deeper comprehension and precise written vocabulary.",
  },
  {
    value: "career_interviews",
    label: "Career & Interviews",
    description: "Clear, articulate words for interviews and workplace communication.",
  },
  {
    value: "general",
    label: "Personal Vocabulary Growth",
    description: "Steady lifelong word mastery at your own rhythm.",
  },
];

export const CURRENT_LEVEL_OPTIONS: Array<{
  value: CurrentLevel;
  label: string;
  description: string;
}> = [
  {
    value: "beginner",
    label: "Beginner",
    description: "Building core everyday meanings and foundations first.",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Expanding range with nuance, idioms, and confusing pairs.",
  },
  {
    value: "advanced",
    label: "Advanced",
    description: "Sharpening rare words, tricky distractors, and recall speed.",
  },
];

export const FOCUS_TRACK_OPTIONS: Array<{
  value: PracticeTrack;
  label: string;
  icon: string;
  description: string;
}> = [
  {
    value: "synonyms",
    label: "Synonyms",
    icon: "≈",
    description: "Closest-sense words and fine shades of meaning.",
  },
  {
    value: "antonyms",
    label: "Antonyms",
    icon: "⇄",
    description: "Sharp contrasts and opposite word pairs.",
  },
  {
    value: "idioms",
    label: "Idioms & Phrases",
    icon: "❝",
    description: "Figurative phrases and real-world usage.",
  },
  {
    value: "ows",
    label: "One-Word Substitutions",
    icon: "1",
    description: "Exact single words for common descriptive phrases.",
  },
];

export function deriveTargetExamFromFocus(focusTracks: PracticeTrack[]): TargetExam {
  const hasCore = focusTracks.includes("synonyms") && focusTracks.length === 1;
  if (hasCore) return "tier1";
  const hasNuanceOnly =
    focusTracks.length > 0 &&
    !focusTracks.includes("synonyms") &&
    (focusTracks.includes("antonyms") || focusTracks.includes("ows"));
  if (hasNuanceOnly) return "tier2";
  return "both";
}

export function getLearningReasonLabel(reason?: LearningReason): string {
  return (
    LEARNING_REASON_OPTIONS.find((r) => r.value === reason)?.label ??
    "SSC CGL & Competitive Exams"
  );
}

export function getCurrentLevelLabel(level?: CurrentLevel): string {
  return CURRENT_LEVEL_OPTIONS.find((l) => l.value === level)?.label ?? "Beginner";
}
