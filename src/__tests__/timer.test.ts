import { describe, expect, it } from "vitest";
import { createPauseableTimer, getSpeedBand } from "../features/study/timer";

describe("createPauseableTimer", () => {
  it("pauses while tab is hidden and excludes hidden duration on stop", () => {
    let now = 1000;
    const timer = createPauseableTimer({ now: () => now });

    timer.start();
    now += 2200; // 2.2s active
    expect(timer.elapsedMs()).toBe(2200);

    // Tab hidden for 15 seconds
    timer.pause();
    expect(timer.isPaused()).toBe(true);
    now += 15000;
    expect(timer.elapsedMs()).toBe(2200);

    // Tab visible again for 1.3s
    timer.resume();
    expect(timer.isPaused()).toBe(false);
    now += 1300;
    expect(timer.stop()).toBe(3500);
  });

  it("maps reactionMs to fast, moderate, and slow speed bands", () => {
    expect(getSpeedBand(3999).band).toBe("fast");
    expect(getSpeedBand(4000).band).toBe("moderate");
    expect(getSpeedBand(10000).band).toBe("moderate");
    expect(getSpeedBand(10001).band).toBe("slow");
  });
});
