import { expect, test } from "@playwright/test";
import { cta } from "./helpers";

/** Visual QA captures: ready, reveal, Inkbook and odds at phone, tablet and desktop sizes. */
const SIZES = [
  ["phone", 390, 844],
  ["tablet", 768, 1024],
  ["desktop", 1440, 900],
] as const;

for (const [name, width, height] of SIZES) {
  test(`screenshots ${name} ${width}×${height}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(cta(page)).toBeEnabled();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `docs/screenshots/${name}-1-ready.png` });

    // a few quick pulls so the Inkbook has something in it
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (let i = 0; i < 5; i++) {
      await cta(page).click();
      await expect(cta(page)).toHaveText("Open capsule");
      await cta(page).click();
      await page.getByTestId("reveal-close").click();
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await cta(page).click();
    await expect(cta(page)).toHaveText("Open capsule", { timeout: 15_000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/screenshots/${name}-2-tray.png` });
    await cta(page).click();
    await expect(page.getByTestId("reveal-close")).toBeVisible();
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `docs/screenshots/${name}-3-reveal.png` });
    await page.getByTestId("reveal-close").click();

    await page.goto("/inkbook");
    await expect(page.getByTestId("inkbook-grid")).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/screenshots/${name}-4-inkbook.png`, fullPage: true });
    await page.goto("/odds");
    await expect(page.getByTestId("odds-table")).toBeVisible();
    await page.screenshot({ path: `docs/screenshots/${name}-5-odds.png`, fullPage: true });
  });
}
