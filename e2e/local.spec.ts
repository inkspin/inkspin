import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { createPublicClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { cta } from "./helpers";

/**
 * Local chain mode through the real UI with the built-in test wallet (chain 31337 only).
 * Needs a seeded chain: `npm run chain:up` (or chain:start + chain:seed). Skipped otherwise.
 */
const manifest = existsSync("deployments/local.json") ? JSON.parse(readFileSync("deployments/local.json", "utf8")) : null;
const ERC20 = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] }] as const;
// Anvil account #2's public test key: used only to compute its address for balance checks.
const P2 = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a").address;

let bot: ChildProcess | null = null;
let up = false;

test.beforeAll(async () => {
  if (!manifest) return;
  try {
    const client = createPublicClient({ transport: http(manifest.rpcUrl) });
    up = ((await client.getCode({ address: manifest.machine })) ?? "0x").length > 2;
  } catch {}
  if (up) bot = spawn("npx", ["tsx", "scripts/randomness/revealer.ts"], { env: { ...process.env, INKSPIN_LOCAL_RPC: manifest.rpcUrl, INKSPIN_PROVIDER_DELAY_MS: "1500" }, stdio: "ignore", detached: true });
});
test.afterAll(() => {
  if (bot?.pid) {
    try {
      process.kill(-bot.pid, "SIGTERM");
    } catch {}
  }
});

async function enterLocal(page: Page, account: number) {
  await page.goto("/");
  await page.getByTestId("wallet-menu").click();
  await page.getByTestId("mode-local").click();
  await expect(page.getByTestId("wallet-panel")).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("local-account").selectOption(String(account));
  await page.getByTestId("connect-app.inkspin.localtestwallet").click();
  await expect(page.getByTestId("wallet-address")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("mode-chip").first()).toHaveText("Local chain · Test tokens");
}

/** Answer exactly one wallet prompt and wait for it to go away (or be replaced by the next one). */
async function answer(page: Page, testId: "local-approve" | "local-reject") {
  const prompt = page.getByTestId("local-wallet-prompt");
  await expect(prompt).toBeVisible({ timeout: 30_000 });
  const id = await prompt.getAttribute("data-request");
  await page.getByTestId(testId).click();
  await expect(page.locator(`[data-testid="local-wallet-prompt"][data-request="${id}"]`)).toHaveCount(0);
}
const approve = (page: Page) => answer(page, "local-approve");

/**
 * Spin and approve whatever the wallet asks (the exact $5 approval if no allowance is left
 * over from an earlier aborted attempt, then the request) until the draw is accepted.
 */
async function spinAndApprove(page: Page) {
  // The chain persists between runs: a capsule this account left unopened earlier is waiting.
  await expect(cta(page)).toHaveText(/Spin · \$5|Open capsule/, { timeout: 20_000 });
  for (let i = 0; i < 8 && (await cta(page).innerText()) === "Open capsule"; i++) {
    await cta(page).click();
    await page.getByTestId("reveal-skip").click().catch(() => {});
    await page.getByTestId("reveal-close").click();
    await expect(page.getByTestId("reveal")).toHaveCount(0);
    await expect(cta(page)).toHaveText(/Spin · \$5|Open capsule/);
    await page.waitForTimeout(300);
  }
  await expect(cta(page)).toHaveText("Spin · $5");
  await cta(page).click();
  for (let i = 0; i < 3; i++) {
    const prompt = page.getByTestId("local-wallet-prompt");
    const accepted = page.getByText("Draw in progress");
    await expect(prompt.or(accepted).first()).toBeVisible({ timeout: 30_000 });
    if (!(await prompt.isVisible())) return;
    await answer(page, "local-approve");
  }
}


test.describe("local chain mode", () => {
  test.beforeEach(() => test.skip(!up, "no seeded local chain"));

  test("no signature on load; rejection uses nothing; wrong network is caught and recovered", async ({ page }) => {
    await enterLocal(page, 1);
    await expect(page.getByTestId("local-wallet-prompt")).toHaveCount(0);
    await expect(page.getByTestId("warning")).toContainText("commit-reveal");
    await expect(cta(page)).toHaveText("Spin · $5");
    const before = await page.getByTestId("remaining").locator("strong").first().innerText();

    // reject the very first wallet request (the exact $5 approval)
    await cta(page).click();
    await answer(page, "local-reject");
    await expect(page.getByTestId("status-line")).toContainText("You rejected the request");
    await expect(cta(page)).toHaveText("Spin · $5");
    expect(await page.getByTestId("remaining").locator("strong").first().innerText()).toBe(before);

    // wrong network
    await page.getByTestId("wallet-menu").click();
    await page.getByTestId("local-wrong-chain").click();
    await expect(page.getByTestId("wrong-chain")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cta(page)).toBeDisabled();
    await expect(page.getByTestId("status-line")).toContainText("wrong network");
    await page.getByTestId("wallet-menu").click();
    await page.getByTestId("switch-network").click();
    await expect(page.getByTestId("wrong-chain")).toHaveCount(0);
    // disconnect and reconnect
    await page.getByTestId("disconnect").click();
    await expect(page.getByTestId("wallet-address")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("status-line")).toContainText("Connect a wallet");
  });

  test("paid draw: approve $5 → request → delayed result → open → verify → claim → reload", async ({ page }) => {
    test.setTimeout(120_000);
    const client = createPublicClient({ transport: http(manifest.rpcUrl) });
    const usdc = manifest.entry.token as `0x${string}`;
    const usdcBefore = await client.readContract({ address: usdc, abi: ERC20, functionName: "balanceOf", args: [P2] });

    await enterLocal(page, 2);
    await spinAndApprove(page); // exact $5 approval (if needed), then the draw request
    // asynchronous: a calm waiting state with a real status, never a result yet
    await expect(page.getByTestId("status-line")).toContainText(/Draw accepted|Random word received/, { timeout: 20_000 });
    await expect(cta(page)).toHaveText("Draw in progress");
    await expect(page.getByTestId("reveal")).toHaveCount(0);

    await expect(cta(page)).toHaveText("Open capsule", { timeout: 40_000 });
    await cta(page).click();
    await page.getByTestId("reveal-skip").click().catch(() => {});
    await expect(page.getByTestId("claim-panel")).toBeVisible();
    const symbol = (await page.getByTestId("reveal").locator("h2").first().innerText()).split(/\s/)[0];
    const prize = manifest.tokens.find((t: { symbol: string }) => t.symbol === symbol);
    const prizeBefore = await client.readContract({ address: prize.address, abi: ERC20, functionName: "balanceOf", args: [P2] });

    // claims are never auto-signed
    await expect(page.getByTestId("local-wallet-prompt")).toHaveCount(0);
    await page.getByTestId("claim-button").click();
    await approve(page);
    await expect(page.getByTestId("claim-done")).toBeVisible({ timeout: 20_000 });
    const prizeAfter = await client.readContract({ address: prize.address, abi: ERC20, functionName: "balanceOf", args: [P2] });
    expect((prizeAfter - prizeBefore).toString()).toBe(prize.amountPerCapsule);
    // exactly $5 left the wallet for entry (plus the prize if the prize was USDC itself)
    const usdcAfter = await client.readContract({ address: usdc, abi: ERC20, functionName: "balanceOf", args: [P2] });
    const expected = usdcBefore - BigInt(manifest.entry.price) + (prize.address === usdc ? BigInt(prize.amountPerCapsule) : 0n);
    expect(usdcAfter).toBe(expected);

    // receipt survives a reload and verifies from chain events
    await page.getByRole("link", { name: "Receipt" }).click();
    await expect(page.getByTestId("chain-evidence")).toContainText(manifest.machine);
    const url = page.url();
    await page.goto("/");
    await page.goto(url);
    await expect(page.getByTestId("claim-done")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("verify-link").click();
    await page.getByTestId("verify-run").click();
    await expect(page.getByTestId("verify-result")).toHaveAttribute("data-kind", "match", { timeout: 20_000 });
    await expect(page.getByTestId("verify-result")).toContainText("Hash-chain reveal matches the commitment");
    await expect(page.getByTestId("verify-result")).toContainText("could withhold");
    await page.goto("/inkbook");
    await expect(page.getByTestId(`stamp-${symbol}`)).toHaveAttribute("data-collected", "1");
  });

  test("leaving mid-draw: the settled capsule is waiting on return", async ({ page }) => {
    test.setTimeout(120_000);
    await enterLocal(page, 3);
    await spinAndApprove(page);
    await expect(cta(page)).toHaveText("Draw in progress", { timeout: 20_000 });
    await page.goto("/how-it-works");
    await page.waitForTimeout(5000);
    await page.goto("/");
    await expect(cta(page)).toHaveText("Open capsule", { timeout: 40_000 });
    await page.goto("/activity");
    await expect(page.getByTestId("outstanding")).toContainText(/unopened capsule/);
  });
});
