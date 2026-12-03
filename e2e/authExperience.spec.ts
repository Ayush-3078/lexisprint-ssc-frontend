import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { registerViaOtpAndSignIn } from "./authHelpers";

const TEST_EMAIL = `e2e_auth_${Date.now()}@e2e.lexisprint.local`;
const TEST_PASSWORD = "StrongAuth!Password9";
const SCREENSHOT_DIR = path.resolve("e2e", "screenshots", "auth");
const PYTHON_EXE = path.resolve("..", "backend", "venv", "Scripts", "python.exe");
const MANAGE_PY = path.resolve("..", "backend", "manage.py");

function attachRuntimeErrorGuards(page: Page, errors: string[]) {
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Expected 401/403 from intentional wrong-password or unauthenticated tests is not a crash
      if (!text.includes("401") && !text.includes("Failed to load resource")) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe.serial("Step 10 Auth Experience E2E, Visuals, Perf & A11y", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test.afterAll(() => {
    execFileSync(PYTHON_EXE, [MANAGE_PY, "cleanup_e2e_user", TEST_EMAIL], {
      stdio: "inherit",
    });
  });

  test("1. Captures 12 light/dark responsive auth screenshots + mid-flip + mascot states + measures LCP/CLS/FPS", async ({
    browser,
  }) => {
    const context = await browser.newContext({ colorScheme: "light" });
    const page = await context.newPage();
    const errors: string[] = [];
    attachRuntimeErrorGuards(page, errors);

    const viewports = [
      { width: 375, height: 812, suffix: "375" },
      { width: 768, height: 1024, suffix: "768" },
      { width: 1440, height: 900, suffix: "1440" },
    ];

    for (const route of ["login", "register"] as const) {
      for (const theme of ["light", "dark"] as const) {
        await page.goto(`/${route}`);
        await page.waitForSelector('[data-testid="auth-theme-toggle"]');
        const isCurrentlyDark = await page.evaluate(() =>
          document.documentElement.classList.contains("dark"),
        );
        if ((theme === "dark") !== isCurrentlyDark) {
          await page.getByTestId("auth-theme-toggle").click();
          await page.waitForTimeout(300);
        }

        for (const vp of viewports) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(120);
          await assertNoHorizontalOverflow(page);
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `${route}-${theme}-${vp.suffix}.png`),
            fullPage: false,
          });
        }
      }
    }

    // Extra responsive widths + landscape phone + 200% zoom
    for (const vp of [
      { width: 320, height: 568 },
      { width: 667, height: 375 },
      { width: 1024, height: 768 },
      { width: 1920, height: 1080 },
      { width: 720, height: 450 }, // 200% zoom equivalent width
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/login");
      await expect(page.getByLabel("Email")).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }

    // Capture mid-flip / flipped stage card + measure LCP, CLS, and 30-frame delta at 1440px
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();

    const perf = await page.evaluate(async () => {
      const nav = performance.getEntriesByType("navigation")[0] as
        | PerformanceNavigationTiming
        | undefined;
      const paintEntries = performance.getEntriesByType("paint");
      const fcp = paintEntries.find((e) => e.name === "first-contentful-paint")?.startTime ?? 0;

      let lcp = 0;
      let cls = 0;
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          if (entries.length > 0) {
            lcp = entries[entries.length - 1].startTime;
          }
        });
        lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });

        const clsObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as Array<
            PerformanceEntry & { hadRecentInput?: boolean; value?: number }
          >) {
            if (!entry.hadRecentInput && entry.value) {
              cls += entry.value;
            }
          }
        });
        clsObserver.observe({ type: "layout-shift", buffered: true });
      } catch {
        // Fallback if observer type unsupported
      }

      // Measure 30 rAF intervals during CSS stage animations
      const deltas: number[] = [];
      let last = performance.now();
      for (let i = 0; i < 30; i++) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        const now = performance.now();
        deltas.push(now - last);
        last = now;
      }
      const avgFrameMs = deltas.reduce((a, b) => a + b, 0) / deltas.length;
      return {
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        fcpMs: Math.round(fcp),
        lcpMs: Math.round(lcp || fcp),
        cls: Number(cls.toFixed(4)),
        avgFrameMs: Number(avgFrameMs.toFixed(2)),
      };
    });
    console.log("AUTH_PERF_METRICS:", JSON.stringify(perf));
    expect(perf.lcpMs).toBeLessThanOrEqual(2000);
    expect(perf.cls).toBeLessThanOrEqual(0.05);

    // Wait up to 5s for FlashcardStage auto-flip (4000ms) and capture flipped state
    await expect(page.getByTestId("flashcard-stage-card")).toHaveAttribute(
      "data-flipped",
      "true",
      { timeout: 6000 },
    );
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "stage-mid-flip.png"),
      fullPage: false,
    });

    // Mascot shy -> peeking -> oops captures
    const passwordInput = page.getByLabel("Password", { exact: true });
    await passwordInput.focus();
    await expect(page.getByTestId("spark-mascot")).toHaveAttribute("data-mood", "shy");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mascot-shy.png"),
      fullPage: false,
    });

    await page.getByRole("button", { name: /Show password/i }).click();
    await expect(page.getByTestId("spark-mascot")).toHaveAttribute("data-mood", "peeking");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mascot-peeking.png"),
      fullPage: false,
    });

    await page.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(page.getByTestId("spark-mascot")).toHaveAttribute("data-mood", "oops");
    await page.waitForTimeout(180);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "mascot-oops.png"),
      fullPage: false,
    });

    await context.close();
    expect(errors).toEqual([]);
  });

  test("2. Theme no-flash persistence across reload + reduced-motion static scene", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors: string[] = [];
    attachRuntimeErrorGuards(page, errors);

    // Record dark-class state at DOMContentLoaded (after index.html inline script, before React hydration)
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __darkAtDomReady?: boolean }).__darkAtDomReady =
          document.documentElement.classList.contains("dark");
      });
    });

    await page.goto("/login");
    await page.getByTestId("auth-theme-toggle").click();
    await expect.poll(() =>
      page.evaluate(() => document.documentElement.classList.contains("dark")),
    ).toBe(true);

    await page.reload();
    await page.waitForLoadState("domcontentloaded");
    const darkAtBoot = await page.evaluate(
      () => (window as unknown as { __darkAtDomReady?: boolean }).__darkAtDomReady,
    );
    expect(darkAtBoot).toBe(true);

    // Under reducedMotion: reduce, animations on stage card should be disabled
    const animName = await page.evaluate(() => {
      const el = document.querySelector(".animate-stage-float");
      return el ? getComputedStyle(el).animationName : "none";
    });
    expect(animName).toBe("none");

    await context.close();
    expect(errors).toEqual([]);
  });

  test("3. OTP Register -> Login -> Onboarding survey -> Dashboard progress & Profile -> Already-logged-in redirect -> Wrong password -> Mobile Login", async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors: string[] = [];
    attachRuntimeErrorGuards(page, errors);

    await registerViaOtpAndSignIn(page, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      name: "Auth E2E",
    });

    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 10000 });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "onboarding-dark-1440.png"),
      fullPage: true,
    });
    await page.getByLabel(/Everyday Fluency/i).check({ force: true });
    await page.getByLabel(/Intermediate/i).check({ force: true });
    await page.getByLabel(/Regular/i).check({ force: true });
    await page.getByRole("button", { name: /Start my LexiSprint/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10000 });
    await expect(page.getByText(/Overall Vocabulary Progress/i)).toBeVisible();
    await expect(page.getByText(/FE: OK/i)).toHaveCount(0);

    // Already-logged-in user visiting /login is sent straight back to Home dashboard
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10000 });

    // Separate Profile page shows verified badge & learner background/goals
    await page.goto("/profile");
    await expect(page.getByText(/✓ Email Verified/i)).toBeVisible();
    await page.getByLabel(/What I already know comfortably/i).fill("Core everyday verbs");
    await page.getByRole("button", { name: /Save Profile/i }).click();
    await expect(page.getByText(/Learner profile saved/i)).toBeVisible();

    await page.getByRole("button", { name: /Logout/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Wrong password server error -> friendly copy + oops mood
    await page.getByLabel(/^Email$/i).fill(TEST_EMAIL);
    await page.getByLabel(/^Password$/i).fill("WrongPassword123!");
    await page.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(page.getByText(/Invalid email or password\./i)).toBeVisible();
    await expect(page.getByTestId("spark-mascot")).toHaveAttribute("data-mood", "oops");

    // Keyboard-only login using Tab & Enter on a fresh page at mobile viewport
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login");
    await page.getByLabel(/^Email$/i).focus();
    await page.keyboard.type(TEST_EMAIL);
    await page.keyboard.press("Tab");
    await page.keyboard.type(TEST_PASSWORD);
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10000 });
    await assertNoHorizontalOverflow(page);

    await context.close();
    expect(errors).toEqual([]);
  });
});
