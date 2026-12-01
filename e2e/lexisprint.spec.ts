import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const TEST_EMAIL = `e2e_${Date.now()}@e2e.lexisprint.local`;
const TEST_PASSWORD = "StrongSSC!Password9";
const STORAGE_STATE_PATH = path.resolve("test-results", ".e2e-storage-state.json");
const PYTHON_EXE = path.resolve("..", "backend", "venv", "Scripts", "python.exe");
const MANAGE_PY = path.resolve("..", "backend", "manage.py");

function parseClockSeconds(mmss: string): number {
  const [m, s] = mmss.trim().split(":").map(Number);
  return m * 60 + s;
}

function attachUnhandledErrorGuard(page: Page, errors: string[]) {
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
}

test.describe.serial("LexiSprint SSC Full Browser E2E", () => {
  test.beforeAll(() => {
    fs.mkdirSync(path.dirname(STORAGE_STATE_PATH), { recursive: true });
  });

  test.afterAll(() => {
    if (fs.existsSync(STORAGE_STATE_PATH)) {
      fs.unlinkSync(STORAGE_STATE_PATH);
    }
    execFileSync(PYTHON_EXE, [MANAGE_PY, "cleanup_e2e_user", TEST_EMAIL], {
      stdio: "inherit",
    });
  });

  test("1. Register, complete onboarding, and verify initial dashboard counts", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/register");
    await page.getByLabel(/Name/i).fill("E2E Aspirant");
    await page.getByLabel(/^Email$/i).fill(TEST_EMAIL);
    await page.getByLabel(/^Password$/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByLabel(/Synonyms & Everyday Fluency/i).check({ force: true });
    await page.getByRole("button", { name: /Start my LexiSprint/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening), E2E Aspirant/i }),
    ).toBeVisible();

    // Set daily_new_limit = 5 in Settings so Test 2 completes a 5-card queue
    await page.goto("/settings");
    await page.getByLabel(/Daily new-card limit/i).fill("5");
    await page.getByRole("button", { name: /Save Preferences/i }).click();
    await expect(page.getByText(/Settings saved/i)).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: /5 reviews due/i })).toBeVisible();

    await context.storageState({ path: STORAGE_STATE_PATH });
    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("2. Full keyboard study session (Space, 1-4, B, Esc, Again re-queue, >10s speed gate, visibility pause)", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    // Install Playwright fake clock before visiting /study so performance.now() is controlled
    await page.clock.install();
    await page.goto("/study");

    await expect(page.getByRole("button", { name: /Show answer/i })).toBeVisible();

    // Card 1: toggle bookmark with B
    await page.keyboard.press("b");
    const bookmarkBtn = page.getByRole("button", { name: /bookmark/i });
    await expect(bookmarkBtn).toHaveAttribute("aria-pressed", "true");

    // Simulate hidden tab -> advance 15s -> unhide -> timer must stay paused (< 2s elapsed)
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.fastForward(15_000);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Good/i })).toBeVisible();
    await expect(page.getByText(/Slow recall: Easy will count as Good/i)).not.toBeVisible();

    // Rate Good (3)
    await page.keyboard.press("3");
    await expect(page.getByRole("button", { name: /Show answer/i })).toBeVisible();

    // Card 2: Test Esc dialog open & close, then reveal and rate Again (1) so it re-queues
    const card2Headword = (await page.locator("main h2").first().textContent())?.trim() ?? "";
    expect(card2Headword.length).toBeGreaterThan(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();

    await page.keyboard.press("Space");
    await page.keyboard.press("1"); // Again -> re-queued at end
    await expect(page.getByRole("button", { name: /Show answer/i })).toBeVisible();

    // Card 3: Wait >10s using page.clock -> Space reveal -> verify speed-gate warning -> press 4 (Easy)
    await page.clock.fastForward(12_000);
    await page.keyboard.press("Space");
    await expect(page.getByText(/Slow recall: Easy will count as Good/i)).toBeVisible();
    await page.keyboard.press("4");
    await expect(page.getByText(/Speed gate applied/i)).toBeVisible();

    // Cards 4, 5, plus re-queued Card 2: finish with keyboard (Space + 3)
    let seenRequeuedCard2 = false;
    for (let step = 0; step < 3; step++) {
      await expect(page.getByRole("button", { name: /Show answer/i })).toBeVisible();
      const hw = (await page.locator("main h2").first().textContent())?.trim();
      if (hw === card2Headword) {
        seenRequeuedCard2 = true;
      }
      await page.keyboard.press("Space");
      await page.keyboard.press("3");
    }
    expect(seenRequeuedCard2).toBe(true);

    // Reached summary screen and wait for all pending reviews to sync
    await expect(page.getByRole("heading", { name: /Session Complete/i })).toBeVisible();
    await expect(page.getByText(/All reviews saved/i)).toBeVisible();

    await page.getByRole("link", { name: /Back to dashboard/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("link", { name: /0 reviews due/i })).toBeVisible();

    await context.storageState({ path: STORAGE_STATE_PATH });
    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("3. Timed 10-question quiz with mid-quiz reload resume, submit, and arithmetic check", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/quiz");
    await expect(page.getByRole("heading", { name: /Timed Vocabulary Quiz/i })).toBeVisible();
    await expect(page.getByText(/Everyday Quick Check/i)).toBeVisible();
    await page.getByLabel(/Standard Challenge/i).check({ force: true });
    await page.getByLabel(/Number of questions/i).fill("10");
    await page.getByRole("button", { name: /Start Timed Quiz/i }).click();

    await expect(page).toHaveURL(/\/quiz\/\d+$/);
    await expect(page.getByRole("timer")).toBeVisible();

    // Answer Q1, Q2, Q3 waiting for server save responses
    const answerKeys = ["a", "b", "c"];
    for (let i = 0; i < answerKeys.length; i++) {
      const savePromise = page.waitForResponse(
        (res) => res.url().includes("/answer/") && res.status() === 200,
      );
      await page.keyboard.press(answerKeys[i]);
      await savePromise;
      if (i < answerKeys.length - 1) {
        await page.getByRole("button", { name: /Next/i }).click();
      }
    }

    await expect(page.getByText(/Answered 3/i)).toBeVisible();
    const timerBefore = parseClockSeconds((await page.getByRole("timer").textContent()) ?? "00:00");

    // Refresh mid-quiz and confirm timer + saved answers resume
    await page.reload();
    await expect(page.getByText(/Answered 3/i)).toBeVisible();
    const timerAfter = parseClockSeconds((await page.getByRole("timer").textContent()) ?? "99:99");
    expect(timerAfter).toBeGreaterThan(0);
    expect(timerAfter).toBeLessThanOrEqual(timerBefore);

    // Submit quiz and check marks arithmetic on Result page
    await page.getByRole("button", { name: /Submit Quiz/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Confirm Submit/i }).click();

    await expect(page).toHaveURL(/\/quiz\/\d+\/result$/);
    await expect(page.getByRole("heading", { name: /Results/i })).toBeVisible();

    const formulaText = (await page.locator("text=/× \\+2/").first().textContent()) ?? "";
    const match = formulaText.match(/\((\d+) × \+2\) − \((\d+) × 0\.5\) \+ \((\d+) × 0\) = ([-\d.]+) \/ 20/);
    expect(match).not.toBeNull();
    if (match) {
      const correct = Number(match[1]);
      const wrong = Number(match[2]);
      const skipped = Number(match[3]);
      const reportedScore = Number(match[4]);
      expect(correct + wrong + skipped).toBe(10);
      expect(reportedScore).toBeCloseTo(correct * 2 - wrong * 0.5, 2);
    }

    await context.storageState({ path: STORAGE_STATE_PATH });
    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("4. Library debounced search, type filter, detail page, and bookmark toggle", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/library");
    await page.getByPlaceholder(/search word/i).fill("obdur");
    await page.getByLabel(/Filter by item type/i).selectOption("synonym");

    const obdurateLink = page.getByRole("link", { name: /Obdurate/i }).first();
    await expect(obdurateLink).toBeVisible();
    await obdurateLink.click();

    await expect(page).toHaveURL(/\/library\/\d+$/);
    await expect(page.getByRole("heading", { name: "Obdurate" })).toBeVisible();

    const bmBtn = page.getByRole("button", { name: /Bookmark/i });
    const wasBookmarked = (await bmBtn.textContent())?.includes("★");
    await bmBtn.click();
    await expect(bmBtn).toContainText(wasBookmarked ? "☆ Bookmark" : "★ Bookmarked");

    await context.storageState({ path: STORAGE_STATE_PATH });
    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("5. Analytics and Settings render with data; dark mode persists across reload", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: /Learning Analytics/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /12-Week Study Heatmap/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Reviews per Day/i })).toBeVisible();
    await expect(page.getByText(/No study history yet/i)).not.toBeVisible();

    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: /Settings & Data Portability/i })).toBeVisible();

    const darkToggle = page.getByRole("checkbox");
    const wasChecked = await darkToggle.isChecked();
    await darkToggle.setChecked(!wasChecked);
    await page.getByRole("button", { name: /Save Preferences/i }).click();
    await expect(page.getByText(/Settings saved/i)).toBeVisible();

    await page.reload();
    await expect(page.getByRole("checkbox")).toBeChecked({ checked: !wasChecked });
    const hasDarkClass = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(hasDarkClass).toBe(!wasChecked);

    await context.close();
    expect(pageErrors).toEqual([]);
  });
});
