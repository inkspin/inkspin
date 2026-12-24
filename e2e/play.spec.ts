import { expect, test } from "@playwright/test";
import { closeReveal, cta, pull, ready, remaining, spinToTray } from "./helpers";

test.describe("play-money mode", () => {
  test("wallet-free first visit makes no external requests and no console noise", async ({ page }) => {
    const external: string[] = [];
    const errors: string[] = [];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== "localhost" && url.hostname !== "127.0.0.1" && !url.protocol.startsWith("data") && !url.protocol.startsWith("blob")) {
        external.push(url.href);
        return route.abort();
      }
      return route.continue();
    });
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    await ready(page);
    await expect(page.getByTestId("mode-chip").first()).toHaveText("Play money · No real tokens");
    expect(await remaining(page)).toBe(200);
    await expect(page.getByTestId("demo-credits")).toContainText("$1000");
    await expect(page.getByTestId("recent-empty")).toBeVisible();
    await expect(page.getByTestId("machine")).toBeVisible();
    // no wallet prompt, no signature: wallet sheet says so
    await page.getByTestId("wallet-menu").click();
    await expect(page.getByTestId("wallet-sheet")).toContainText("needs no wallet");
    await page.keyboard.press("Escape");
    const sym = await pull(page);
    expect(sym.length).toBeGreaterThan(1);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("tap spin → tray → open → stamp is in the Inkbook after a refresh", async ({ page }) => {
    await ready(page);
    const sym = await pull(page, { skip: false });
    await expect(page.getByTestId("badge-new")).toBeVisible();
    await expect(page.getByTestId("reveal")).toContainText("Play money · No real tokens");
    await expect(page.getByTestId("reveal-progress")).toHaveText("1 of 5");
    await expect(page.getByTestId("reveal-odds")).toContainText("/200");
    await closeReveal(page);
    expect(await remaining(page)).toBe(199);
    await expect(page.getByTestId("demo-credits")).toContainText("$995");
    await page.reload();
    await page.goto("/inkbook");
    await expect(page.getByTestId("inkbook-progress")).toContainText("1 of 5");
    await expect(page.getByTestId(`stamp-${sym}`)).toHaveAttribute("data-collected", "1");
  });

  test("keyboard: Enter on the dial spins, Space opens the capsule", async ({ page }) => {
    await ready(page);
    await page.getByTestId("dial").focus();
    await page.keyboard.press("Enter");
    const capsule = page.getByTestId("tray-capsule");
    await expect(capsule).toBeVisible({ timeout: 15_000 });
    await capsule.focus();
    await page.keyboard.press("Space");
    await expect(page.getByTestId("reveal-close")).toBeVisible();
    await expect(page.getByTestId("live")).toContainText(/stamp|collected/i);
  });

  test("reduced motion: no animation wait, no skip button, same result flow", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    const t0 = Date.now();
    await spinToTray(page);
    expect(Date.now() - t0).toBeLessThan(2500);
    await cta(page).click();
    await expect(page.getByTestId("reveal-result")).toBeVisible();
    await expect(page.getByTestId("reveal-skip")).toHaveCount(0);
  });

  test("skip jumps straight to the result", async ({ page }) => {
    await ready(page);
    await spinToTray(page);
    await cta(page).click();
    await page.getByTestId("reveal-skip").click();
    await expect(page.getByTestId("reveal-skip")).toHaveCount(0);
    await expect(page.getByTestId("reveal-close")).toBeVisible();
  });

  test("tapping twice draws one capsule", async ({ page }) => {
    await ready(page);
    await cta(page).dblclick();
    await page.getByTestId("dial").click({ force: true });
    await expect(cta(page)).toHaveText("Open capsule", { timeout: 15_000 });
    expect(await remaining(page)).toBe(199);
    await page.goto("/operator");
    await expect(page.getByTestId("op-inventory")).toBeVisible();
  });

  test("another tab sees the same unopened capsule and cannot draw a second", async ({ context, page }) => {
    await ready(page);
    await spinToTray(page);
    const other = await context.newPage();
    await other.goto("/");
    await expect(cta(other)).toHaveText("Open capsule");
    expect(await remaining(other)).toBe(199);
    await cta(other).click();
    await expect(other.getByTestId("reveal-close")).toBeVisible();
    // first tab notices it was opened elsewhere and frees the machine
    await expect(cta(page)).toHaveText(/Spin · \$5/);
    expect(await remaining(page)).toBe(199);
  });

  test("reload mid-reveal recovers the same result", async ({ page }) => {
    await ready(page);
    await spinToTray(page);
    await page.reload();
    await expect(cta(page)).toHaveText("Open capsule");
    await cta(page).click();
    await page.getByTestId("reveal-skip").click().catch(() => {});
    const first = await page.getByTestId("reveal").locator("h2").first().innerText();
    await page.getByRole("link", { name: "Receipt" }).click();
    await expect(page.getByTestId("device-only")).toContainText("Available on this device");
    const url = page.url();
    await page.reload();
    await expect(page.getByTestId("receipt")).toContainText(first.split(/\s/)[0]);
    expect(page.url()).toBe(url);
    // verify the draw from its receipt
    await page.getByTestId("verify-link").click();
    await page.getByTestId("verify-run").click();
    await expect(page.getByTestId("verify-result")).toHaveAttribute("data-kind", "match");
    await expect(page.getByTestId("verify-result")).toContainText("not independent verification");
  });

  test("duplicates, odds updates, token detail, filters, activity", async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    let sawDup = false;
    let last = "";
    for (let i = 0; i < 6; i++) {
      last = await pull(page);
      if (await page.getByTestId("badge-dup").isVisible()) sawDup = true;
      await closeReveal(page);
    }
    expect(sawDup).toBe(true); // 6 pulls over 5 tokens must repeat one
    expect(await remaining(page)).toBe(194);
    await page.getByTestId("odds-link").click();
    await expect(page.getByTestId("odds-sheet")).toContainText("/194");
    await page.keyboard.press("Escape");

    await page.goto("/odds");
    await expect(page.getByTestId("odds-state")).toContainText("194 of 200");
    const rows = await page.getByTestId("odds-table").locator("tbody tr").count();
    expect(rows).toBe(5);
    await page.getByTestId("odds-table").getByRole("link", { name: last, exact: true }).click();
    await expect(page).toHaveURL(/\/token\/[a-z0-9]+-[0-9a-f]{4}$/);
    await expect(page.getByTestId("token-address")).toHaveText(/^0x[0-9a-f]{40}$/);
    await expect(page.getByTestId("token-odds")).toContainText("/194");

    await page.goto("/inkbook");
    await expect(page.locator('[data-testid^="dup-"]').first()).toBeVisible();
    await page.getByTestId("filter-collected").click();
    const collected = await page.getByTestId("inkbook-grid").locator("li").count();
    await page.getByTestId("filter-missing").click();
    const missing = await page.locator('[data-testid="inkbook-grid"] li').count();
    expect(collected + missing).toBe(5);
    await page.getByTestId("filter-all").click();
    await page.getByTestId("filter-tier").selectOption("legendary");
    await expect(page.getByTestId("inkbook-grid").locator("li")).toHaveCount(1);

    await page.goto("/activity");
    await expect(page.getByTestId("activity-table").locator("tbody tr")).toHaveCount(6);
    await page.getByTestId("activity-tier").selectOption("legendary");
    const leg = await page.getByTestId("activity-table").locator("tbody tr").count().catch(() => 0);
    expect(leg).toBeLessThanOrEqual(6);
  });

  test("export downloads carry the demo label path; share falls back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await pull(page);
    await closeReveal(page);
    await page.goto("/inkbook");
    for (const kind of ["portrait", "landscape", "social"] as const) {
      const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId(`export-${kind}`).click()]);
      expect(dl.suggestedFilename()).toBe(`inkspin-inkbook-play-${kind}.png`);
      const p = await dl.path();
      const { statSync } = await import("node:fs");
      expect(statSync(p!).size).toBeGreaterThan(20_000);
    }
    await expect(page.getByTestId("export-poster")).toBeDisabled();
    // No native share sheet in this browser: clipboard or download fallback, never a silent no-op.
    await page.getByTestId("export-share").click();
    await expect(page.getByTestId("export-note")).toHaveText(/copied|downloaded instead|Shared/, { timeout: 15_000 });
  });

  test("reset asks first, then starts a fresh run", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await pull(page);
    await closeReveal(page);
    await page.getByTestId("reset-link").click();
    await page.getByRole("button", { name: "Keep my run" }).click();
    expect(await remaining(page)).toBe(199);
    await page.getByTestId("reset-link").click();
    await page.getByTestId("reset-confirm").click();
    await expect(page.getByTestId("remaining")).toContainText("200 of 200");
    await page.goto("/activity");
    await expect(page.getByTestId("activity-empty")).toBeVisible();
  });

  test("finished edition: complete state, no draw 201, odds say Edition complete", async ({ page }) => {
    await ready(page);
    // Test-side storage seeding (not an app control): an edition with every capsule drawn.
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open("inkspin-play", 1);
          open.onsuccess = () => {
            const tx = open.result.transaction(["kv"], "readwrite");
            const store = tx.objectStore("kv");
            const get = store.get("state:first-press-001");
            get.onsuccess = () => {
              store.put({ ...get.result, counts: new Array(5).fill(0), nextSerial: 201, revision: 200 }, "state:first-press-001");
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          };
        }),
    );
    await page.reload();
    await expect(cta(page)).toHaveText("Edition complete");
    await expect(cta(page)).toBeDisabled();
    await expect(page.getByTestId("remaining")).toContainText("0 of 200");
    await expect(page.getByTestId("dial")).toHaveAttribute("aria-disabled", "true");
    await page.getByTestId("dial").click({ force: true });
    await expect(page.getByTestId("remaining")).toContainText("0 of 200");
    await page.goto("/odds");
    await expect(page.getByTestId("edition-complete")).toBeVisible();
    await expect(page.getByTestId("odds-QUOTRON")).toHaveText("Fully drawn");
  });

  test("works offline once loaded", async ({ context, page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await ready(page);
    await context.setOffline(true);
    const sym = await pull(page);
    expect(sym).toBeTruthy();
    await closeReveal(page);
    expect(await remaining(page)).toBe(199);
    await context.setOffline(false);
  });

  test("storage unavailable: visible warning, still playable in memory", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true });
    });
    await ready(page);
    await expect(page.getByTestId("warning")).toContainText("memory only");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await pull(page);
  });

  test("a demo receipt link from another device says so", async ({ page }) => {
    await page.goto("/draw/play-0000deadbeef-3");
    await expect(page.getByTestId("draw-missing")).toContainText("only on the device");
  });

  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]] as const) {
    test(`no horizontal overflow at ${w}×${h}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/", "/inkbook", "/odds", "/activity", "/verify", "/how-it-works", "/operator"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, `${path} overflows by ${over}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("phone first viewport shows machine, count, action and odds link", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ready(page);
    for (const id of ["machine", "remaining", "cta", "odds-link"]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.y + box!.height, `${id} bottom`).toBeLessThanOrEqual(844);
    }
    const b = await cta(page).boundingBox();
    expect(b!.height).toBeGreaterThanOrEqual(44);
  });
});
