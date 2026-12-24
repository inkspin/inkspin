import { expect, type Page } from "@playwright/test";

export const cta = (page: Page) => page.getByTestId("cta");

export async function ready(page: Page, path = "/") {
  await page.goto(path);
  await expect(cta(page)).toBeEnabled();
}

/** Spin and wait for the capsule to rest in the tray. */
export async function spinToTray(page: Page) {
  await expect(cta(page)).toHaveText(/Spin · \$5/);
  await cta(page).click();
  await expect(cta(page)).toHaveText("Open capsule", { timeout: 15_000 });
}

/** Full pull: spin, open, wait for the result. Returns the symbol. */
export async function pull(page: Page, { skip = true } = {}): Promise<string> {
  await spinToTray(page);
  await cta(page).click();
  const reveal = page.getByTestId("reveal");
  await expect(reveal).toBeVisible();
  if (skip) {
    const s = page.getByTestId("reveal-skip");
    if (await s.isVisible().catch(() => false)) await s.click().catch(() => {});
  }
  await expect(page.getByTestId("reveal-close")).toBeVisible();
  const symbol = (await reveal.locator("h2").first().innerText()).split(/\s/)[0];
  return symbol;
}

export async function closeReveal(page: Page) {
  await page.getByTestId("reveal-close").click();
  await expect(page.getByTestId("reveal")).toBeHidden();
}

export async function remaining(page: Page): Promise<number> {
  return Number(await page.getByTestId("remaining").locator("strong").first().innerText());
}
