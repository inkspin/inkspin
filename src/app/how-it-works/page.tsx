import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "How it works" };

export default function Page() {
  return (
    <PageShell eyebrow="The actual flows" title="How it works">
      <div className="prose-ink max-w-3xl">
        <h2>The edition</h2>
        <p>First Press · 001 is a finite run of 200 capsules across 5 Ink tokens. It is a bag drawn without replacement: every capsule that is still in the machine is equally likely, and once a capsule is drawn it is gone. A token’s chance on the next pull is always its remaining capsules divided by all remaining capsules. The <Link href="/odds">odds page</Link> shows the live counts.</p>
        <p>Rarity (Common, Rare, Epic, Legendary) is an edition design choice. It is not a ranking of tokens and not an endorsement.</p>

        <h2>Modes</h2>
        <h3>Play money (default)</h3>
        <ul>
          <li>Each spin costs $5 of play money. You start with $1,000 of it, enough for the whole run. It is not real, cannot be bought and cannot be cashed out.</li>
          <li>Instant, and stored only in this browser. No wallet, no signature, no transaction.</li>
          <li>The 5 tokens are real-world identities, but the quantities are simulated examples with no monetary value. Nothing is sent to you.</li>
          <li>The random pick uses your browser’s cryptographic random source with unbiased sampling.</li>
          <li>You can start over at any time. Starting over clears this device’s draws and Inkbook.</li>
        </ul>
        <h3>Local chain (developers)</h3>
        <ul>
          <li>Runs against an Anvil test chain on the developer’s own computer with mock tokens and the real machine contract.</li>
          <li>It uses the same randomness contract as Ink, InkSpin’s own commit-reveal design, with test tokens that have no value. That contract has not been independently reviewed.</li>
        </ul>
        <h3>Ink Sepolia (opt-in test)</h3>
        <ul><li>Test assets only, visibly labelled. Not enabled unless the operator deploys a test edition.</li></ul>
        <h3>Ink mainnet</h3>
        <ul>
          <li>Today: read-only token discovery. Paid spins are not active.</li>
          <li>The software includes a paid mode that is disabled by default. In it, each spin costs a fixed $5 in a USD stablecoin, the machine is stocked with every prize in advance, and the price, the odds and what is inside every capsule are shown before you pay. You approve exactly $5 per spin, never an open-ended allowance, and you also pay network gas.</li>
          <li>Paying for a chance-based prize is regulated gambling in many places. Paid mode cannot be switched on without the operator’s approval, a gaming licence or written legal basis for each permitted jurisdiction, enforced age and location checks, verified deployments, a verified randomness provider, an independent contract review and full prefunding.</li>
        </ul>

        <h2>A chain draw, step by step</h2>
        <ol>
          <li><strong>Pay and request.</strong> You approve exactly the $5 entry fee, then send one transaction to the machine with a one-use eligibility authorization bound to your wallet. The fee is held in the contract until your draw settles. The machine accepts it only if it is open, funded, not paused, has inventory and no other draw is in flight.</li>
          <li><strong>Randomness.</strong> The machine asks its randomness provider for one random word. This is asynchronous, so the machine shows “Draw in progress”. Only one draw is in flight at a time so that the odds you accepted are exactly the odds you get.</li>
          <li><strong>Settlement.</strong> Anyone can finalize the delivered word. The contract converts it to an index, walks the slots, removes exactly one capsule and records an immutable claim for your wallet.</li>
          <li><strong>Claim.</strong> A separate transaction transfers the reward. It pays only the winning wallet, works even while new draws are paused or after the edition ends, and can be retried if it fails.</li>
        </ol>
        <p>You can leave at any point. A settled result never changes, and reopening the page shows the same outcome.</p>

        <h2>Gas</h2>
        <p>In chain modes you pay the network fee for the transactions you send, on top of the entry price. InkSpin does not describe anything as gasless. Your wallet shows the fee before you sign.</p>

        <h2>What you pay and what you can get</h2>
        <p>A spin is a purchase of one sealed capsule. What is inside may be worth less than the $5 you paid, and across the whole edition the prizes together cost the operator less than players pay in. That difference is how the machine is funded. Do not spin with money you cannot afford to lose.</p>

        <h2>The Inkbook</h2>
        <p>The Inkbook is an in-app collection derived from the capsules you have opened. It is not an NFT, it cannot be traded, and it does not show what any wallet currently holds. Completing all 5 stamps unlocks a downloadable poster. It unlocks nothing financial.</p>

        <h2>Risks to understand</h2>
        <ul>
          <li>You can lose money. A capsule can be worth less than its price, and token prices are volatile and can fall to zero. InkSpin promises no value.</li>
          <li>Tokens are third-party contracts. Issuers may be able to pause, freeze or upgrade them.</li>
          <li>Smart contracts can have bugs. The contracts in this repository have not been independently audited.</li>
          <li>If a randomness provider fails to answer, the affected draw waits and new draws halt. There is no reroll.</li>
        </ul>
        <p>See <Link href="/verify">Verify a draw</Link>, <Link href="/support">Support</Link>, <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.</p>
      </div>
    </PageShell>
  );
}
