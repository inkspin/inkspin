import type { Metadata } from "next";
import { Draft, PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Terms (draft)" };

export default function Page() {
  return (
    <PageShell eyebrow="Draft pending legal review" title="Terms">
      <Draft />
      <div className="prose-ink max-w-3xl">
        <h2>1. What InkSpin is</h2>
        <p>InkSpin is software that presents a capsule-machine interface for discovering tokens on the Ink network. In its default play-money mode it is a simulation with no monetary value.</p>
        <h2>2. Play-money mode</h2>
        <p>Play-money pulls are simulated. Quantities shown are examples. You receive no tokens, no rights and nothing of value. Play-money data is stored only in your browser and can be reset or lost.</p>
        <h2>3. Play money</h2>
        <p>Play-money spins cost credits that have no value, cannot be purchased and cannot be withdrawn or exchanged.</p>
        <h2>4. Paid spins (not active)</h2>
        <p>The software supports paid spins at a fixed price of $5 per spin, payable in a USD stablecoin. This mode is switched off. Paying for a chance-based prize is treated as gambling or a regulated prize competition in many jurisdictions, and it may be unlawful where you live. If it is ever activated, it will be offered only where the operator holds the necessary licence or legal basis, only to adults who pass eligibility checks, and its rules will be published first: the operator, permitted jurisdictions, price, exact prize amounts, odds, per-wallet limits, start and end times and the governing contracts. Odds are never tied to spending, trading or holdings, and there are no paid retries of the same draw. [Licensing, consumer, refund and responsible-play terms to be completed by counsel.]</p>
        <p>The total cost of prizes in an edition is lower than the total paid in entry fees. A capsule may be worth less than its price.</p>
        <h2>5. Wallets and gas</h2>
        <p>In chain modes you interact through your own wallet and pay the entry price and network fees for transactions you send. Never share a seed phrase or private key; InkSpin will never ask for one.</p>
        <h2>6. Tokens</h2>
        <p>Tokens are created and controlled by third parties. InkSpin does not issue them, does not endorse them and makes no statement about their value, safety or future. Token values can fall to zero.</p>
        <h2>7. The Inkbook</h2>
        <p>The Inkbook is an in-app collection. It is not an NFT, security, or evidence of token ownership.</p>
        <h2>8. No affiliation</h2>
        <p>InkSpin is independent. It is not affiliated with, sponsored by or endorsed by Ink, Kraken or any token issuer. Token names and symbols are used only to identify the assets.</p>
        <h2>9. No warranty</h2>
        <p>The software is provided as is. The smart contracts have not been independently audited. [Limitation of liability, governing law and dispute terms to be completed by counsel.]</p>
        <h2>10. Operator</h2>
        <p>[Operating entity, registered address and contact to be completed before any public campaign.]</p>
      </div>
    </PageShell>
  );
}
