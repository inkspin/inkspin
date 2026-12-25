"use client";

import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import type { Rarity } from "@/lib/pool/outcome";
import type { PrizeView } from "@/lib/pool/read";
import { TokenIcon } from "../TokenIcon";

export function fmtEth(wei: bigint, digits = 5) {
  const n = Number(formatUnits(wei, 18));
  return n === 0 ? "0" : n.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
}

export function fmtToken(amount: bigint, decimals: number) {
  const n = Number(formatUnits(amount, decimals));
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return n.toPrecision(3).replace(/0+$/, "");
}

export function pct(odds: number) {
  const v = odds * 100;
  return `${v >= 10 ? v.toFixed(1) : v.toFixed(2)}%`;
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export const RARITY_STYLE: Record<Rarity, { dot: string; chip: string; bar: string; tile: string; glow: string }> = {
  Common: { dot: "bg-ink-soft", chip: "bg-card text-ink-soft border-line", bar: "bg-ink-soft/60", tile: "border-[#4b3f6b] bg-[#241653]", glow: "#b9aee0" },
  Rare: { dot: "bg-violet", chip: "bg-lilac text-violet border-violet/40", bar: "bg-violet", tile: "border-[#7c5cf5] bg-[#2a1a66]", glow: "#7c5cf5" },
  Epic: { dot: "bg-persimmon", chip: "bg-[#ffe3da] text-[#b8401f] border-persimmon/40", bar: "bg-persimmon", tile: "border-[#ff663f] bg-[#3a1a3d]", glow: "#ff663f" },
  Legendary: { dot: "bg-gold", chip: "bg-[#fff2cc] text-gold border-gold/40", bar: "bg-gold", tile: "border-[#f6d462] bg-[#3a2c1a]", glow: "#f6d462" },
};

export function RarityBadge({ rarity, className = "" }: { rarity: Rarity; className?: string }) {
  const s = RARITY_STYLE[rarity];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${s.chip} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {rarity}
    </span>
  );
}

/** Odds per rarity tier: share of total weight. */
export function tiers(prizes: PrizeView[]) {
  const order: Rarity[] = ["Common", "Rare", "Epic", "Legendary"];
  return order
    .map((r) => {
      const ps = prizes.filter((p) => p.rarity === r);
      return { rarity: r, odds: ps.reduce((a, p) => a + p.odds, 0), count: ps.length };
    })
    .filter((t) => t.count > 0);
}

export function TierBar({ prizes, className = "" }: { prizes: PrizeView[]; className?: string }) {
  const ts = tiers(prizes);
  return (
    <div className={className}>
      <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full" role="img" aria-label={ts.map((t) => `${t.rarity} ${pct(t.odds)}`).join(", ")}>
        {ts.map((t) => (
          <div key={t.rarity} className={`grow-x ${RARITY_STYLE[t.rarity].bar} rounded-full`} style={{ width: `${t.odds * 100}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
        {ts.map((t) => (
          <span key={t.rarity} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${RARITY_STYLE[t.rarity].dot}`} aria-hidden="true" />
            {t.rarity} <b className="mono text-ink">{pct(t.odds)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

export function PrizeRow({ p, compact = false }: { p: PrizeView; compact?: boolean }) {
  const left = p.amount > 0n ? p.stock / p.amount : 0n;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-card/80 px-3 py-2.5" data-testid="prize-row">
      <TokenIcon slug={p.slug} symbol={p.symbol} size={compact ? 32 : 38} className="rounded-xl" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{p.name.replace(/^Mock /, "")}</div>
        <div className="mono text-xs text-ink-soft">
          {fmtToken(p.amount, p.decimals)} ${p.symbol}
          {!compact && <> · {left.toString()} left</>}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <RarityBadge rarity={p.rarity} />
        <span className="mono text-xs text-ink-soft">{pct(p.odds)}</span>
      </div>
    </div>
  );
}

/** ETH price for display, from /api/pool/price. Null when unknown (local chain, or quote failed). */
export function useEthUsd(): number | null {
  const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/pool/price")
      .then((r) => r.json())
      .then((j) => live && setV(typeof j.ethUsd === "number" ? j.ethUsd : null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return v;
}

export function usd(wei: bigint, ethUsd: number | null) {
  if (!ethUsd) return null;
  return `$${(Number(formatUnits(wei, 18)) * ethUsd).toFixed(2)}`;
}
