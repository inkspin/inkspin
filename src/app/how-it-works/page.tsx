import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "How it works" };

export default function Page() {
  return (
    <PageShell eyebrow="On Ink mainnet" title="How it works">
      <div className="prose-ink max-w-3xl">
        <h2>The edition</h2>
        <p>
          Each edition is a fixed set of capsules, each holding a set amount of one of five Ink tokens. It is a bag drawn without replacement: every capsule still in the machine is equally likely, and once a capsule is drawn it is gone. A token’s chance on your next spin is its remaining capsules divided by all remaining capsules. The <Link href="/odds">odds page</Link> shows the live counts, read straight from the contract.
        </p>
        <p>Every prize is in the machine before it opens. Rarity is an edition design choice, not a ranking of tokens and not an endorsement.</p>

        <h2>A spin, step by step</h2>
        <ol>
          <li>
            <strong>Connect a wallet on Ink.</strong> Connecting shares only your public address.
          </li>
          <li>
            <strong>Approve exactly 5 USDC.</strong> Your wallet asks you to let the machine take exactly one spin’s price. Never approve more.
          </li>
          <li>
            <strong>Spin.</strong> One transaction sends the 5 USDC and asks the machine for a capsule. The machine only accepts it if the odds you saw are still the odds on chain.
          </li>
          <li>
            <strong>Randomness.</strong> A random value is revealed a few seconds later and the contract picks your capsule. The result is fixed on chain the moment it settles.
          </li>
          <li>
            <strong>Open and claim.</strong> Open the capsule to see your stamp, then claim the tokens to your wallet. Claims stay open even after the edition ends.
          </li>
        </ol>
        <p>You can leave at any point. A settled result never changes, and reopening the page shows the same outcome.</p>

        <h2>Costs</h2>
        <p>Each spin costs 5 USDC plus Ink network gas for the approval, the spin and the claim. Gas on Ink is usually well under a cent. Your wallet shows every amount before you sign.</p>

        <h2>Fairness you can check</h2>
        <p>
          Before an edition opens, InkSpin commits on chain to a chain of secret values. Each spin is answered with the next value in that chain, mixed with the hash of the block after your spin, which nobody knows when you spin. So the outcome cannot be chosen or changed after you commit. Anyone can re-check any settled draw on the <Link href="/verify">verify page</Link>.
        </p>

        <h2>The Inkbook</h2>
        <p>Every capsule you open adds a stamp to your Inkbook. Five stamps complete one picture, and completing it unlocks a downloadable poster. The Inkbook is a collection in this app. It is not an NFT, cannot be traded, and is not a record of what your wallet holds.</p>

        <h2>Risks</h2>
        <ul>
          <li>You can lose money. A capsule can be worth less than the 5 USDC it cost, and token prices can fall to zero.</li>
          <li>The tokens are third-party contracts. Some issuers can pause, freeze or upgrade their token.</li>
          <li>The InkSpin contracts have not been independently audited.</li>
          <li>InkSpin runs the randomness reveal. It cannot change an outcome, but if it stopped revealing, a pending spin would wait and new spins would pause. Your 5 USDC stays held by the contract, never by InkSpin.</li>
        </ul>
        <p>
          See <Link href="/support">Support</Link>, <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.
        </p>
      </div>
    </PageShell>
  );
}
