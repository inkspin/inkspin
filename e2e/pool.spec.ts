import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

/**
 * The prize pool in a real browser against the seeded local chain (npm run chain:up), using the
 * built-in local test wallet. Skipped when no local pool is reachable.
 */
const file = path.resolve(import.meta.dirname, "../deployments/local-pool.json");
let up = false;
if (existsSync(file)) {
  const dep = JSON.parse(readFileSync(file, "utf8"));
  try {
    const r = await fetch(dep.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [dep.pool, "latest"] }) });
    up = ((await r.json()).result ?? "0x").length > 2;
  } catch {}
}

test.skip(!up, "no seeded local pool");

async function connect(page: Page, account: number) {
  await page.getByTestId("wallet-button").first().click();
  await page.getByTestId("local-account").selectOption(String(account));
  await page.getByTestId("connect-app.inkspin.localtestwallet").click();
  await expect(page.getByTestId("wallet-button").first()).toContainText("0x");
  await page.keyboard.press("Escape");
  await page.mouse.click(10, 300);
}

test("landing reads the live pool from the contract", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("hero-pool-card")).toContainText("Live");
  await expect(page.getByTestId("pool-prizes").getByTestId("prize-row")).toHaveCount(5);
  await expect(page.getByTestId("hero-pool-card")).toContainText("ETH a spin");
  await page.getByTestId("launch-app").click();
  await expect(page).toHaveURL(/\/app$/);
});

test("three spins in one transaction are revealed and paid to the wallet", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/app");
  await expect(page.getByTestId("carousel")).toBeVisible({ timeout: 20_000 });
  await connect(page, 2);
  await page.getByTestId("count-3").click();
  await expect(page.getByTestId("spin-total")).toHaveText("0.0018 ETH");
  const before = await page.getByTestId("spin-card").count();
  await page.getByTestId("spin-button").click();

  // First spin on this device: the 18+/terms/risk check.
  await expect(page.getByTestId("ack-continue")).toBeDisabled();
  for (const i of [0, 1, 2]) await page.getByTestId(`ack-${i}`).check();
  await page.getByTestId("ack-continue").click();

  await page.getByTestId("local-approve").click();
  await expect(page.getByTestId("spin-card")).toHaveCount(before + 1, { timeout: 30_000 });
  const newest = page.getByTestId("spin-card").first();
  await expect(newest).toHaveAttribute("data-state", "settled", { timeout: 45_000 });
  await expect(newest.getByTestId("spin-prizes").locator("li")).toHaveCount(3);

  // The machine lands every reel, then the reveal shows the same three prizes.
  const reveal = page.getByTestId("reveal");
  await expect(reveal).toBeVisible({ timeout: 20_000 });
  await expect(reveal.getByTestId("reveal-prizes").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("reel")).toHaveCount(3);
  for (const r of await page.getByTestId("reel").all()) await expect(r).toHaveAttribute("data-phase", "landed");
  const revealed = (await reveal.getByTestId("reveal-prizes").locator("li").allInnerTexts()).map((t) => t.split("\n").find((x) => x.startsWith("$")));
  const listed = (await newest.getByTestId("spin-prizes").locator("li").allInnerTexts()).map((t) => "$" + t.trim().split(/\s+/)[1]);
  expect(revealed.sort()).toEqual(listed.sort());
  await page.getByTestId("reveal-close").click();
  await expect(reveal).toBeHidden();
  await expect(page.getByTestId("machine")).toHaveAttribute("data-stage", "idle");
  await expect(page.getByTestId("spin-button")).toBeEnabled();
});

test("rejecting in the wallet charges nothing and says so", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("inkspin:ack:v1", "1"));
  await page.goto("/app");
  await expect(page.getByTestId("carousel")).toBeVisible({ timeout: 20_000 });
  await connect(page, 3);
  const before = await page.getByTestId("spin-card").count();
  await page.getByTestId("spin-button").click();
  await page.getByTestId("local-reject").click();
  await expect(page.getByTestId("spin-error")).toContainText("Nothing was sent");
  await expect(page.getByTestId("spin-card")).toHaveCount(before);
});

test("edition 3 pages lead to the pool", async ({ page }) => {
  for (const p of ["/inkbook", "/odds", "/verify", "/activity"]) {
    await page.goto(p);
    await expect(page).toHaveURL(/\/app$/);
  }
});

test("phone layout has no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const p of ["/", "/app", "/how-it-works", "/support"]) {
    await page.goto(p);
    await page.waitForTimeout(1500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${p} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
  }
});

test("how it works and support show their animated explainers", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByText("How a pull picks a prize")).toBeVisible();
  await expect(page.getByText("Fairness you can check")).toBeVisible();
  await page.goto("/support");
  await expect(page.getByText("What your spin status means")).toBeVisible();
  const faq = page.getByRole("button", { name: "Wrong network" });
  await faq.click();
  await expect(faq).toHaveAttribute("aria-expanded", "true");
});
