import type { PracticeTrack, PracticeTrackFilter, VocabItemType } from "../../api/types";

export interface TrackStyleMeta {
  track: PracticeTrackFilter;
  label: string;
  shortLabel: string;
  icon: string;
  tagline: string;
  accentColor: string;
  accentText: string;
  accentSoft: string;
}

export const DAILY_MIX_META: TrackStyleMeta = {
  track: "daily",
  label: "Daily Mix",
  shortLabel: "Daily Mix",
  icon: "✨",
  tagline: "Mistake recovery, due reviews & fresh words across tracks",
  accentColor: "var(--accent-saffron)",
  accentText: "var(--accent-saffron-text)",
  accentSoft: "var(--accent-saffron-soft)",
};

export const TRACK_META: Record<PracticeTrack, TrackStyleMeta> = {
  synonyms: {
    track: "synonyms",
    label: "Synonyms",
    shortLabel: "Synonyms",
    icon: "≈",
    tagline: "Spot exact & closest-sense matches",
    accentColor: "var(--accent-violet)",
    accentText: "var(--accent-violet-text)",
    accentSoft: "var(--accent-violet-soft)",
  },
  antonyms: {
    track: "antonyms",
    label: "Antonyms",
    shortLabel: "Antonyms",
    icon: "⇄",
    tagline: "Flip meaning cleanly under time pressure",
    accentColor: "var(--accent-coral)",
    accentText: "var(--accent-coral-text)",
    accentSoft: "var(--accent-coral-soft)",
  },
  ows: {
    track: "ows",
    label: "One-Word Substitutions",
    shortLabel: "One-Word",
    icon: "1",
    tagline: "Condense phrases into crisp single words",
    accentColor: "var(--accent-mint)",
    accentText: "var(--accent-mint-text)",
    accentSoft: "var(--accent-mint-soft)",
  },
  idioms: {
    track: "idioms",
    label: "Idioms & Phrases",
    shortLabel: "Idioms",
    icon: "❝",
    tagline: "See past literal words to real intent",
    accentColor: "var(--accent-saffron)",
    accentText: "var(--accent-saffron-text)",
    accentSoft: "var(--accent-saffron-soft)",
  },
};

export const TRACK_ORDER: PracticeTrack[] = ["synonyms", "antonyms", "ows", "idioms"];

export function isPracticeTrack(value: string | undefined): value is PracticeTrack {
  return value === "synonyms" || value === "antonyms" || value === "ows" || value === "idioms";
}

export function isPracticeTrackFilter(value: string | undefined): value is PracticeTrackFilter {
  return value === "daily" || isPracticeTrack(value);
}

export function getTrackMeta(track: PracticeTrackFilter): TrackStyleMeta {
  if (track === "daily") return DAILY_MIX_META;
  return TRACK_META[track];
}

export function trackFromItemType(itemType: VocabItemType): PracticeTrack {
  switch (itemType) {
    case "synonym":
      return "synonyms";
    case "antonym":
      return "antonyms";
    case "ows":
      return "ows";
    case "idiom":
    default:
      return "idioms";
  }
}

export function resolveIconEmoji(
  emoji: string | undefined | null,
  trackOrType: PracticeTrack | VocabItemType,
): string {
  const trimmed = (emoji ?? "").trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  const track = isPracticeTrack(trackOrType) ? trackOrType : trackFromItemType(trackOrType);
  return TRACK_META[track].icon;
}

/**
 * Backend level counter starts at 0; UI always displays (level + 1) so new learners start at Level 1.
 */
export function displayLevel(apiLevel: number): number {
  return Math.max(0, apiLevel) + 1;
}

export function getGreeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const DISPLAY_NAME_KEY_PREFIX = "lexisprint_display_name_";

export function setStoredDisplayName(userId: number | undefined, name: string): void {
  if (!userId || typeof window === "undefined") return;
  const trimmed = name.trim();
  if (trimmed) {
    window.localStorage.setItem(`${DISPLAY_NAME_KEY_PREFIX}${userId}`, trimmed);
  }
}

export function resolveDisplayName(
  userId: number | undefined,
  apiDisplayName: string | undefined,
): string {
  if (userId && typeof window !== "undefined") {
    const stored = window.localStorage.getItem(`${DISPLAY_NAME_KEY_PREFIX}${userId}`);
    if (stored && stored.trim()) {
      return stored.trim();
    }
  }
  return apiDisplayName?.trim() || "Learner";
}

export const DAILY_XP_PRESETS = [
  { xp: 30, label: "Casual", hint: "5–7 quick rounds" },
  { xp: 50, label: "Regular", hint: "Balanced daily habit" },
  { xp: 100, label: "Serious", hint: "Focused daily building" },
  { xp: 150, label: "Intense", hint: "High-speed word sprint" },
] as const;
