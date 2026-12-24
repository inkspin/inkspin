"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PanoramaView } from "@/art/PanoramaView";
import { Stamp } from "@/art/Stamp";
import { TIER_LABEL, TIER_ORDER, type SlotView, type Tier } from "@/domain/types";
import { formatAmount, serialLabel } from "@/domain/units";
import { collectionOf } from "@/lib/collection";
import { useEdition } from "./EditionProvider";
import { TierBadge } from "./OddsList";
import { PageShell } from "./PageShell";
import { Sheet } from "./Sheet";
import { ModeChip } from "./TopBar";
import { TokenIcon } from "./TokenIcon";

type Filter = "all" | "collected" | "missing";

export function InkbookSheet() {
  const { snapshot, mode } = useEdition();
  const { view, draws } = snapshot;
  const collection = useMemo(() => collectionOf(draws), [draws]);
  const [filter, setFilter] = useState<Filter>("all");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [detail, setDetail] = useState<SlotView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const revealed = useMemo(() => new Set(view.slots.filter((s) => collection.has(s.slug)).map((s) => s.index)), [view.slots, collection]);
  const complete = revealed.size === view.slots.length;
  const shown = view.slots.filter((s) => (filter === "all" || (filter === "collected") === collection.has(s.slug)) && (tier === "all" || s.tier === tier));

  async function doExport(kind: "portrait" | "landscape" | "social" | "poster", share = false) {
    setBusy(kind + (share ? "-share" : ""));
    setNote("");
    try {
      const { renderInkbook, downloadBlob, shareBlob } = await import("@/lib/export");
      const counts = new Map<number, number>();
      for (const s of view.slots) {
        const c = collection.get(s.slug);
        if (c) counts.set(s.index, c.count);
      }
      const blob = await renderInkbook(kind, { view, counts });
      const name = `inkspin-inkbook-${mode === "demo" ? "play" : mode}-${kind}.png`;
      if (share) {
        const r = await shareBlob(blob, name, `My InkSpin Inkbook: ${revealed.size} of ${view.slots.length} stamps.${mode === "demo" ? " (play money · no real tokens)" : ""}`);
        setNote(r === "shared" ? "Shared." : r === "copied" ? "Image copied to your clipboard." : r === "downloaded" ? "Sharing is not available here, so the image was downloaded instead." : "");
      } else {
        downloadBlob(blob, name);
        setNote("Image downloaded.");
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  const d = detail ? collection.get(detail.slug) : undefined;

  return (
    <PageShell
      eyebrow={`${view.name} · ${view.number}`}
      title="Inkbook"
      aside={<ModeChip mode={mode} className="lg:hidden" />}
      intro={
        <>
          <span data-testid="inkbook-progress">
            <strong className="text-ink">
              {revealed.size} of {view.slots.length}
            </strong>{" "}
            stamps collected.
          </span>{" "}
          Each stamp is one piece of a single picture, the print shop under the sea. The Inkbook is an in-app collection built from your opened capsules. It is not an NFT and says nothing about what a wallet holds.
        </>
      }
    >
      <div className="card overflow-x-auto p-2 sm:p-3">
        <PanoramaView
          revealed={revealed}
          className="h-auto w-[900px] max-w-none md:w-full"
          onCell={(i) => setDetail(view.slots[i])}
          labels={view.slots.map((s) => `${s.symbol}: ${collection.has(s.slug) ? "collected" : "not collected yet"}. Details`)}
        />
      </div>
      <p className="mt-1 text-xs text-ink-soft md:hidden">Swipe sideways to see the whole picture.</p>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Filter stamps">
        {(["all", "collected", "missing"] as Filter[]).map((f) => (
          <button key={f} type="button" className={`btn btn-sm capitalize ${filter === f ? "!bg-lilac" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`filter-${f}`}>
            {f}
          </button>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only-live">Rarity</span>
          <select className="btn btn-sm" value={tier} onChange={(e) => setTier(e.target.value as Tier | "all")} data-testid="filter-tier">
            <option value="all">All rarities</option>
            {TIER_ORDER.map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="card mt-4 p-6 text-center text-ink-soft" data-testid="inkbook-empty">
          Nothing matches these filters{collection.size === 0 ? " yet. Spin the machine to collect your first stamp." : "."}
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="inkbook-grid">
          {shown.map((s) => {
            const c = collection.get(s.slug);
            return (
              <li key={s.slug} className="relative">
                <button type="button" className="block w-full rounded-lg text-left" onClick={() => setDetail(s)} aria-label={`${s.symbol}, ${TIER_LABEL[s.tier]}. ${c ? `Collected ×${c.count}` : "Not collected yet"}`} data-testid={`stamp-${s.symbol}`} data-collected={c ? "1" : "0"}>
                  <Stamp index={s.index} tier={s.tier} symbol={s.symbol} locked={!c} className={`h-auto w-full ${c ? "stamp-shadow" : ""}`} />
                </button>
                {c && c.count > 1 && (
                  <span className="mono absolute -right-1 -top-1 rounded-full border-[1.5px] border-ink bg-mint px-1.5 text-xs font-bold text-[#1A1033]" data-testid={`dup-${s.symbol}`}>
                    ×{c.count}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <section className="card mt-8 p-4" aria-label="Export">
        <h2 className="text-xl font-bold">Take it with you</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Images are drawn on this device from bundled artwork. Nothing is posted for you, and no wallet address is included.
          {mode === "demo" && " Play-money exports always carry the “Play money · No real tokens” label."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => doExport("portrait")} data-testid="export-portrait">
            {busy === "portrait" ? "Drawing…" : "Portrait 1200 × 1500"}
          </button>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => doExport("landscape")} data-testid="export-landscape">
            {busy === "landscape" ? "Drawing…" : "Landscape 1600 × 900"}
          </button>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => doExport("social")} data-testid="export-social">
            {busy === "social" ? "Drawing…" : "Social 1200 × 630"}
          </button>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => doExport("social", true)} data-testid="export-share">
            {busy === "social-share" ? "Drawing…" : "Share…"}
          </button>
          <button type="button" className="btn btn-sm" disabled={!!busy || !complete} onClick={() => doExport("poster")} data-testid="export-poster" title={complete ? undefined : `Collect all ${view.slots.length} stamps to unlock the poster`}>
            {complete ? "Download the poster" : `Poster unlocks at ${view.slots.length}/${view.slots.length}`}
          </button>
        </div>
        <p className="mt-2 min-h-5 text-sm" role="status" data-testid="export-note">
          {note}
        </p>
      </section>

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title={detail ? `${detail.symbol} · ${detail.stamp.title}` : ""} testId="stamp-detail">
        {detail && (
          <div className="mt-3 grid gap-4 sm:grid-cols-[160px_1fr]">
            <Stamp index={detail.index} tier={detail.tier} symbol={detail.symbol} locked={!d} className="stamp-shadow mx-auto h-auto w-40" />
            <div className="text-sm">
              <TierBadge tier={detail.tier} />
              <p className="mt-2">{detail.stamp.depicts}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <dt className="eyebrow">Token</dt>
                  <dd className="flex items-center gap-1.5 font-semibold">
                    <TokenIcon slug={detail.slug} symbol={detail.symbol} size={18} />
                    {detail.name}
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Pulled</dt>
                  <dd className="mono font-semibold">{d ? `×${d.count}` : "Not yet"}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Per capsule</dt>
                  <dd className="mono">{formatAmount(detail.amount, detail.decimals, detail.symbol)}</dd>
                </div>
                <div>
                  <dt className="eyebrow">First receipt</dt>
                  <dd>
                    {d ? (
                      <Link className="mono underline" href={`/draw/${encodeURIComponent(d.first.id)}`}>
                        N°{serialLabel(d.first.serial ?? 0, view.totalInitial)}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
              </dl>
              <Link href={`/token/${detail.slug}`} className="btn btn-sm mt-4">
                Token details
              </Link>
            </div>
          </div>
        )}
      </Sheet>
    </PageShell>
  );
}
