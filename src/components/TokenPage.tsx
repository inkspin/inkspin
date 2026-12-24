"use client";

import Link from "next/link";
import { Stamp } from "@/art/Stamp";
import { codexTokenUrl, explorerTokenUrl, INK_MAINNET_CHAIN_ID } from "@/domain/manifest";
import { oddsFor } from "@/domain/inventory";
import { TIER_FINISH } from "@/domain/types";
import { formatAmount, serialLabel } from "@/domain/units";
import { collectionOf, isRevealed } from "@/lib/collection";
import { CopyButton } from "./CopyButton";
import { useEdition } from "./EditionProvider";
import { TierBadge } from "./OddsList";
import { PageShell } from "./PageShell";
import { ModeChip } from "./TopBar";
import { TokenIcon } from "./TokenIcon";

export function TokenPage({ slug }: { slug: string }) {
  const { snapshot, mode } = useEdition();
  const { view, draws } = snapshot;
  const slot = view.slots.find((s) => s.slug === slug);
  if (!slot) return null;
  const got = collectionOf(draws).get(slug);
  const loaded = view.mode === "demo" || view.source.kind === "block";
  const odds = oddsFor(slot.remaining, view.totalRemaining);
  const history = draws.filter((d) => d.slug === slug && isRevealed(d));

  return (
    <PageShell eyebrow={`${view.name} · ${view.number} · slot ${slot.index + 1} of ${view.slots.length}`} title={slot.symbol} aside={<ModeChip mode={mode} className="lg:hidden" />} intro={<span className="text-lg">{slot.name}</span>}>
      <div className="grid gap-8 md:grid-cols-[260px_1fr]">
        <div>
          <Stamp index={slot.index} tier={slot.tier} symbol={slot.symbol} locked={!got} className="stamp-shadow mx-auto h-auto w-56 md:w-full" />
          <p className="mt-3 text-center text-sm text-ink-soft">
            “{slot.stamp.title}” — {slot.stamp.depicts}
          </p>
          <p className="mt-1 text-center text-sm font-semibold">{got ? `In your Inkbook ×${got.count}` : "Not in your Inkbook yet"}</p>
          <div className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-soft">
            <TokenIcon slug={slot.slug} symbol={slot.symbol} size={36} />
            <span>{slot.name}</span>
          </div>
        </div>
        <div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="eyebrow">Rarity</dt>
              <dd className="mt-1">
                <TierBadge tier={slot.tier} />
              </dd>
              <dd className="text-xs text-ink-soft">{TIER_FINISH[slot.tier]}</dd>
            </div>
            <div>
              <dt className="eyebrow">Capsules left</dt>
              <dd className="mono mt-1 font-semibold">
                {loaded ? `${slot.remaining}/${slot.initialCount}` : "…"}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Next-pull chance</dt>
              <dd className="mono mt-1 font-semibold" data-testid="token-odds">
                {!loaded ? "…" : odds.depleted ? "Fully drawn" : `${odds.fraction} · ${odds.percent}`}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Per capsule</dt>
              <dd className="mono mt-1 font-semibold">{loaded ? formatAmount(slot.amount, slot.decimals, slot.symbol) : "…"}</dd>
              {mode === "demo" && <dd className="text-xs text-ink-soft">Simulated · no value</dd>}
            </div>
          </dl>

          <h2 className="mt-8 text-xl font-bold">Verified facts</h2>
          <ul className="mt-2 space-y-2 text-sm">
            <li>
              <span className="eyebrow block">Chain</span>Ink mainnet · chain ID {INK_MAINNET_CHAIN_ID}
            </li>
            <li>
              <span className="eyebrow block">Contract</span>
              <span className="mono break-all" data-testid="token-address">
                {slot.candidateAddress}
              </span>{" "}
              <CopyButton value={slot.candidateAddress} label="Copy address" className="btn btn-sm ml-1 align-middle" />
            </li>
            <li>
              <span className="eyebrow block">Verification status</span>
              Approved by the operator for this edition on 24 Dec 2026. The token’s code, decimals and transfers were checked on Ink before approval. Check it yourself with the links below.
            </li>
            <li>
              <span className="eyebrow block">Look it up yourself</span>
              <a className="underline" href={explorerTokenUrl(slot.candidateAddress)} target="_blank" rel="noreferrer noopener">
                Ink explorer
              </a>{" "}
              ·{" "}
              <a className="underline" href={codexTokenUrl(slot.candidateAddress)} target="_blank" rel="noreferrer noopener">
                Codex Scan
              </a>
            </li>
          </ul>

          <h2 className="mt-8 text-xl font-bold">About this entry</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed">{slot.note}</p>
          <p className="mt-2 max-w-2xl text-xs text-ink-soft">
            This is an edition note, not a project description supplied by the issuer. InkSpin does not describe a token’s utility, team or affiliations. Token prices can move sharply and can go to zero.
          </p>

          <h2 className="mt-8 text-xl font-bold">Your draws of {slot.symbol}</h2>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">None yet{mode === "demo" ? " on this device" : ""}.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line text-sm">
              {history.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/draw/${encodeURIComponent(d.id)}`} className="mono underline">
                    N°{serialLabel(d.serial ?? 0, view.totalInitial)}
                  </Link>
                  <span className="mono text-ink-soft">
                    chance {d.slotCountBefore}/{d.totalBefore}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex gap-2">
            <Link href="/" className="btn">
              Back to the machine
            </Link>
            <Link href="/odds" className="btn btn-ghost">
              All odds
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
