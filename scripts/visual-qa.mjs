import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const baseURL = process.env.ASTRASETU_QA_URL ?? "http://127.0.0.1:3000";
const output = resolve(process.env.ASTRASETU_QA_OUTPUT ?? "artifacts/visual-qa");
const widths = (process.env.ASTRASETU_QA_WIDTHS ?? "390,768,1280,1440,1800")
  .split(",")
  .map(Number);
const routes = (process.env.ASTRASETU_QA_ROUTES ?? "/command,/observatory,/missions,/atlas,/lab,/settings")
  .split(",");
await mkdir(output, { recursive: true });

const browser = await chromium.launch();
const failures = [];
for (const width of widths) {
  const context = await browser.newContext({
    viewport: { width, height: width <= 390 ? 844 : width <= 768 ? 1024 : 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`${width}: console: ${message.text()}`);
  });
  page.on("pageerror", (error) => failures.push(`${width}: page: ${error.message}`));
  for (const route of routes) {
    await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle", timeout: 60_000 });
    await page.locator("h1").waitFor();
    const loading = page.getByText("Connecting local calculations and external providers…");
    if (await loading.isVisible().catch(() => false)) {
      await loading.waitFor({ state: "hidden", timeout: 45_000 });
    }
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) failures.push(`${width}: ${route}: horizontal overflow ${overflow}px`);
    const slug = route.slice(1);
    await page.screenshot({
      path: resolve(output, `${slug}-${width}.png`),
      fullPage: width <= 768,
    });
  }
  await context.close();
}
await browser.close();

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`Visual QA passed for ${routes.length} routes at ${widths.join(", ")}px.`);
