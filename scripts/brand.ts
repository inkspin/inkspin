/**
 * Builds brand assets from the React artwork: logo SVGs, favicon, circular avatar PNG and the
 * 1200 × 630 social card (a capture of the real hero; needs the dev server on :3000).
 *   npm run brand:build
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LogoMarkPaths, Wordmark } from "../src/art/Logo";
import { PanoramaView } from "../src/art/PanoramaView";
import { CELLS } from "../src/art/cells";

const out = path.resolve(import.meta.dirname, "../public/brand");
mkdirSync(out, { recursive: true });
const xml = (s: string) => `<?xml version="1.0" encoding="UTF-8"?>\n${s}\n`;

const mark = renderToStaticMarkup(h("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 64 64", width: 64, height: 64 }, h(LogoMarkPaths)));
const avatar = renderToStaticMarkup(h("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 64 64", width: 512, height: 512 }, h("circle", { cx: 32, cy: 32, r: 32, fill: "#F5F2FF" }), h("g", { transform: "translate(32 32) scale(0.78) translate(-32 -32)" }, h(LogoMarkPaths))));
const word = renderToStaticMarkup(h(Wordmark, { height: 100, color: "#1A1033" }));
const pano = renderToStaticMarkup(h(PanoramaView, { revealed: new Set(CELLS.map((_, i) => i)) }));
writeFileSync(path.join(out, "inkspin-mark.svg"), xml(mark));
writeFileSync(path.join(out, "inkspin-avatar.svg"), xml(avatar));
writeFileSync(path.join(out, "inkspin-wordmark.svg"), xml(word));
writeFileSync(path.join(out, "first-press-poster.svg"), xml(pano));
writeFileSync(path.resolve(out, "../icon.svg"), xml(mark));
console.log("wrote SVGs");

const { chromium } = await import("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
await page.setContent(`<body style="margin:0">${avatar}</body>`);
await page.screenshot({ path: path.join(out, "avatar.png"), omitBackground: true });
for (const s of [16, 32]) {
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<body style="margin:0">${mark.replace('width="64" height="64"', `width="${s}" height="${s}"`)}</body>`);
  await page.screenshot({ path: path.join(out, `mark-${s}.png`), omitBackground: true });
}
try {
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(process.env.BRAND_URL ?? "http://localhost:3000/", { timeout: 15000 });
  await page.waitForSelector('[data-testid="machine"]');
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} header{display:none!important} [data-testid=stamp-strip],[data-testid=demo-credits],[data-testid=status-line],[data-testid=warning]{display:none!important}" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, "social-card.png") });
  console.log("wrote social-card.png");
} catch {
  console.log("social card skipped: start the dev server (npm run dev) and re-run");
}
await browser.close();
