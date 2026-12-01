import type {
  ReviewRating,
  ReviewSubmitResponse,
  StreakStats,
  StudyCard,
  StudyQueueResponse,
} from "../../api/types";

export const MAX_AGAIN_REINSERTIONS = 3;
export const AGAIN_REINSERT_OFFSET = 4; // 3-5 positions later in the queue
export const SPEED_GATE_MS = 10_000;

export type SessionPhase = "loading" | "empty" | "front" | "back" | "summary" | "error";

export interface AttemptRecord {
  itemId: number;
  headword: string;
  rating: ReviewRating;
  reactionMs: number;
  isNew: boolean;
}

export interface PendingReview {
  clientSeq: number;
  itemId: number;
  headword: string;
  rating: ReviewRating;
  reactionMs: number;
  attempts: number;
}

export interface LastRatingFeedback {
  headword: string;
  scheduledDays: number;
  stateLabel: string;
  speedGateApplied: boolean;
  isLeech: boolean;
}

export interface StudySessionState {
  phase: SessionPhase;
  loadError: string | null;
  queue: StudyCard[];
  currentCardRated: boolean;
  revealedReactionMs: number;
  dueTotalAtStart: number;
  newTotalAtStart: number;
  reinsertionCounts: Record<number, number>;
  reinsertionsTotal: number;
  firstAttemptRatings: Record<number, ReviewRating>;
  ratingsDistribution: Record<ReviewRating, number>;
  attempts: AttemptRecord[];
  newSeenIds: number[];
  reviewSeenIds: number[];
  speedGateCount: number;
  leechItemIds: number[];
  latestStreak: StreakStats;
  pendingSubmissions: PendingReview[];
  inFlightSeq: number | null;
  submitError: string | null;
  nextClientSeq: number;
  lastFeedback: LastRatingFeedback | null;
  discardedPending: boolean;
}

export const INITIAL_SESSION_STATE: StudySessionState = {
  phase: "loading",
  loadError: null,
  queue: [],
  currentCardRated: false,
  revealedReactionMs: 0,
  dueTotalAtStart: 0,
  newTotalAtStart: 0,
  reinsertionCounts: {},
  reinsertionsTotal: 0,
  firstAttemptRatings: {},
  ratingsDistribution: { 1: 0, 2: 0, 3: 0, 4: 0 },
  attempts: [],
  newSeenIds: [],
  reviewSeenIds: [],
  speedGateCount: 0,
  leechItemIds: [],
  latestStreak: { current: 0, longest: 0, last_study_date: null },
  pendingSubmissions: [],
  inFlightSeq: null,
  submitError: null,
  nextClientSeq: 1,
  lastFeedback: null,
  discardedPending: false,
};

export type SessionAction =
  | { type: "INIT_SUCCESS"; payload: StudyQueueResponse }
  | { type: "INIT_ERROR"; message: string }
  | { type: "REVEAL_CARD"; reactionMs: number }
  | { type: "RATE_CARD"; rating: ReviewRating }
  | { type: "SET_BOOKMARK"; itemId: number; isBookmarked: boolean }
  | { type: "SUBMIT_START"; clientSeq: number }
  | { type: "SUBMIT_SUCCESS"; clientSeq: number; headword: string; response: ReviewSubmitResponse }
  | { type: "SUBMIT_FAILURE"; clientSeq: number; message: string }
  | { type: "END_SESSION" }
  | { type: "DISCARD_PENDING" };

export function studySessionReducer(
  state: StudySessionState,
  action: SessionAction,
): StudySessionState {
  switch (action.type) {
    case "INIT_SUCCESS": {
      const { cards, due_count, new_count, streak } = action.payload;
      if (cards.length === 0) {
        return {
          ...INITIAL_SESSION_STATE,
          phase: "empty",
          latestStreak: streak,
          dueTotalAtStart: due_count,
          newTotalAtStart: new_count,
        };
      }
      return {
        ...INITIAL_SESSION_STATE,
        phase: "front",
        queue: cards,
        dueTotalAtStart: due_count,
        newTotalAtStart: new_count,
        latestStreak: streak,
      };
    }

    case "INIT_ERROR": {
      return {
        ...state,
        phase: "error",
        loadError: action.message,
      };
    }

    case "REVEAL_CARD": {
      if (state.phase !== "front" || state.queue.length === 0) {
        return state;
      }
      return {
        ...state,
        phase: "back",
        revealedReactionMs: Math.max(0, Math.round(action.reactionMs)),
        currentCardRated: false,
      };
    }

    case "RATE_CARD": {
      if (state.phase !== "back" || state.currentCardRated || state.queue.length === 0) {
        return state;
      }

      const [currentCard, ...rest] = state.queue;
      const { rating } = action;
      const reactionMs = state.revealedReactionMs;

      const nextReinsertionCounts = { ...state.reinsertionCounts };
      let nextReinsertionsTotal = state.reinsertionsTotal;
      const nextQueue = [...rest];

      if (rating === 1) {
        const priorReinserts = nextReinsertionCounts[currentCard.id] ?? 0;
        if (priorReinserts < MAX_AGAIN_REINSERTIONS) {
          nextReinsertionCounts[currentCard.id] = priorReinserts + 1;
          nextReinsertionsTotal += 1;
          const insertAt = Math.min(AGAIN_REINSERT_OFFSET, nextQueue.length);
          nextQueue.splice(insertAt, 0, currentCard);
        }
      }

      const nextFirstAttemptRatings =
        currentCard.id in state.firstAttemptRatings
          ? state.firstAttemptRatings
          : { ...state.firstAttemptRatings, [currentCard.id]: rating };

      const nextRatingsDist = {
        ...state.ratingsDistribution,
        [rating]: state.ratingsDistribution[rating] + 1,
      };

      const nextNewSeen =
        currentCard.is_new && !state.newSeenIds.includes(currentCard.id)
          ? [...state.newSeenIds, currentCard.id]
          : state.newSeenIds;

      const nextReviewSeen =
        !currentCard.is_new && !state.reviewSeenIds.includes(currentCard.id)
          ? [...state.reviewSeenIds, currentCard.id]
          : state.reviewSeenIds;

      const pendingItem: PendingReview = {
        clientSeq: state.nextClientSeq,
        itemId: currentCard.id,
        headword: currentCard.headword,
        rating,
        reactionMs,
        attempts: 0,
      };

      return {
        ...state,
        phase: nextQueue.length > 0 ? "front" : "summary",
        queue: nextQueue,
        currentCardRated: false,
        revealedReactionMs: 0,
        reinsertionCounts: nextReinsertionCounts,
        reinsertionsTotal: nextReinsertionsTotal,
        firstAttemptRatings: nextFirstAttemptRatings,
        ratingsDistribution: nextRatingsDist,
        attempts: [
          ...state.attempts,
          {
            itemId: currentCard.id,
            headword: currentCard.headword,
            rating,
            reactionMs,
            isNew: currentCard.is_new,
          },
        ],
        newSeenIds: nextNewSeen,
        reviewSeenIds: nextReviewSeen,
        pendingSubmissions: [...state.pendingSubmissions, pendingItem],
        nextClientSeq: state.nextClientSeq + 1,
        discardedPending: false,
      };
    }

    case "SET_BOOKMARK": {
      return {
        ...state,
        queue: state.queue.map((card) =>
          card.id === action.itemId ? { ...card, is_bookmarked: action.isBookmarked } : card,
        ),
      };
    }

    case "SUBMIT_START": {
      return {
        ...state,
        inFlightSeq: action.clientSeq,
        pendingSubmissions: state.pendingSubmissions.map((p) =>
          p.clientSeq === action.clientSeq ? { ...p, attempts: p.attempts + 1 } : p,
        ),
      };
    }

    case "SUBMIT_SUCCESS": {
      const { response, headword, clientSeq } = action;
      const nextLeeches =
        response.is_leech && !state.leechItemIds.includes(response.item_id)
          ? [...state.leechItemIds, response.item_id]
          : state.leechItemIds;

      return {
        ...state,
        inFlightSeq: state.inFlightSeq === clientSeq ? null : state.inFlightSeq,
        submitError: null,
        pendingSubmissions: state.pendingSubmissions.filter((p) => p.clientSeq !== clientSeq),
        speedGateCount: response.speed_gate_applied
          ? state.speedGateCount + 1
          : state.speedGateCount,
        leechItemIds: nextLeeches,
        latestStreak: response.streak,
        lastFeedback: {
          headword,
          scheduledDays: response.scheduled_days,
          stateLabel: response.state_label,
          speedGateApplied: response.speed_gate_applied,
          isLeech: response.is_leech,
        },
      };
    }

    case "SUBMIT_FAILURE": {
      return {
        ...state,
        inFlightSeq: state.inFlightSeq === action.clientSeq ? null : state.inFlightSeq,
        submitError: action.message,
      };
    }

    case "END_SESSION": {
      if (state.phase === "front" || state.phase === "back") {
        return {
          ...state,
          phase: "summary",
        };
      }
      return state;
    }

    case "DISCARD_PENDING": {
      return {
        ...state,
        pendingSubmissions: [],
        inFlightSeq: null,
        submitError: null,
        discardedPending: true,
      };
    }

    default:
      return state;
  }
}

export interface ComputedSessionStats {
  totalReviews: number;
  uniqueCardsRated: number;
  accuracyPercent: number;
  avgReactionMs: number;
  medianReactionMs: number;
  slowestCards: Array<{ itemId: number; headword: string; reactionMs: number }>;
  newSeenCount: number;
  reviewSeenCount: number;
  reinsertionsTotal: number;
  speedGateCount: number;
  leechCount: number;
}

export function computeSessionStats(state: StudySessionState): ComputedSessionStats {
  const totalReviews = state.attempts.length;
  const firstRatings = Object.values(state.firstAttemptRatings);
  const uniqueCardsRated = firstRatings.length;
  const firstPassCount = firstRatings.filter((r) => r !== 1).length;
  const accuracyPercent =
    uniqueCardsRated > 0 ? Math.round((firstPassCount / uniqueCardsRated) * 100) : 0;

  let avgReactionMs = 0;
  let medianReactionMs = 0;
  if (totalReviews > 0) {
    const times = state.attempts.map((a) => a.reactionMs).sort((a, b) => a - b);
    const sum = times.reduce((acc, t) => acc + t, 0);
    avgReactionMs = Math.round(sum / times.length);
    const mid = Math.floor(times.length / 2);
    medianReactionMs =
      times.length % 2 === 1 ? times[mid] : Math.round((times[mid - 1] + times[mid]) / 2);
  }

  // Slowest 3 unique cards (by max reactionMs in this session)
  const maxByItem = new Map<number, { itemId: number; headword: string; reactionMs: number }>();
  for (const a of state.attempts) {
    const existing = maxByItem.get(a.itemId);
    if (!existing || a.reactionMs > existing.reactionMs) {
      maxByItem.set(a.itemId, {
        itemId: a.itemId,
        headword: a.headword,
        reactionMs: a.reactionMs,
      });
    }
  }
  const slowestCards = Array.from(maxByItem.values())
    .sort((a, b) => b.reactionMs - a.reactionMs)
    .slice(0, 3);

  return {
    totalReviews,
    uniqueCardsRated,
    accuracyPercent,
    avgReactionMs,
    medianReactionMs,
    slowestCards,
    newSeenCount: state.newSeenIds.length,
    reviewSeenCount: state.reviewSeenIds.length,
    reinsertionsTotal: state.reinsertionsTotal,
    speedGateCount: state.speedGateCount,
    leechCount: state.leechItemIds.length,
  };
}
