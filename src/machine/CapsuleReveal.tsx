"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MODE_BADGE } from "@/adapters/types";
import { TIER_COLOR } from "@/art/palette";
import { dropPath } from "@/art/cells";
import { Stamp, TierMark } from "@/art/Stamp";
import { Sheet } from "@/components/Sheet";
import { oddsFor } from "@/domain/inventory";
import { type DrawReceipt, type SlotView, TIER_FINISH, TIER_LABEL } from "@/domain/types";
import { formatAmount, serialLabel } from "@/domain/units";
import { playStamp } from "@/lib/sound";
import { TokenIcon } from "@/components/TokenIcon";

/**
 * Opens a capsule: the shell halves part along the seam, a wet drop lands on a ticket and
 * spreads into the token's stamp, then the receipt details rise. The outcome shown is the
 * receipt's stored outcome; this component only presents it.
 */
export function CapsuleReveal({
  open,
  onClose,
  receipt,
  slot,
  capsuleColor,
  collected,
  totalStamps,
  totalCapsules,
  animate,
  extra,
}: {
  open: boolean;
  onClose: () => void;
  receipt: DrawReceipt;
  slot: SlotView;
  capsuleColor: string;
  collected: number;
  totalStamps: number;
  totalCapsules: number;
  animate: boolean;
  /** Mode-specific block, e.g. the claim panel. */
  extra?: React.ReactNode;
}) {
  const [skip, setSkip] = useState(!animate);
  const [settled, setSettled] = useState(!animate);

  useEffect(() => {
    if (!open) return;
    setSkip(!animate);
    setSettled(!animate);
    if (!animate) return;
    const a = window.setTimeout(playStamp, 1150);
    const b = window.setTimeout(() => setSettled(true), 2300);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [open, animate, receipt.id]);

  const isNew = (receipt.pullNumber ?? 1) === 1;
  const odds = oddsFor(receipt.slotCountBefore ?? 0, receipt.totalBefore ?? 0);
  const demo = receipt.mode === "demo";
  const R = 78;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={`${slot.symbol} — ${isNew ? "new stamp" : "already collected"}`} hideTitle testId="reveal">
      <div className={skip ? "rv-skip" : ""}>
        <div className="relative mx-auto -mt-6 h-[250px] w-[190px] sm:h-[290px] sm:w-[220px]">
          <div className="rv-ticket absolute inset-0 flex items-center justify-center">
            <div className="rv-stamp w-full">
              <Stamp index={slot.index} tier={slot.tier} symbol={slot.symbol} className="stamp-shadow h-auto w-full" sub={receipt.serial ? `N°${serialLabel(receipt.serial, totalCapsules)}` : undefined} />
            </div>
          </div>
          <svg viewBox="-110 -140 220 280" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <circle className="rv-splat" r={14} fill={TIER_COLOR[slot.tier]} opacity={0} />
            <g className="rv-drop" style={{ opacity: 0 }}>
              <path d={dropPath(0, -4, 18)} fill={TIER_COLOR[slot.tier]} className={settled || skip ? "opacity-0" : ""} />
            </g>
            <g className="rv-top">
              <path d={`M${-R} -3A${R} ${R} 0 0 1 ${R} -3Z`} fill={capsuleColor} opacity={0.82} stroke="#1A1033" strokeWidth={3} />
              <path d={`M${-R * 0.7} ${-R * 0.35}A${R * 0.8} ${R * 0.8} 0 0 1 ${-R * 0.2} ${-R * 0.78}`} stroke="#fff" strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.8} />
            </g>
            <g className="rv-bottom">
              <path d={`M${-R} 3A${R} ${R} 0 0 0 ${R} 3Z`} fill="#F4F0FF" stroke="#1A1033" strokeWidth={3} />
              <path d={`M${-R} 3A${R} ${R} 0 0 0 ${R} 3Z`} fill={capsuleColor} opacity={0.14} />
              <path d={`M${R * 0.2} ${R * 0.78}A${R * 0.8} ${R * 0.8} 0 0 0 ${R * 0.7} ${R * 0.35}`} stroke="#fff" strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.9} />
            </g>
          </svg>
        </div>

        {!settled && !skip && (
          <div className="mt-1 flex justify-center">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSkip(true)} data-testid="reveal-skip">
              Skip
            </button>
          </div>
        )}

        <div className="rv-result mt-3" data-testid="reveal-result">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isNew ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-mint px-2.5 py-1 font-display text-sm font-extrabold uppercase tracking-wide text-[#1A1033]" style={{ clipPath: "polygon(4% 0,96% 0,100% 50%,96% 100%,4% 100%,0 50%)" }} data-testid="badge-new">
                <span aria-hidden="true">✦</span> New stamp
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border-[1.5px] border-ink px-3 py-1 text-sm font-semibold" data-testid="badge-dup">
                Already collected ×{receipt.pullNumber}
              </span>
            )}
            <span className={`chip ${demo ? "chip-demo" : "chip-test"}`}>{MODE_BADGE[receipt.mode]}</span>
          </div>

          <h2 className="mt-3 flex items-center justify-center gap-2 text-center text-3xl font-extrabold leading-none">
            <TokenIcon slug={slot.slug} symbol={slot.symbol} size={30} />
            {slot.symbol}
            {slot.name.toLowerCase() !== slot.symbol.toLowerCase() && <span className="ml-2 align-middle font-sans text-base font-medium text-ink-soft">{slot.name}</span>}
          </h2>
          <p className="mt-1 text-center text-sm text-ink-soft">“{slot.stamp.title}” — {slot.stamp.depicts}</p>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border-[1.5px] border-line p-3 text-sm">
            <div>
              <dt className="eyebrow">Inside</dt>
              <dd className="mono font-semibold">{receipt.amount ? formatAmount(receipt.amount, slot.decimals, slot.symbol) : "—"}</dd>
              {demo && <dd className="text-xs text-ink-soft">Simulated · no value</dd>}
            </div>
            <div>
              <dt className="eyebrow">Rarity</dt>
              <dd className="flex items-center gap-1.5 font-semibold">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <TierMark tier={slot.tier} x={8} y={8} s={6} fill={TIER_COLOR[slot.tier]} />
                </svg>
                {TIER_LABEL[slot.tier]}
              </dd>
              <dd className="text-xs text-ink-soft">{TIER_FINISH[slot.tier]}</dd>
            </div>
            <div>
              <dt className="eyebrow">Your chance</dt>
              <dd className="mono font-semibold" data-testid="reveal-odds">
                {odds.fraction} · {odds.percent}
              </dd>
              <dd className="text-xs text-ink-soft">before this pull</dd>
            </div>
            <div>
              <dt className="eyebrow">Serial</dt>
              <dd className="mono font-semibold">N°{serialLabel(receipt.serial ?? 0, totalCapsules)}</dd>
              <dd className="text-xs text-ink-soft">First Press · 001</dd>
            </div>
          </dl>

          <p className="mt-3 text-center text-sm">
            Inkbook: <strong data-testid="reveal-progress">{collected} of {totalStamps}</strong> stamps collected
          </p>

          {extra}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-primary !min-h-12 !text-base" onClick={onClose} data-testid="reveal-close">
              {demo ? "Spin again · $5 play money" : "Done"}
            </button>
            <Link href="/inkbook" className="btn" onClick={onClose}>
              View my Inkbook
            </Link>
            <Link href={`/draw/${encodeURIComponent(receipt.id)}`} className="btn btn-ghost" onClick={onClose}>
              Receipt
            </Link>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
