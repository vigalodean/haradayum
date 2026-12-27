import { expect, test } from "@playwright/test";

// The main loop in demo mode: fill the board, tick a habit, write about it.
test("goal, theme, action, tick and journal", async ({ page }) => {
  await page.goto("/board");
  const panel = page.getByRole("region", { name: "Selected box" });
  await panel.locator("textarea").first().fill("Publish a photo book");
  await expect(page.getByRole("button", { name: "Main goal: Publish a photo book" })).toBeVisible();

  await page.getByRole("button", { name: "Theme: empty" }).first().click();
  await panel.locator("textarea").first().fill("Craft");
  await expect(page.getByRole("button", { name: /copy of the theme: Craft/ })).toBeVisible();

  await page.getByRole("button", { name: "Action: empty" }).first().click();
  await panel.locator("textarea").first().fill("Shoot every Sunday");
  await panel.getByLabel(/Track as a habit/).check();

  await page.getByRole("link", { name: "Habits" }).click();
  const dot = page.locator(".dot-btn:not([disabled])").last();
  await dot.click();
  await expect(dot).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("How did it go?").fill("Shot the market at dawn.");
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Shot the market at dawn.")).toBeVisible();
});
