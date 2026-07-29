import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("primary route and observatory flow", async ({ page }, testInfo) => {
  await page.goto("/command");
  await expect(page.getByRole("heading", { name: "AstraSetu Command Deck" })).toBeAttached();
  await expect(page.getByRole("heading", { name: /Moon is/i })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("link", { name: "Observe the Moon" }).click();
  await expect(page.locator(".obs-dome")).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", {
    name: testInfo.project.name.includes("mobile") ? /Create Observation Plan/ : "Log plan to Notebook",
  }).click();
  await expect(page.getByText("Notebook entry saved")).toBeVisible();
});

test("mobile navigation is bounded and more sheet is keyboard accessible", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"), "Mobile-only contract");
  await page.goto("/atlas");
  const navigation = page.getByRole("navigation", { name: "Primary mobile" });
  await expect(navigation.getByRole("link")).toHaveCount(5);
  await page.getByRole("button", { name: "Open more navigation" }).click();
  await expect(page.getByRole("dialog", { name: "More" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "More" })).toBeHidden();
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
    await expect(page.locator("h1")).toBeAttached();
    await expect(page.locator(route === "/command" ? ".cmd-timeline article" : ".obs-dome").first()).toBeVisible({ timeout: 45_000 });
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
