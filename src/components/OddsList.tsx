import Link from "next/link";
import { TIER_COLOR } from "@/art/palette";
import { TierMark } from "@/art/Stamp";
import { oddsFor, tierOdds } from "@/domain/inventory";
import { type EditionView, TIER_FINISH, TIER_LABEL, type Tier } from "@/domain/types";
import { formatAmount } from "@/domain/units";
import { TokenIcon } from "./TokenIcon";

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold">
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <TierMark tier={tier} x={8} y={8} s={6} fill={TIER_COLOR[tier]} />
      </svg>
      {TIER_LABEL[tier]}
    </span>
  );
}

/** Live odds from integer counts. Tier odds sum counts first; nothing is hard-coded. */
export function OddsList({ view, compact = false }: { view: EditionView; compact?: boolean }) {
  if (view.mode !== "demo" && view.source.kind !== "block") {
    return <p className="mt-3 rounded-xl bg-lilac p-3 text-sm" data-testid="odds-loading">Reading the live odds from the machine on Ink…</p>;
  }
  const total = view.totalRemaining;
  const tiers = tierOdds(view.slots);
  return (
    <div>
      {total === 0 && (
        <p className="mt-3 rounded-xl bg-lilac p-3 font-semibold" data-testid="edition-complete">
          Edition complete. Every capsule has been drawn.
        </p>
      )}
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Chance by rarity" data-testid="tier-odds">
        {tiers.map((t) => (
          <li key={t.tier} className="rounded-xl border-[1.5px] border-line p-2.5" data-tier={t.tier}>
            <TierBadge tier={t.tier} />
            <div className="mono mt-1 text-lg font-bold leading-none">{t.percent}</div>
            <div className="mono text-xs text-ink-soft">
              {t.fraction}
              {!compact && <> · {TIER_FINISH[t.tier]}</>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 overflow-x-auto">
        <table className="tbl" data-testid="odds-table">
          <thead>
            <tr>
              <th scope="col">Token</th>
              {!compact && <th scope="col">Rarity</th>}
              <th scope="col">Inside</th>
              <th scope="col" className="num !text-right">
                Left
              </th>
              <th scope="col" className="num !text-right">
                Next-pull chance
              </th>
            </tr>
          </thead>
          <tbody>
            {view.slots.map((s) => {
              const o = oddsFor(s.remaining, total);
              return (
                <tr key={s.slug} data-slug={s.slug} data-symbol={s.symbol} className={o.depleted ? "opacity-60" : ""}>
                  <th scope="row" className="py-2 pl-2 text-left font-normal">
                    <Link href={`/token/${s.slug}`} className="inline-flex min-h-9 items-center gap-2 font-semibold hover:underline">
                      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
                        <TierMark tier={s.tier} x={8} y={8} s={6} fill={TIER_COLOR[s.tier]} />
                      </svg>
                      <TokenIcon slug={s.slug} symbol={s.symbol} size={22} />
                      {s.symbol}
                    </Link>
                    {!compact && <div className="text-xs text-ink-soft">{s.name}</div>}
                  </th>
                  {!compact && (
                    <td>
                      <TierBadge tier={s.tier} />
                    </td>
                  )}
                  <td className="mono whitespace-nowrap text-xs sm:text-sm">{formatAmount(s.amount, s.decimals, s.symbol)}</td>
                  <td className="num whitespace-nowrap">
                    {s.remaining}
                    <span className="text-ink-soft">/{s.initialCount}</span>
                  </td>
                  <td className="num whitespace-nowrap" data-testid={`odds-${s.symbol}`}>
                    {o.depleted ? (
                      <span className="font-sans font-semibold">Fully drawn</span>
                    ) : (
                      <>
                        <span className="font-semibold">{o.fraction}</span> <span className="text-ink-soft">· {o.percent}</span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {view.mode === "demo" && <p className="mt-2 text-xs text-ink-soft">Play-money quantities are simulated. They were sized to roughly $4 per capsule at indicative prices on 24 Dec 2026 and have no monetary value.</p>}
    </div>
  );
}
