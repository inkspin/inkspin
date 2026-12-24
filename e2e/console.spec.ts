import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { createPublicClient, http } from "viem";

/**
 * Launch console, driven through the real UI on the local test chain with the built-in test
 * wallet: price → deploy (3 signatures) → get test tokens → fund every slot → open.
 * Every wallet prompt is approved by the test. Skipped without a seeded local chain.
 */
const manifest = existsSync("deployments/local.json") ? JSON.parse(readFileSync("deployments/local.json", "utf8")) : null;
let up = false;
test.beforeAll(async () => {
  if (!manifest) return;
  try {
    up = ((await createPublicClient({ transport: http(manifest.rpcUrl) }).getCode({ address: manifest.machine })) ?? "0x").length > 2;
  } catch {}
});

/** Approve wallet prompts until `done` is visible. */
async function approveUntil(page: Page, done: () => Promise<boolean>, max = 30) {
  for (let i = 0; i < max; i++) {
    if (await done()) return;
    const prompt = page.getByTestId("local-wallet-prompt");
    if (await prompt.isVisible().catch(() => false)) {
      const id = await prompt.getAttribute("data-request");
      await page.getByTestId("local-approve").click();
      await expect(page.locator(`[data-testid="local-wallet-prompt"][data-request="${id}"]`)).toHaveCount(0, { timeout: 15_000 });
    } else {
      await page.waitForTimeout(400);
    }
  }
  expect(await done()).toBe(true);
}

test("operator deploys, stocks and opens a new edition from the console", async ({ page }) => {
  test.skip(!up, "no seeded local chain");
  test.setTimeout(240_000);
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.getByTestId("wallet-menu").click();
  await page.getByTestId("mode-local").click();
  await expect(page.getByTestId("wallet-panel")).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("local-account").selectOption("5");
  await page.getByTestId("connect-app.inkspin.localtestwallet").click();
  await expect(page.getByTestId("wallet-address")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/operator");
  const consoleRoot = page.getByTestId("launch-console");
  await expect(consoleRoot).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("launch-budget")).toContainText("Spent so far");

  // 3. price + deploy (randomness contract, machine, link)
  await page.getByTestId("launch-price").click();
  await expect(page.getByTestId("launch-plan")).toBeVisible();
  await page.getByTestId("launch-deploy").click();
  await approveUntil(page, async () => (await page.getByTestId("launch-step-3").getAttribute("data-status")) === "done", 40);
  await expect(page.getByTestId("launch-step-3")).toContainText("New edition");

  // 5. test tokens for every slot
  const mintButtons = page.getByTestId("launch-procure").getByRole("button", { name: "Mint test tokens" });
  for (let i = 0; i < 5 && (await mintButtons.count()) > 0; i++) {
    const before = await mintButtons.count();
    await mintButtons.first().click();
    await approveUntil(page, async () => (await mintButtons.count()) < before, 20);
  }
  await expect(page.getByTestId("launch-step-5")).toHaveAttribute("data-status", "done", { timeout: 20_000 });

  // 6. fund every slot (exact approval + fund)
  const fundButtons = page.locator('[data-testid^="fund-"]');
  for (let i = 0; i < 6 && (await fundButtons.count()) > 0; i++) {
    const before = await fundButtons.count();
    await fundButtons.first().click();
    await approveUntil(page, async () => (await fundButtons.count()) < before, 20);
  }
  await expect(page.getByTestId("launch-step-6")).toHaveAttribute("data-status", "done", { timeout: 20_000 });

  // 7. open
  await expect(page.getByTestId("launch-open")).toBeEnabled({ timeout: 20_000 });
  await page.getByTestId("launch-open").click();
  await approveUntil(page, async () => await page.getByTestId("launch-open-done").isVisible().catch(() => false), 10);
  await expect(page.getByTestId("launch-open-done")).toContainText("Open on chain");
  // the ledger recorded every transaction this console sent
  await expect(page.getByTestId("launch-log")).toContainText("Open the edition: confirmed");
});
