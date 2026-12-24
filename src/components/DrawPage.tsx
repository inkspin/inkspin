"use client";

import Link from "next/link";
import { useState } from "react";
import { MODE_BADGE } from "@/adapters/types";
import { Stamp } from "@/art/Stamp";
import { oddsFor } from "@/domain/inventory";
import { TIER_FINISH } from "@/domain/types";
import { formatAmount, serialLabel, shortAddress } from "@/domain/units";
import { isInFlight, isUnopened } from "@/lib/collection";
import { ClaimPanel } from "./ClaimPanel";
import { useEdition } from "./EditionProvider";
import { TierBadge } from "./OddsList";
import { PageShell } from "./PageShell";

export function DrawPage({ id }: { id: string }) {
  const { snapshot, mode } = useEdition();
  const { view, draws, ready, deployment } = snapshot;
  const [note, setNote] = useState("");
  const d = draws.find((x) => x.id === id);

  if (!ready) {
    return (
      <PageShell eyebrow="Receipt" title="Loading…">
        <p className="text-ink-soft">Reading your draws.</p>
      </PageShell>
    );
  }

  if (!d) {
    const isDemoId = id.startsWith("play-");
    return (
      <PageShell eyebrow="Receipt" title="Not found here">
        <div className="card max-w-xl p-5" data-testid="draw-missing">
          <p>
            {isDemoId
              ? "Play-money receipts are available only on the device and browser that made them, and only until that run is started over. This link cannot be opened anywhere else."
              : mode === "demo"
                ? "This looks like a chain receipt. Switch to the matching mode and connect the wallet that made the draw."
                : "No draw with this identifier was found for the connected account on this deployment."}
          </p>
          <Link href="/" className="btn mt-4">
            Go to the machine
          </Link>
        </div>
      </PageShell>
    );
  }

  if (isInFlight(d) || isUnopened(d)) {
    return (
      <PageShell eyebrow="Receipt" title={isInFlight(d) ? "Draw in progress" : "Still sealed"}>
        <div className="card max-w-xl p-5" data-testid="draw-sealed">
          <p>{isInFlight(d) ? `This draw is not settled yet (status: ${d.status}). The result appears only after confirmed settlement.` : "This capsule has not been opened yet. Its result is already fixed and will not change; open it at the machine to see it."}</p>
          <Link href="/" className="btn btn-primary mt-4 !min-h-12 !text-base">
            Go to the machine
          </Link>
        </div>
      </PageShell>
    );
  }

  const slot = view.slots[d.slotIndex ?? 0];
  const odds = oddsFor(d.slotCountBefore ?? 0, d.totalBefore ?? 0);
  const demo = d.mode === "demo";

  async function share(download: boolean) {
    setNote("Drawing…");
    try {
      const { renderDrawCard, shareBlob, downloadBlob } = await import("@/lib/export");
      const blob = await renderDrawCard(view, d!);
      const name = `inkspin-${slot.symbol.toLowerCase()}-${d!.serial}.png`;
      if (download) {
        downloadBlob(blob, name);
        setNote("Image downloaded.");
      } else {
        const r = await shareBlob(blob, name, `I pulled ${slot.symbol} from InkSpin.${demo ? " (play money · no real tokens)" : ""}`);
        setNote(r === "shared" ? "Shared." : r === "copied" ? "Image copied to your clipboard." : r === "downloaded" ? "Sharing is not available here, so the image was downloaded instead." : "");
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Export failed.");
    }
  }

  return (
    <PageShell eyebrow={`Receipt · ${view.name} · ${view.number}`} title={`N°${serialLabel(d.serial ?? 0, view.totalInitial)}`} aside={<span className={`chip ${demo ? "chip-demo" : "chip-test"}`}>{MODE_BADGE[d.mode]}</span>}>
      <div className="grid gap-8 md:grid-cols-[260px_1fr]">
        <Stamp index={slot.index} tier={slot.tier} symbol={slot.symbol} className="stamp-shadow mx-auto h-auto w-56 md:w-full" sub={`N°${serialLabel(d.serial ?? 0, view.totalInitial)}`} />
        <div>
          {demo && (
            <p className="mb-4 rounded-xl bg-lilac p-3 text-sm" data-testid="device-only">
              <strong>Available on this device.</strong> This is a local play-money receipt. It has no transaction, no token and no monetary value, and it disappears if you start over.
            </p>
          )}
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3" data-testid="receipt">
            <div>
              <dt className="eyebrow">Token</dt>
              <dd className="mt-1 font-semibold">
                <Link href={`/token/${slot.slug}`} className="underline">
                  {slot.symbol}
                </Link>{" "}
                <span className="font-normal text-ink-soft">{slot.name !== slot.symbol ? slot.name : ""}</span>
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Inside</dt>
              <dd className="mono mt-1 font-semibold">{d.amount ? formatAmount(d.amount, slot.decimals, slot.symbol) : "—"}</dd>
              {demo && <dd className="text-xs text-ink-soft">Simulated · no value</dd>}
            </div>
            <div>
              <dt className="eyebrow">Rarity</dt>
              <dd className="mt-1">
                <TierBadge tier={slot.tier} />
              </dd>
              <dd className="text-xs text-ink-soft">{TIER_FINISH[slot.tier]}</dd>
            </div>
            <div>
              <dt className="eyebrow">Chance before this pull</dt>
              <dd className="mono mt-1 font-semibold">
                {odds.fraction} · {odds.percent}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Status</dt>
              <dd className="mt-1 font-semibold capitalize">{demo ? "Opened (play money)" : d.status === "claimed" ? "Claimed" : "Claimable"}</dd>
            </div>
            <div>
              <dt className="eyebrow">Collection</dt>
              <dd className="mt-1 font-semibold">{(d.pullNumber ?? 1) === 1 ? "New stamp" : `Already collected ×${d.pullNumber}`}</dd>
            </div>
            <div>
              <dt className="eyebrow">Selection inputs</dt>
              <dd className="mono mt-1 text-sm">
                index {d.index} of {d.totalBefore} → slot {(d.slotIndex ?? 0) + 1}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Drawn</dt>
              <dd className="mt-1 text-sm" suppressHydrationWarning>
                {new Date(d.drawnAt).toLocaleString()}
              </dd>
            </div>
            {d.chain && (
              <div>
                <dt className="eyebrow">Player</dt>
                <dd className="mono mt-1 text-sm">{shortAddress(d.chain.player)}</dd>
              </div>
            )}
          </dl>

          {d.chain && (
            <div className="card mt-5 p-4 text-sm" data-testid="chain-evidence">
              <h2 className="text-lg font-bold">Chain evidence</h2>
              <dl className="mt-2 grid gap-2">
                <div>
                  <dt className="eyebrow">Machine</dt>
                  <dd className="mono break-all">
                    {d.chain.machine} · chain {d.chain.chainId} · draw #{d.chain.drawId}
                  </dd>
                </div>
                {d.chain.requestTx && (
                  <div>
                    <dt className="eyebrow">Request transaction</dt>
                    <dd className="mono break-all">{deployment?.explorer ? <a className="underline" href={`${deployment.explorer}/tx/${d.chain.requestTx}`} target="_blank" rel="noreferrer noopener">{d.chain.requestTx}</a> : d.chain.requestTx}</dd>
                  </div>
                )}
                {d.chain.word && (
                  <div>
                    <dt className="eyebrow">Random word</dt>
                    <dd className="mono break-all">{d.chain.word}</dd>
                  </div>
                )}
                {d.chain.settleTx && (
                  <div>
                    <dt className="eyebrow">Settlement transaction</dt>
                    <dd className="mono break-all">{d.chain.settleTx}</dd>
                  </div>
                )}
                {d.chain.claimTx && (
                  <div>
                    <dt className="eyebrow">Claim transaction</dt>
                    <dd className="mono break-all">{d.chain.claimTx}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {!demo && <ClaimPanel receipt={d} />}

          <div className="mt-6 flex flex-wrap gap-2">
            <Link href={`/verify?id=${encodeURIComponent(d.id)}`} className="btn" data-testid="verify-link">
              Verify draw
            </Link>
            <button type="button" className="btn" onClick={() => share(false)} data-testid="draw-share">
              Share image…
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => share(true)} data-testid="draw-download">
              Download image
            </button>
          </div>
          <p className="mt-2 min-h-5 text-sm" role="status" data-testid="draw-note">
            {note}
          </p>
        </div>
      </div>
    </PageShell>
  );
}
