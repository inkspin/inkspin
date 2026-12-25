"use client";

import { usePool } from "@/lib/pool/store";
import { TokenIcon } from "../TokenIcon";
import { fmtToken, RarityBadge, short } from "./ui";

/** The latest spins by anyone, read from the pool (no log queries). */
export function Activity({ className = "" }: { className?: string }) {
  const s = usePool();
  const rows = s.recent;
  return (
    <div className={`rounded-3xl border border-line bg-card/80 p-2 ${className}`} data-testid="activity">
      {rows.length === 0 ? (
        <p className="p-4 text-sm text-ink-soft">No spins yet. Be the first.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
              <span className="mono w-14 text-xs text-ink-soft">#{r.id}</span>
              <span className="mono text-sm">{short(r.player)}</span>
              <span className="text-sm text-ink-soft">
                {r.count} spin{r.count > 1 ? "s" : ""}
              </span>
              <span className="ml-auto flex flex-wrap items-center gap-1.5">
                {r.state === "settled" ? (
                  r.pulls.map((p) => (
                    <span key={p.pull} className="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2 text-xs">
                      <TokenIcon slug={p.prize.slug} symbol={p.prize.symbol} size={18} />
                      {fmtToken(p.prize.amount, p.prize.decimals)} {p.prize.symbol}
                      {p.prize.rarity !== "Common" && <RarityBadge rarity={p.prize.rarity} className="!py-0" />}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-ink-soft">{r.state === "refunded" ? "Refunded" : r.state === "refundable" ? "Refund due" : "Revealing…"}</span>
                )}
                {s.explorer && (
                  <a className="ml-1 text-xs text-ink-soft underline" href={`${s.explorer}/address/${s.dep?.pool}`} target="_blank" rel="noreferrer noopener">
                    View
                  </a>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
