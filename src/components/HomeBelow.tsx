"use client";

import Link from "next/link";
import { Stamp } from "@/art/Stamp";
import { TIER_FINISH, TIER_ORDER } from "@/domain/types";
import { serialLabel } from "@/domain/units";
import { collectionOf, isRevealed } from "@/lib/collection";
import { useEdition } from "./EditionProvider";
import { TierBadge } from "./OddsList";
import { TokenIcon } from "./TokenIcon";

const STEPS: [string, string][] = [
  ["Turn the dial", "The machine picks one of the capsules that are left. Every remaining capsule is equally likely, and the odds are always on show."],
  ["Open the capsule", "The shell splits along its seam and a drop of ink lands on a ticket. The result was fixed the moment the capsule dropped."],
  ["Stamp your Inkbook", "Each token prints its own two-colour stamp. Five stamps complete one picture, and duplicates add an edition count."],
];

export function HomeBelow() {
  const { snapshot, mode } = useEdition();
  const { view, draws } = snapshot;
  const collection = collectionOf(draws);
  const recent = draws.filter(isRevealed).slice(-6).reverse();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-5">
      <section className="mt-12" aria-labelledby="peek">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="peek" className="text-2xl font-bold md:text-3xl">
            Inside {view.name}
          </h2>
          <Link href="/odds" className="text-sm font-semibold underline">
            Full odds table
          </Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          {TIER_ORDER.map((tier) => {
            const slots = view.slots.filter((s) => s.tier === tier);
            return (
              <div key={tier} className="card p-3">
                <div className="flex items-center justify-between">
                  <TierBadge tier={tier} />
                  <span className="mono text-xs text-ink-soft">{TIER_FINISH[tier]}</span>
                </div>
                <ul className="mt-2 grid grid-cols-3 gap-2 md:grid-cols-2">
                  {slots.map((s) => (
                    <li key={s.slug}>
                      <Link href={`/token/${s.slug}`} className="block rounded-lg p-1 hover:bg-lilac" aria-label={`${s.symbol} details, ${s.remaining} of ${s.initialCount} capsules left`}>
                        <Stamp index={s.index} tier={s.tier} symbol={s.symbol} bare locked={!collection.has(s.slug)} className="mx-auto h-auto w-full max-w-[84px]" />
                        <div className="mt-1 flex items-center justify-center gap-1 text-sm font-semibold leading-tight">
                          <TokenIcon slug={s.slug} symbol={s.symbol} size={16} />
                          {s.symbol}
                        </div>
                        <div className="mono text-center text-[0.7rem] text-ink-soft">
                          {view.mode === "demo" || view.source.kind === "block" ? `${s.remaining}/${s.initialCount} left` : "…"}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="recent">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="recent" className="text-2xl font-bold md:text-3xl">
            Recent pulls
          </h2>
          <Link href="/activity" className="text-sm font-semibold underline">
            All activity
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="card mt-4 p-5 text-ink-soft" data-testid="recent-empty">
            Nothing yet. {mode === "demo" ? "This strip only ever shows pulls made on this device, so it starts empty." : "Your settled draws will appear here."}
          </p>
        ) : (
          <ul className="mt-4 flex gap-3 overflow-x-auto pb-2" data-testid="recent-strip">
            {recent.map((d) => {
              const s = view.slots[d.slotIndex ?? 0];
              return (
                <li key={d.id} className="shrink-0">
                  <Link href={`/draw/${encodeURIComponent(d.id)}`} className="card flex items-center gap-3 p-2 pr-4 hover:border-ink">
                    <Stamp index={s.index} tier={s.tier} symbol={s.symbol} bare className="h-auto w-12" />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold">
                        <TokenIcon slug={s.slug} symbol={s.symbol} size={18} />
                        {s.symbol}
                      </span>
                      <span className="mono block text-xs text-ink-soft">N°{serialLabel(d.serial ?? 0, view.totalInitial)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-12" aria-labelledby="steps">
        <h2 id="steps" className="text-2xl font-bold md:text-3xl">
          How it works
        </h2>
        <ol className="mt-4 grid gap-6 md:grid-cols-3">
          {STEPS.map(([t, body], i) => (
            <li key={t} className="border-t-2 border-ink pt-3">
              <span className="mono text-sm text-ink-soft">0{i + 1}</span>
              <h3 className="text-xl font-bold">{t}</h3>
              <p className="mt-1 text-ink-soft">{body}</p>
            </li>
          ))}
        </ol>
        <Link href="/how-it-works" className="btn mt-6">
          Read the details
        </Link>
      </section>
    </div>
  );
}
