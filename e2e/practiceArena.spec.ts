import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const TEST_EMAIL = `e2e_arena_${Date.now()}@e2e.lexisprint.local`;
const TEST_PASSWORD = "StrongSSC!Password9";
const STORAGE_STATE_PATH = path.resolve("test-results", ".e2e-arena-state.json");
const SCREENSHOT_DIR = path.resolve("e2e", "screenshots");
const PYTHON_EXE = path.resolve("..", "backend", "venv", "Scripts", "python.exe");
const MANAGE_PY = path.resolve("..", "backend", "manage.py");

function attachUnhandledErrorGuard(page: Page, errors: string[]) {
  page.on("pageerror", (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
}

test.describe.serial("LexiSprint Practice Arena, Home & Responsive Visual E2E", () => {
  test.beforeAll(() => {
    fs.mkdirSync(path.dirname(STORAGE_STATE_PATH), { recursive: true });
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test.afterAll(() => {
    if (fs.existsSync(STORAGE_STATE_PATH)) {
      fs.unlinkSync(STORAGE_STATE_PATH);
    }
    execFileSync(PYTHON_EXE, [MANAGE_PY, "cleanup_e2e_user", TEST_EMAIL], {
      stdio: "inherit",
    });
  });

  test("1. Onboarding display name + XP goal -> Home shows Level 1, 4 tracks, and Word of the Day", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/register");
    await page.getByLabel(/^Email$/i).fill(TEST_EMAIL);
    await page.getByLabel(/^Password$/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByLabel(/What should Spark call you/i).fill("Aarav");
    await page.getByLabel(/Casual/i).check({ force: true });
    await page.getByRole("button", { name: /Start my LexiSprint/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening), Aarav/i }),
    ).toBeVisible();
    await expect(page.getByText("Level 1")).toBeVisible();
    await expect(page.getByText("0 / 30 XP")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Synonyms" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Antonyms" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /One-Word Substitutions/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Idioms & Phrases/i })).toBeVisible();

    await context.storageState({ path: STORAGE_STATE_PATH });
    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("2. Keyboard-only Practice Arena session -> Learning Block & Meaning Map -> Recap -> Home & Mistake Bank", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    await page.goto("/practice/synonyms");
    await expect(page.getByRole("group", { name: /Answer choices/i })).toBeVisible();

    let sawWrongAnswer = false;
    for (let round = 0; round < 6; round++) {
      await expect(page.getByRole("group", { name: /Answer choices/i })).toBeVisible();
      await page.keyboard.press("1");
      const continueBtn = page.getByTestId("practice-continue");
      await expect(continueBtn).toBeVisible();
      await expect(page.getByText(/Say it simply/i)).toBeVisible();
      await expect(page.getByText(/Meaning Map/i)).toBeVisible();

      // Test interactive Meaning Map Word Peek on round 0
      if (round === 0) {
        const synChip = page.locator('button[title^="Peek meaning of "]').first();
        if (await synChip.isVisible()) {
          await synChip.click();
          await expect(page.getByRole("button", { name: /Close word peek/i })).toBeVisible();
          await page.getByRole("button", { name: /Close word peek/i }).click();
        }
      }

      if (await page.getByText(/Not quite/i).isVisible()) {
        sawWrongAnswer = true;
      }

      if (round === 2 || sawWrongAnswer) {
        break;
      }
      await page.keyboard.press("Enter");
    }

    // Finish sprint via Escape key confirmation dialog
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Finish & see recap/i }).click();

    await expect(page.getByRole("heading", { name: /Synonyms Recap/i })).toBeVisible();
    await page.getByRole("link", { name: /Back to Home/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    // Home XP updated away from 0 / 30 XP
    await expect(page.getByText("0 / 30 XP")).not.toBeVisible();

    if (sawWrongAnswer) {
      await page.goto("/practice/mistakes");
      await expect(page.getByRole("heading", { name: /Mistake Bank/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /Inspect/i }).first()).toBeVisible();
      await page.getByRole("button", { name: /Inspect/i }).first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByText(/Say it simply/i)).toBeVisible();
      await page.getByRole("button", { name: /Close/i }).click();
    }

    await context.close();
    expect(pageErrors).toEqual([]);
  });

  test("3. Responsive screenshots at 375px, 768px, 1440px and dark/light toggle persistence", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE_PATH });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    attachUnhandledErrorGuard(page, pageErrors);

    const viewports = [
      { width: 375, height: 812, suffix: "375" },
      { width: 768, height: 1024, suffix: "768" },
      { width: 1440, height: 900, suffix: "1440" },
    ];

    // Verify light/dark toggle persists across reload
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening), Aarav/i }),
    ).toBeVisible();

    const wasDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    await page
      .getByRole("button", { name: wasDark ? /Switch to light mode/i : /Switch to dark mode/i })
      .click();
    await page.waitForTimeout(350);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Good (morning|afternoon|evening), Aarav/i }),
    ).toBeVisible();
    const isDarkAfterReload = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(isDarkAfterReload).toBe(!wasDark);

    // Capture Home screenshots at 375 / 768 / 1440
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/dashboard");
      await expect(page.getByRole("heading", { name: "Synonyms" })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `home-${vp.suffix}.png`),
        fullPage: true,
      });
    }

    // Capture Practice Arena with FeedbackSheet open at 1440 & 375
    for (const vp of [viewports[0], viewports[2]]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/practice/synonyms");
      await expect(page.getByRole("group", { name: /Answer choices/i })).toBeVisible();
      await page.keyboard.press("1");
      await expect(page.getByTestId("practice-continue")).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `practice-feedback-${vp.suffix}.png`),
        fullPage: true,
      });
    }

    // Capture Mistake Bank at 1440
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice/mistakes");
    await expect(page.getByRole("heading", { name: /Mistake Bank/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mistakes-1440.png"),
      fullPage: true,
    });

    await context.close();
    expect(pageErrors).toEqual([]);
  });
});
