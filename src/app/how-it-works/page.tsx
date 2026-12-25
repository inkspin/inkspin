import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { FairnessFlow, PullPicker, RefundTimeline, StepFlow } from "@/components/pool/explainers";
import { FadeUp } from "@/components/pool/motion";

export const metadata: Metadata = { title: "How it works" };

const SPIN_STEPS: [string, string][] = [
  ["Connect a wallet on Ink.", "Connecting shares only your public address. It never costs anything or asks for a signature."],
  ["Pick 1, 3 or 5 spins.", "The price and every prize’s odds are on screen before you pay."],
  ["Spin.", "One transaction sends the ETH to the pool contract. There is no token approval. The pool only accepts the spin if it holds enough of every prize to pay you whatever you pull."],
  ["Reveal and payout.", "A few seconds later the randomness is revealed and the contract pays each prize straight to your wallet. InkSpin runs this automatically and pays its gas."],
];

function H2({ children, id }: { children: React.ReactNode; id: string }) {
  return (
    <h2 id={id} className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
      {children}
    </h2>
  );
}

export default function Page() {
  return (
    <PageShell eyebrow="On Ink" title="How it works" intro="Pay a little ETH, spin up to five times in one transaction, and get random Ink tokens from a pool whose odds are published on chain.">
      <div className="space-y-14">
        <div className="rise-in">
          <StepFlow />
        </div>

        <FadeUp>
          <section aria-labelledby="pool" className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-start">
            <div className="prose-ink">
              <H2 id="pool">The prize pool</H2>
              <p>
                InkSpin holds a pool of Ink tokens. Each prize is a fixed amount of one token with a published weight, and its chance on every pull is its weight divided by the total. The odds are stored on the pool contract, shown on every prize in the <Link href="/app">app</Link>, and cannot change while any spin is in flight.
              </p>
              <p>Tiers (Common, Rare, Epic, Legendary) are labels for how hard a prize is to pull. They are not a ranking of tokens and not an endorsement.</p>
            </div>
            <PullPicker />
          </section>
        </FadeUp>

        <section aria-labelledby="steps">
          <FadeUp>
            <H2 id="steps">A spin, step by step</H2>
          </FadeUp>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2">
            {SPIN_STEPS.map(([t, d], i) => (
              <li key={t}>
                <FadeUp delay={i * 110} className="tilt flex h-full gap-4 rounded-3xl border border-line bg-card/80 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lilac font-display text-lg font-extrabold text-violet">{i + 1}</span>
                  <div>
                    <p className="font-semibold">{t}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{d}</p>
                  </div>
                </FadeUp>
              </li>
            ))}
          </ol>
        </section>

        <FadeUp>
          <section aria-labelledby="costs" className="rounded-3xl border border-line bg-gradient-to-br from-lilac/70 to-card p-6">
            <H2 id="costs">Costs</H2>
            <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">You pay the spin price in ETH plus a small Ink network fee for one transaction, usually well under a cent. There is no randomness fee and nothing to claim afterwards.</p>
          </section>
        </FadeUp>

        <FadeUp>
          <section aria-labelledby="fair">
            <H2 id="fair">Fairness you can check</H2>
            <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">Before any spin, InkSpin publishes commitments to secret values on chain. Each spin uses the next one, mixed with the hash of the Ink block after your spin, which nobody knows when you spin.</p>
            <div className="mt-5">
              <FairnessFlow />
            </div>
          </section>
        </FadeUp>

        <FadeUp>
          <section aria-labelledby="wrong">
            <H2 id="wrong">If something goes wrong</H2>
            <p className="mt-2 max-w-3xl leading-relaxed text-ink-soft">
              A spin’s randomness must be revealed within about two hours. If it isn’t, anyone can trigger a refund: you get the full price back plus a penalty paid from the operator’s bond. Missed reveals are counted publicly on the randomness contract, and they never block other spins.
            </p>
            <div className="mt-5">
              <RefundTimeline />
            </div>
          </section>
        </FadeUp>

        <FadeUp>
          <section aria-labelledby="risks" className="prose-ink max-w-3xl">
            <H2 id="risks">Risks</H2>
            <ul>
              <li>It’s a game of chance. Prizes can be worth less than the spin price, and token prices can fall to zero.</li>
              <li>The tokens are third-party contracts. Some issuers can pause, freeze or upgrade their token.</li>
              <li>The InkSpin contracts have not been independently audited.</li>
              <li>InkSpin runs the randomness reveal. It cannot change an outcome; if it fails to reveal, your spin is refunded with a penalty.</li>
            </ul>
            <p>
              See <Link href="/support">Support</Link>, <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.
            </p>
          </section>
        </FadeUp>

        <FadeUp>
          <div className="rounded-[2rem] border border-line bg-gradient-to-br from-lilac to-card p-8 text-center">
            <p className="font-display text-3xl font-extrabold tracking-tight">Seen enough? Pull the lever.</p>
            <Link href="/app" className="btn btn-primary btn-shine mt-5">
              Spin now
            </Link>
          </div>
        </FadeUp>
      </div>
    </PageShell>
  );
}
