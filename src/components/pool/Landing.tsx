"use client";

import Link from "next/link";
import { LINEUP } from "@/lib/pool/lineup";
import { usePool } from "@/lib/pool/store";
import { TokenIcon } from "../TokenIcon";
import { Activity } from "./Activity";
import { CountUp, FadeUp, FloatingTokens, MiniReels, SkeletonRows } from "./motion";
import { fmtEth, pct, PrizeRow, RarityBadge, TierBar, tiers, usd, useEthUsd } from "./ui";

const STEPS = [
  ["Connect", "Hook up a wallet that works on Ink. Connecting never costs anything.", "M4 7h16v11H4zM15 12h5"],
  ["Pick", "Choose 1, 3 or 5 spins. You see the price and the odds before you pay.", "M5 5h6v6H5zM13 13h6v6h-6z"],
  ["Spin", "One transaction in ETH. The machine draws a random token for each spin.", "M12 4a8 8 0 1 0 8 8M12 4v4"],
  ["Collect", "Your tokens land straight in your wallet, usually within seconds.", "M6 9h12l-1 10H7zM9 9a3 3 0 0 1 6 0"],
] as const;

const WHY = [
  ["Discover Ink tokens", "Every spin can turn up a coin from the Ink ecosystem you’d never have gone looking for."],
  ["Real tokens, not points", "What you win is a real token in your own wallet, to keep, send or sell."],
  ["Odds before you pay", "Every chance is published on the pool contract and shown here. They never change between spins."],
  ["Refund if it stalls", "If a spin’s randomness isn’t revealed in time, anyone can trigger a full refund, plus a penalty paid by the operator."],
] as const;

export function Landing() {
  const s = usePool();
  const ethUsd = useEthUsd();
  const pool = s.pool;
  const live = s.status === "ready" && pool && pool.version > 0;
  const top = live ? [...pool.prizes].sort((a, b) => a.odds - b.odds).slice(0, 3) : [];

  return (
    <div className="mx-auto max-w-6xl overflow-x-clip px-4 sm:px-6">
      {/* hero */}
      <section className="grid items-center gap-10 pb-16 pt-12 md:grid-cols-[1.1fr_1fr] md:pt-20">
        <div className="rise-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card/80 px-3 py-1 text-xs font-semibold">
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-mint-deep" : "bg-ink-soft/40"}`} aria-hidden="true" />
            {live ? (s.network === "local" ? "Live on the local test chain" : "Live on Ink") : s.status === "not-launched" ? "Opening soon on Ink" : "Built on Ink"}
          </span>
          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">
            Spin the machine.
            <br />
            <span className="text-violet">Collect Ink.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            InkSpin is a prize machine for the Ink ecosystem. Pay a little ETH, pull a random token from a transparent prize pool, and discover coins you’d never have gone looking for.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/app" className="btn btn-primary btn-shine" data-testid="launch-app">
              Launch app
            </Link>
            <a href="#pool" className="btn !min-h-14 !px-6">
              See the prizes
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2 text-sm">
            {["Real tokens", "Odds shown upfront", "One transaction", "Refund if randomness stalls"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card/70 px-3 py-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="text-mint-deep">
                  <path d="M3 7.5l2.5 2.5L11 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="rise-in relative" style={{ animationDelay: "160ms" }}>
          <FloatingTokens />
          <div className="absolute -inset-y-6 inset-x-0 -z-10 rounded-[2.5rem] sm:-inset-6 bg-gradient-to-br from-lilac via-transparent to-mint/30 blur-2xl" aria-hidden="true" />
          <div className="rounded-[2rem] border border-line bg-card/85 p-5 shadow-[0_20px_60px_rgba(52,32,128,0.15)] backdrop-blur" data-testid="hero-pool-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-lg font-bold">Ink Prize Pool</p>
                <p className="mono text-xs text-ink-soft">{live ? `Table v${pool.version} · ${pool.pullsAvailable} pulls stocked` : "Being stocked"}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${live ? "bg-mint/40 text-mint-deep" : "bg-lilac text-ink-soft"}`}>{live ? "● Live" : "Soon"}</span>
            </div>
            <div className="mt-4">
              <MiniReels />
            </div>
            <div className="mt-3 grid gap-2">
              {live
                ? top.map((p) => <PrizeRow key={p.index} p={p} compact />)
                : LINEUP.slice(0, 3).map((t) => (
                    <div key={t.slug} className="flex items-center gap-3 rounded-2xl border border-line bg-card/80 px-3 py-2.5">
                      <TokenIcon slug={t.slug} symbol={t.symbol} size={32} className="rounded-xl" />
                      <div className="flex-1">
                        <div className="font-semibold">{t.name}</div>
                        <div className="mono text-xs text-ink-soft">${t.symbol}</div>
                      </div>
                      <span className="text-xs text-ink-soft">Odds at launch</span>
                    </div>
                  ))}
            </div>
            {live && <TierBar prizes={pool.prizes} className="mt-4" />}
            {live && (
              <p className="mt-3 text-sm text-ink-soft">
                {fmtEth(pool.price)} ETH a spin{usd(pool.price, ethUsd) ? ` (≈ ${usd(pool.price, ethUsd)})` : ""}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section className="py-14" aria-labelledby="how">
        <FadeUp>
        <p className="eyebrow">How it works</p>
        <h2 id="how" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
          Four steps, start to finish.
        </h2>
        <p className="mt-2 text-ink-soft">One spin, one transaction. You see the odds before you pay, not after.</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d, icon], i) => (
            <li key={t}>
              <FadeUp delay={i * 120} className="tilt h-full rounded-3xl border border-line bg-card/80 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lilac">
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={icon} />
                  </svg>
                </span>
                <span className="mono text-xs text-ink-soft">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-xl font-bold">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{d}</p>
              </FadeUp>
            </li>
          ))}
        </ol>
        </FadeUp>
      </section>

      {/* tiers */}
      {live && (
        <section className="py-14" aria-labelledby="tiers">
        <FadeUp>
          <p className="eyebrow">Reward tiers</p>
          <h2 id="tiers" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
            Some pulls are rarer than others.
          </h2>
          <p className="mt-2 max-w-2xl text-ink-soft">Every prize has a tier. The harder it is to pull, the rarer we call it, and you can see the exact chance of each one before you spend anything.</p>
          <div className="mt-8 rounded-3xl border border-line bg-card/80 p-6">
            <p className="eyebrow">Published odds · table v{pool.version}</p>
            <TierBar prizes={pool.prizes} className="mt-3" />
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {tiers(pool.prizes).map((t) => (
                <div key={t.rarity} className="rounded-2xl border border-line p-4">
                  <RarityBadge rarity={t.rarity} />
                  <p className="mt-3 font-display text-3xl font-extrabold">{pct(t.odds)}</p>
                  <p className="text-sm text-ink-soft">
                    {t.count} prize{t.count === 1 ? "" : "s"} in this tier
                  </p>
                </div>
              ))}
            </div>
          </div>
        </FadeUp>
        </section>
      )}

      {/* live pool */}
      <section id="pool" className="scroll-mt-24 py-14" aria-labelledby="pool-h">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div className="rounded-3xl border border-line bg-card/80 p-6">
            <p className="eyebrow">{live ? "Live prize pool" : "Prize pool"}</p>
            <h2 id="pool-h" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
              Ink Prize Pool
            </h2>
            <p className="mt-2 text-ink-soft">Everything here is read live from the pool contract: what’s inside, your odds, and how much is left.</p>
            {live ? (
              <dl className="mt-6 grid grid-cols-2 gap-5">
                <Stat label="Prizes inside" value={<CountUp value={pool.prizes.length} />} />
                <Stat label="Spin price" value={`${fmtEth(pool.price)} ETH`} sub={usd(pool.price, ethUsd) ?? undefined} />
                <Stat label="Pulls stocked" value={<CountUp value={pool.pullsAvailable} />} />
                <Stat label="Spins so far" value={<CountUp value={pool.spinCount} />} />
              </dl>
            ) : (
              <p className="mt-6 rounded-2xl bg-lilac p-4 text-sm">
                {s.status === "loading" ? "Reading the pool on Ink…" : "The pool is being stocked. Prizes, odds and the spin price appear here the moment it opens, read straight from the contract."}
              </p>
            )}
            <Link href="/app" className="btn mt-6">
              {live ? "Spin now" : "Open the app"}
            </Link>
          </div>
          <div className="rounded-3xl border border-line bg-card/80 p-6">
            <div className="flex items-center justify-between">
              <p className="eyebrow">What’s inside</p>
              {live && <span className="text-xs font-semibold text-mint-deep">● Live</span>}
            </div>
            <div className="mt-4 grid gap-2" data-testid="pool-prizes">
              {s.status === "loading" ? (
                <SkeletonRows rows={5} />
              ) : live
                ? pool.prizes.map((p) => <PrizeRow key={p.index} p={p} />)
                : LINEUP.map((t) => (
                    <div key={t.slug} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
                      <TokenIcon slug={t.slug} symbol={t.symbol} size={36} className="rounded-xl" />
                      <div className="flex-1">
                        <div className="font-semibold">{t.name}</div>
                        <div className="mono text-xs text-ink-soft">${t.symbol}</div>
                      </div>
                      <span className="text-xs text-ink-soft">Lined up</span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </section>

      {/* lineup */}
      <section className="py-14" aria-labelledby="lineup">
        <FadeUp>
        <p className="eyebrow">The lineup</p>
        <h2 id="lineup" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
          What’s in the machine.
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">Ink tokens, each checked on chain before it’s stocked: real contract, real liquidity, and a test transfer that arrives in full.</p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {(live ? pool.prizes.map((p) => ({ slug: p.slug, symbol: p.symbol })) : LINEUP).map((t) => (
            <li key={t.slug + t.symbol} className="tilt inline-flex items-center gap-2 rounded-full border border-line bg-card/80 py-1.5 pl-1.5 pr-3.5 font-semibold">
              <TokenIcon slug={t.slug} symbol={t.symbol} size={26} />${t.symbol}
            </li>
          ))}
        </ul>
        </FadeUp>
      </section>

      {/* why */}
      <section className="py-14" aria-labelledby="why">
        <FadeUp>
        <p className="eyebrow">Why InkSpin</p>
        <h2 id="why" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
          A discovery machine, not a lottery.
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {WHY.map(([t, d], i) => (
            <FadeUp key={t} delay={i * 100} className="tilt rounded-3xl border border-line bg-card/80 p-6">
              <h3 className="font-display text-xl font-bold">{t}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{d}</p>
            </FadeUp>
          ))}
        </div>
        </FadeUp>
      </section>

      {/* activity */}
      {live && (
        <section className="py-14" aria-labelledby="activity">
        <FadeUp>
          <p className="eyebrow">Onchain activity</p>
          <h2 id="activity" className="mt-2 font-display text-4xl font-extrabold tracking-tight">
            Every spin is out in the open.
          </h2>
          <p className="mt-2 text-ink-soft">Each spin and each prize is recorded on Ink for anyone to check.</p>
          <Activity className="mt-6" />
        </FadeUp>
        </section>
      )}

      {/* cta */}
      <FadeUp>
      <section className="my-14 rounded-[2rem] border border-line bg-gradient-to-br from-lilac to-card p-10 text-center">
        <h2 className="font-display text-4xl font-extrabold tracking-tight">Your next Ink token is one spin away.</h2>
        <Link href="/app" className="btn btn-primary btn-shine mt-6">
          Launch app
        </Link>
      </section>
      </FadeUp>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-extrabold">{value}</dd>
      {sub && <dd className="text-sm text-ink-soft">≈ {sub}</dd>}
    </div>
  );
}
