import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "How it works" };

export default function Page() {
  return (
    <PageShell eyebrow="On Ink" title="How it works">
      <div className="prose-ink max-w-3xl">
        <h2>The prize pool</h2>
        <p>
          InkSpin holds a pool of Ink tokens. Each prize is a fixed amount of one token with a published weight, and its chance on every pull is its weight divided by the total. The odds are stored on the pool contract, shown on every prize in the <Link href="/app">app</Link>, and cannot change while any spin is in flight.
        </p>
        <p>Tiers (Common, Rare, Epic, Legendary) are labels for how hard a prize is to pull. They are not a ranking of tokens and not an endorsement.</p>

        <h2>A spin, step by step</h2>
        <ol>
          <li>
            <strong>Connect a wallet on Ink.</strong> Connecting shares only your public address.
          </li>
          <li>
            <strong>Pick 1, 3 or 5 spins.</strong> The price and every prize’s odds are on screen before you pay.
          </li>
          <li>
            <strong>Spin.</strong> One transaction sends the ETH to the pool contract. There is no token approval. The pool only accepts the spin if it holds enough of every prize to pay you whatever you pull.
          </li>
          <li>
            <strong>Reveal and payout.</strong> A few seconds later the randomness is revealed and the contract pays each prize straight to your wallet. InkSpin runs this automatically and pays its gas.
          </li>
        </ol>

        <h2>Costs</h2>
        <p>You pay the spin price in ETH plus a small Ink network fee for one transaction, usually well under a cent. There is no randomness fee and nothing to claim afterwards.</p>

        <h2>Fairness you can check</h2>
        <p>
          Before any spin, InkSpin publishes commitments to secret values on chain. Each spin uses the next one, mixed with the hash of the Ink block after your spin, which nobody knows when you spin. So nobody can choose your result. Once revealed, anyone can recompute every prize from the published word and the prize table.
        </p>

        <h2>If something goes wrong</h2>
        <p>
          A spin’s randomness must be revealed within about two hours. If it isn’t, anyone can trigger a refund: you get the full price back plus a penalty paid from the operator’s bond. Missed reveals are counted publicly on the randomness contract, and they never block other spins.
        </p>

        <h2>Risks</h2>
        <ul>
          <li>It’s a game of chance. Prizes can be worth less than the spin price, and token prices can fall to zero.</li>
          <li>The tokens are third-party contracts. Some issuers can pause, freeze or upgrade their token.</li>
          <li>The InkSpin contracts have not been independently audited.</li>
          <li>InkSpin runs the randomness reveal. It cannot change an outcome; if it fails to reveal, your spin is refunded with a penalty.</li>
        </ul>
        <p>
          See <Link href="/support">Support</Link>, <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.
        </p>
      </div>
    </PageShell>
  );
}
