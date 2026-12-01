import { describe, expect, it } from "vitest";
import type { StudyCard, StudyQueueResponse } from "../api/types";
import {
  AGAIN_REINSERT_OFFSET,
  INITIAL_SESSION_STATE,
  MAX_AGAIN_REINSERTIONS,
  computeSessionStats,
  studySessionReducer,
} from "../features/study/sessionReducer";

function makeCard(id: number, isNew = true): StudyCard {
  return {
    id,
    item_type: id % 2 === 0 ? "idiom" : "synonym",
    headword: `Word${id}`,
    meaning: `Meaning for Word${id}`,
    hindi_gloss: "",
    synonyms: [`syn${id}`],
    antonyms: [`ant${id}`],
    example_sentence: `Example for Word${id}.`,
    mnemonic: "",
    difficulty: 2,
    pyq_tags: [],
    is_bookmarked: false,
    is_new: isNew,
  };
}

function makeQueuePayload(cards: StudyCard[]): StudyQueueResponse {
  return {
    due_count: cards.filter((c) => !c.is_new).length,
    new_remaining_today: 20,
    new_count: cards.filter((c) => c.is_new).length,
    streak: { current: 2, longest: 4, last_study_date: "2026-12-01" },
    cards,
  };
}

describe("studySessionReducer", () => {
  it("reinserts Again cards 4 slots later and enforces the 3-reinsertion cap", () => {
    const cards = [1, 2, 3, 4, 5, 6].map((id) => makeCard(id));
    let state = studySessionReducer(INITIAL_SESSION_STATE, {
      type: "INIT_SUCCESS",
      payload: makeQueuePayload(cards),
    });

    // Reveal and rate Card 1 as Again -> placed at index 4 (after 2, 3, 4, 5)
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 2500 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 1 });
    expect(state.reinsertionCounts[1]).toBe(1);
    expect(state.queue.map((c) => c.id)).toEqual([2, 3, 4, 5, 1, 6]);
    expect(AGAIN_REINSERT_OFFSET).toBe(4);

    // Clear 2, 3, 4, 5 with Good
    for (let i = 0; i < 4; i += 1) {
      state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 1500 });
      state = studySessionReducer(state, { type: "RATE_CARD", rating: 3 });
    }

    // Card 1 returns; rate Again 2nd time (fewer than 4 cards remain -> goes to end after 6)
    expect(state.queue[0].id).toBe(1);
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 2000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 1 });
    expect(state.reinsertionCounts[1]).toBe(2);
    expect(state.queue.map((c) => c.id)).toEqual([6, 1]);

    // Clear 6
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 1200 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 3 });

    // Card 1 returns; 3rd Again re-inserts (cap = 3)
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 2100 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 1 });
    expect(state.reinsertionCounts[1]).toBe(MAX_AGAIN_REINSERTIONS);
    expect(state.queue.map((c) => c.id)).toEqual([1]);

    // 4th Again on Card 1 MUST NOT re-insert again -> session finishes
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 1900 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 1 });
    expect(state.queue).toHaveLength(0);
    expect(state.phase).toBe("summary");
    expect(state.reinsertionsTotal).toBe(3);
  });

  it("computes first-attempt accuracy, average, median, slowest 3, and preserves in-order pending queue", () => {
    const cards = [makeCard(10, false), makeCard(20, true), makeCard(30, true), makeCard(40, true)];
    let state = studySessionReducer(INITIAL_SESSION_STATE, {
      type: "INIT_SUCCESS",
      payload: makeQueuePayload(cards),
    });

    // Double-rate / rate-before-reveal guard
    const ignored = studySessionReducer(state, { type: "RATE_CARD", rating: 3 });
    expect(ignored).toBe(state);

    // Card 10: Again (1) at 5000ms
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 5000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 1 });

    // Card 20: Good (3) at 2000ms
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 2000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 3 });

    // Card 30: Hard (2) at 8000ms
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 8000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 2 });

    // Card 40: Easy (4) at 1000ms
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 1000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 4 });

    // Card 10 re-appears: Good (3) at 3000ms
    state = studySessionReducer(state, { type: "REVEAL_CARD", reactionMs: 3000 });
    state = studySessionReducer(state, { type: "RATE_CARD", rating: 3 });

    expect(state.phase).toBe("summary");
    expect(state.pendingSubmissions.map((p) => [p.clientSeq, p.itemId, p.rating])).toEqual([
      [1, 10, 1],
      [2, 20, 3],
      [3, 30, 2],
      [4, 40, 4],
      [5, 10, 3],
    ]);

    const stats = computeSessionStats(state);
    // 4 unique cards; 3 passed on first attempt (20, 30, 40), 1 failed on first attempt (10) => 75%
    expect(stats.uniqueCardsRated).toBe(4);
    expect(stats.totalReviews).toBe(5);
    expect(stats.accuracyPercent).toBe(75);
    // Times sorted: [1000, 2000, 3000, 5000, 8000] => median 3000, avg 3800
    expect(stats.medianReactionMs).toBe(3000);
    expect(stats.avgReactionMs).toBe(3800);
    expect(stats.slowestCards.map((c) => c.itemId)).toEqual([30, 10, 20]);

    // Completing seq 1 pops only seq 1 in order
    state = studySessionReducer(state, {
      type: "SUBMIT_SUCCESS",
      clientSeq: 1,
      headword: "Word10",
      response: {
        item_id: 10,
        due: "2026-12-01T15:00:00Z",
        scheduled_days: 0,
        state: 1,
        state_label: "Learning",
        speed_gate_applied: false,
        is_leech: false,
        lapses: 0,
        reps: 1,
        streak: { current: 3, longest: 4, last_study_date: "2026-12-01" },
      },
    });
    expect(state.pendingSubmissions.map((p) => p.clientSeq)).toEqual([2, 3, 4, 5]);
  });
});
