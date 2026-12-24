"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TIER_LABEL, TIER_ORDER, type Tier } from "@/domain/types";
import { formatAmount, serialLabel } from "@/domain/units";
import { isInFlight, isRevealed, isUnopened } from "@/lib/collection";
import { useEdition } from "./EditionProvider";
import { TierBadge } from "./OddsList";
import { PageShell } from "./PageShell";
import { ModeChip } from "./TopBar";
import { TokenIcon } from "./TokenIcon";

const PAGE = 20;

export function ActivityPage() {
  const { snapshot, mode } = useEdition();
  const { view, draws } = snapshot;
  const [token, setToken] = useState("all");
  const [tier, setTier] = useState<Tier | "all">("all");
  /** Cursor pagination: the serial after which the next page starts (newest first). */
  const [cursor, setCursor] = useState<number | null>(null);
  const [pages, setPages] = useState(1);

  const newestFirst = useMemo(() => draws.slice().sort((a, b) => (b.serial ?? 1e9) - (a.serial ?? 1e9) || b.drawnAt - a.drawnAt), [draws]);
  const outstanding = newestFirst.filter((d) => isInFlight(d) || isUnopened(d) || (mode !== "demo" && d.status === "settled"));
  const filtered = newestFirst.filter((d) => {
    if (!isRevealed(d)) return false;
    const s = d.slotIndex !== undefined ? view.slots[d.slotIndex] : undefined;
    return (token === "all" || d.slug === token) && (tier === "all" || s?.tier === tier);
  });
  const visible = filtered.slice(0, pages * PAGE);
  const next = filtered[pages * PAGE];
  void cursor;

  return (
    <PageShell
      eyebrow={mode === "demo" ? "Available on this device" : "From the chain"}
      title="Activity"
      aside={<ModeChip mode={mode} className="lg:hidden" />}
      intro={mode === "demo" ? "Play-money activity is only ever this device’s own draws. There is no public feed in this mode, and nothing here is invented." : "Your draws for the connected account. On-chain state is authoritative; this list is rebuilt from contract events."}
    >
      {outstanding.length > 0 && (
        <section className="card mb-6 border-ink p-4" aria-label="Waiting for you" data-testid="outstanding">
          <h2 className="text-lg font-bold">{mode === "demo" ? "Waiting in the tray" : "Outstanding"}</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {outstanding.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {isUnopened(d) ? "An unopened capsule is waiting in the machine." : isInFlight(d) ? `Draw in progress (${d.status}).` : "Reward claimable."}
                </span>
                <Link href={isUnopened(d) || isInFlight(d) ? "/" : `/draw/${encodeURIComponent(d.id)}`} className="btn btn-sm">
                  {isUnopened(d) ? "Open it" : isInFlight(d) ? "View status" : "Claim"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="text-sm">
          <span className="sr-only-live">Token</span>
          <select className="btn btn-sm" value={token} onChange={(e) => { setToken(e.target.value); setPages(1); }} data-testid="activity-token">
            <option value="all">All tokens</option>
            {view.slots.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.symbol}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="sr-only-live">Rarity</span>
          <select className="btn btn-sm" value={tier} onChange={(e) => { setTier(e.target.value as Tier | "all"); setPages(1); }} data-testid="activity-tier">
            <option value="all">All rarities</option>
            {TIER_ORDER.map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="card mt-4 p-8 text-center" data-testid="activity-empty">
          <p className="font-display text-xl font-bold">{draws.some(isRevealed) ? "No draws match these filters." : "No draws yet."}</p>
          <p className="mt-1 text-ink-soft">{draws.some(isRevealed) ? "Try a different token or rarity." : "Your opened capsules will be listed here."}</p>
          <Link href="/" className="btn mt-4">
            Go to the machine
          </Link>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="tbl" data-testid="activity-table">
            <thead>
              <tr>
                <th scope="col">Serial</th>
                <th scope="col">Token</th>
                <th scope="col">Rarity</th>
                <th scope="col">Inside</th>
                <th scope="col" className="!text-right">
                  Chance
                </th>
                <th scope="col">When</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => {
                const s = view.slots[d.slotIndex ?? 0];
                return (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/draw/${encodeURIComponent(d.id)}`} className="mono font-semibold underline">
                        N°{serialLabel(d.serial ?? 0, view.totalInitial)}
                      </Link>
                    </td>
                    <td className="font-semibold">
                      <TokenIcon slug={s.slug} symbol={s.symbol} size={20} className="mr-1.5 align-middle" />
                      {s.symbol}
                      {(d.pullNumber ?? 1) > 1 && <span className="mono ml-1 text-xs text-ink-soft">×{d.pullNumber}</span>}
                    </td>
                    <td>
                      <TierBadge tier={s.tier} />
                    </td>
                    <td className="mono whitespace-nowrap text-xs">{d.amount ? formatAmount(d.amount, s.decimals, s.symbol) : "—"}</td>
                    <td className="num whitespace-nowrap">
                      {d.slotCountBefore}/{d.totalBefore}
                    </td>
                    <td className="whitespace-nowrap text-xs text-ink-soft" suppressHydrationWarning>
                      {new Date(d.drawnAt).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {next && (
            <div className="mt-4 text-center">
              <button type="button" className="btn" onClick={() => { setCursor(next.serial ?? null); setPages((p) => p + 1); }} data-testid="activity-more">
                Load older draws
              </button>
            </div>
          )}
        </div>
      )}
    </PageShell>
  );
}
