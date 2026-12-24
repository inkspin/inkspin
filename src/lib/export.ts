import { createElement } from "react";
import { MODE_BADGE } from "@/adapters/types";
import { LogoMarkPaths } from "@/art/Logo";
import { C } from "@/art/palette";
import { PanoramaView } from "@/art/PanoramaView";
import { Stamp, STAMP_H, STAMP_W } from "@/art/Stamp";
import { PANO_H, PANO_W } from "@/art/cells";
import { type DrawReceipt, type EditionView, type Mode, TIER_LABEL } from "@/domain/types";
import { formatAmount, serialLabel } from "@/domain/units";

/**
 * Image export. Everything is rendered from locally bundled SVG art onto a canvas; no
 * network requests, and no wallet identifiers. Demo exports always carry the demo label.
 */

export type ExportKind = "portrait" | "landscape" | "social" | "poster";

export const EXPORT_SIZES: Record<ExportKind, { w: number; h: number; label: string }> = {
  portrait: { w: 1200, h: 1500, label: "Portrait 1200 × 1500" },
  landscape: { w: 1600, h: 900, label: "Landscape 1600 × 900" },
  social: { w: 1200, h: 630, label: "Social preview 1200 × 630" },
  poster: { w: 3360, h: 1100, label: "Poster 3360 × 1100" },
};

async function markup(el: React.ReactElement): Promise<string> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  return renderToStaticMarkup(el);
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not render artwork"));
    };
    img.src = url;
  });
}

/** Give a serialized root <svg> explicit pixel size so it rasterizes crisply. */
function sized(svg: string, w: number, h: number): string {
  return svg.replace(/^<svg /, `<svg width="${w}" height="${h}" `);
}

interface Fonts {
  display: string;
  mono: string;
  sans: string;
}

async function fonts(): Promise<Fonts> {
  const cs = getComputedStyle(document.documentElement);
  const pick = (v: string, fb: string) => {
    const raw = cs.getPropertyValue(v).trim();
    return raw ? `${raw}, ${fb}` : fb;
  };
  const f = {
    display: pick("--font-bricolage", "system-ui, sans-serif"),
    mono: pick("--font-geist-mono", "ui-monospace, monospace"),
    sans: pick("--font-geist-sans", "system-ui, sans-serif"),
  };
  try {
    await Promise.all([document.fonts.load(`800 40px ${f.display}`), document.fonts.load(`600 20px ${f.mono}`), document.fonts.load(`500 20px ${f.sans}`)]);
  } catch {}
  return f;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, w, h);
  return [c, ctx];
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), "image/png"));
}

async function logoImage(size: number): Promise<HTMLImageElement> {
  const svg = await markup(createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 64 64" }, createElement(LogoMarkPaths)));
  return loadSvg(sized(svg, size, size));
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, f: Fonts, size: number, fill: string) {
  ctx.font = `600 ${size}px ${f.mono}`;
  const w = ctx.measureText(text).width + size * 1.6;
  const h = size * 2;
  ctx.fillStyle = fill;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + size * 0.8, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return w;
}

async function header(ctx: CanvasRenderingContext2D, f: Fonts, x: number, y: number, scale: number, view: EditionView) {
  const logo = await logoImage(Math.round(56 * scale));
  ctx.drawImage(logo, x, y);
  ctx.fillStyle = C.ink;
  ctx.font = `800 ${38 * scale}px ${f.display}`;
  ctx.fillText("InkSpin", x + 70 * scale, y + 41 * scale);
  ctx.font = `600 ${18 * scale}px ${f.mono}`;
  ctx.fillStyle = "#4B3F6B";
  ctx.fillText(`${view.name.toUpperCase()} · ${view.number}`, x + 222 * scale, y + 38 * scale);
}

function modeFill(mode: Mode) {
  return mode === "demo" ? C.mint : "#FFD9CF";
}

async function stampImage(view: EditionView, index: number, locked: boolean, w: number): Promise<HTMLImageElement> {
  const s = view.slots[index];
  const svg = await markup(createElement(Stamp, { index, tier: s.tier, symbol: s.symbol, locked, bare: true }));
  return loadSvg(sized(svg, w, Math.round((w * STAMP_H) / STAMP_W)));
}

function stampCaption(ctx: CanvasRenderingContext2D, f: Fonts, view: EditionView, index: number, x: number, y: number, w: number, locked: boolean, count?: number) {
  const k = w / STAMP_W;
  const s = view.slots[index];
  ctx.fillStyle = locked ? "#B9AEDD" : C.ink;
  ctx.font = `800 ${26 * k}px ${f.display}`;
  ctx.fillText(s.symbol, x + 20 * k, y + 352 * k);
  ctx.font = `600 ${10.5 * k}px ${f.mono}`;
  ctx.textAlign = "right";
  ctx.fillText(locked ? "LOCKED" : `${TIER_LABEL[s.tier].toUpperCase()}${count && count > 1 ? ` ×${count}` : ""}`, x + 260 * k, y + 349 * k);
  ctx.textAlign = "left";
}

async function panoramaImage(revealed: ReadonlySet<number>, w: number): Promise<HTMLImageElement> {
  const svg = await markup(createElement(PanoramaView, { revealed }));
  return loadSvg(sized(svg, w, Math.round((w * PANO_H) / PANO_W)));
}

function frame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lw = 5) {
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}

export interface InkbookExportData {
  view: EditionView;
  /** slot index → times pulled */
  counts: Map<number, number>;
}

export async function renderInkbook(kind: ExportKind, data: InkbookExportData): Promise<Blob> {
  const { w, h } = EXPORT_SIZES[kind];
  const { view, counts } = data;
  const revealed = new Set(counts.keys());
  const f = await fonts();
  const [c, ctx] = canvas(w, h);
  const badge = MODE_BADGE[view.mode];
  const progress = `${revealed.size} of ${view.slots.length} stamps`;

  if (kind === "portrait") {
    await header(ctx, f, 60, 54, 1, view);
    ctx.fillStyle = C.ink;
    ctx.font = `800 76px ${f.display}`;
    ctx.fillText("My Inkbook", 60, 214);
    ctx.font = `600 26px ${f.mono}`;
    ctx.textAlign = "right";
    ctx.fillText(progress, w - 60, 208);
    ctx.textAlign = "left";
    const pw = w - 120;
    const ph = Math.round((pw * PANO_H) / PANO_W);
    ctx.drawImage(await panoramaImage(revealed, pw), 60, 250);
    frame(ctx, 60, 250, pw, ph);
    const n = view.slots.length;
    const sw = 196;
    const sh = Math.round((sw * STAMP_H) / STAMP_W);
    const gap = (pw - sw * 5) / 4;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      const inRow = Math.min(5, n - row * 5);
      const offset = ((5 - inRow) * (sw + gap)) / 2;
      const x = 60 + offset + col * (sw + gap);
      const y = 250 + ph + 44 + row * (sh + 22);
      const locked = !revealed.has(i);
      ctx.drawImage(await stampImage(view, i, locked, sw), x, y);
      stampCaption(ctx, f, view, i, x, y, sw, locked, counts.get(i));
    }
    pill(ctx, badge, 60, h - 86, f, 22, modeFill(view.mode));
    ctx.fillStyle = "#4B3F6B";
    ctx.font = `500 20px ${f.sans}`;
    ctx.textAlign = "right";
    ctx.fillText("An in-app collection. Not an NFT or a token balance.", w - 60, h - 56);
    ctx.textAlign = "left";
  } else if (kind === "landscape") {
    await header(ctx, f, 50, 36, 0.9, view);
    ctx.fillStyle = C.ink;
    ctx.font = `800 44px ${f.display}`;
    ctx.textAlign = "right";
    ctx.fillText(`My Inkbook · ${progress}`, w - 50, 78);
    ctx.textAlign = "left";
    const pw = w - 100;
    const ph = Math.round((pw * PANO_H) / PANO_W);
    ctx.drawImage(await panoramaImage(revealed, pw), 50, 112);
    frame(ctx, 50, 112, pw, ph);
    const n = view.slots.length;
    const sw = n <= 6 ? 150 : 82;
    const sh = Math.round((sw * STAMP_H) / STAMP_W);
    const gap = n <= 6 ? 40 : (pw - sw * n) / (n - 1);
    const left = 50 + (pw - (sw * n + gap * (n - 1))) / 2;
    const y = 112 + ph + 22;
    for (let i = 0; i < n; i++) {
      const x = left + i * (sw + gap);
      const locked = !revealed.has(i);
      ctx.drawImage(await stampImage(view, i, locked, sw), x, y);
      stampCaption(ctx, f, view, i, x, y, sw, locked);
    }
    pill(ctx, badge, 50, y + sh + 14, f, 16, modeFill(view.mode));
  } else if (kind === "social") {
    await header(ctx, f, 50, 34, 0.85, view);
    ctx.fillStyle = C.ink;
    ctx.font = `800 40px ${f.display}`;
    ctx.textAlign = "right";
    ctx.fillText(progress, w - 50, 72);
    ctx.textAlign = "left";
    const pw = w - 100;
    const ph = Math.round((pw * PANO_H) / PANO_W);
    ctx.drawImage(await panoramaImage(revealed, pw), 50, 104);
    frame(ctx, 50, 104, pw, ph, 4);
    const by = 104 + ph + 26;
    const bw = pill(ctx, badge, 50, by, f, 20, modeFill(view.mode));
    ctx.fillStyle = C.ink;
    ctx.font = `700 30px ${f.display}`;
    ctx.fillText("Spin the machine. Collect Ink.", 50 + bw + 24, by + 31);
  } else {
    // poster: the complete picture
    const pw = w - 240;
    const ph = Math.round((pw * PANO_H) / PANO_W);
    await header(ctx, f, 120, 80, 1.6, view);
    ctx.drawImage(await panoramaImage(revealed, pw), 120, 220);
    frame(ctx, 120, 220, pw, ph, 8);
    ctx.fillStyle = C.ink;
    ctx.font = `800 64px ${f.display}`;
    ctx.fillText("The Print Shop Under the Sea", 120, 220 + ph + 96);
    ctx.font = `600 28px ${f.mono}`;
    ctx.fillStyle = "#4B3F6B";
    ctx.textAlign = "right";
    ctx.fillText(`${view.name.toUpperCase()} · ${view.number} · ${progress.toUpperCase()}`, w - 120, 220 + ph + 92);
    ctx.textAlign = "left";
    pill(ctx, badge, 120, 220 + ph + 124, f, 26, modeFill(view.mode));
  }
  return toBlob(c);
}

/** 1200 × 630 share card for one draw. No wallet identifiers. */
export async function renderDrawCard(view: EditionView, receipt: DrawReceipt): Promise<Blob> {
  const f = await fonts();
  const [c, ctx] = canvas(1200, 630);
  const slot = view.slots[receipt.slotIndex ?? 0];
  await header(ctx, f, 60, 44, 0.9, view);
  const sw = 330;
  const x = 60;
  const y = 130;
  ctx.drawImage(await stampImage(view, slot.index, false, sw), x, y);
  stampCaption(ctx, f, view, slot.index, x, y, sw, false);
  const tx = 460;
  ctx.fillStyle = "#4B3F6B";
  ctx.font = `600 22px ${f.mono}`;
  ctx.fillText(`${TIER_LABEL[slot.tier].toUpperCase()} · N°${serialLabel(receipt.serial ?? 0, view.totalInitial)}`, tx, 210);
  ctx.fillStyle = C.ink;
  ctx.font = `800 104px ${f.display}`;
  ctx.fillText(slot.symbol, tx, 318);
  ctx.font = `500 30px ${f.sans}`;
  ctx.fillText(`“${slot.stamp.title}”`, tx, 372);
  ctx.font = `600 28px ${f.mono}`;
  if (receipt.amount) ctx.fillText(formatAmount(receipt.amount, slot.decimals, slot.symbol) + (receipt.mode === "demo" ? " (simulated)" : ""), tx, 432);
  ctx.fillStyle = "#4B3F6B";
  ctx.font = `500 24px ${f.sans}`;
  ctx.fillText(`Chance before this pull: ${receipt.slotCountBefore}/${receipt.totalBefore}`, tx, 476);
  pill(ctx, MODE_BADGE[receipt.mode], tx, 520, f, 22, modeFill(receipt.mode));
  return toBlob(c);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export type ShareResult = "shared" | "copied" | "downloaded" | "cancelled";

/** User-initiated only: native share sheet → clipboard image → download. Never posts anything itself. */
export async function shareBlob(blob: Blob, filename: string, text: string): Promise<ShareResult> {
  const file = new File([blob], filename, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return "shared";
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
  }
  try {
    if (navigator.clipboard && "write" in navigator.clipboard && typeof ClipboardItem !== "undefined") {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return "copied";
    }
  } catch {}
  downloadBlob(blob, filename);
  return "downloaded";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
