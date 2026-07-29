import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("primary route and observatory flow", async ({ page }) => {
  await page.goto("/command");
  await expect(page.getByRole("heading", { name: "Command Deck" })).toBeVisible();
  await expect(page.getByText("Your observatory timeline")).toBeVisible({ timeout: 45_000 });
  await page.getByRole("link", { name: /Plan tonight/i }).click();
  await expect(page.getByRole("heading", { name: "Night Observatory" })).toBeVisible();
  await page.getByRole("button", { name: "Calculate plan" }).click();
  await expect(page.getByText("Tonight's field")).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "observe", exact: true }).click();
  await expect(page.getByText(/Field console · red light/i)).toBeVisible();
});

test("mobile navigation is bounded and more sheet is keyboard accessible", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"), "Mobile-only contract");
  await page.goto("/atlas");
  const navigation = page.getByRole("navigation", { name: "Primary mobile" });
  await expect(navigation.getByRole("link")).toHaveCount(5);
  await page.getByRole("button", { name: "Open more navigation" }).click();
  await expect(page.getByRole("dialog", { name: "More instruments" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "More instruments" })).toBeHidden();
});

test("settings uses one explicit preference save", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Station label").fill("QA Observatory");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Observatory preferences saved")).toBeVisible();
});

test("@a11y command and observatory have no serious axe violations", async ({
  page,
}) => {
  for (const route of ["/command", "/observatory"]) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    const result = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      result.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      ),
    ).toEqual([]);
  }
});
