import { expect, type Page } from "@playwright/test";

export async function registerViaOtpAndSignIn(
  page: Page,
  opts: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    name?: string;
  },
) {
  const parts = (opts.name || "E2E Learner").trim().split(/\s+/);
  const first = opts.firstName || parts[0] || "E2E";
  const last = opts.lastName || parts.slice(1).join(" ") || "Learner";

  await page.goto("/register");
  await page.getByLabel(/^First name$/i).fill(first);
  await page.getByLabel(/^Surname$/i).fill(last);
  await page.getByLabel(/^Email$/i).fill(opts.email);

  const otpPromise = page.waitForResponse(
    (res) =>
      res.url().includes("/api/auth/register/request-otp/") &&
      res.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Send 6-digit code/i }).click();
  const otpResp = await otpPromise;
  expect(otpResp.status()).toBe(200);
  const otpJson = (await otpResp.json()) as { dev_otp_preview?: string };

  await expect(page.getByRole("heading", { name: /Verify your email/i })).toBeVisible();
  if (otpJson.dev_otp_preview) {
    await page.getByRole("button", { name: /Auto-fill/i }).click();
  }
  await page.getByRole("button", { name: /Verify code/i }).click();

  await expect(page.getByRole("heading", { name: /Set your password/i })).toBeVisible();
  await page.getByLabel(/^Create password$/i).fill(opts.password);
  await page.getByLabel(/^Confirm password$/i).fill(opts.password);
  await page.getByRole("button", { name: /Create verified account/i }).click();

  await expect(page).toHaveURL(/\/login$/, { timeout: 10000 });
  await expect(page.getByText(/email is verified/i)).toBeVisible();
  await page.getByLabel(/^Password$/i).fill(opts.password);
  await page.getByRole("button", { name: /^Sign in$/i }).click();
}
