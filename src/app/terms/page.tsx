import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Terms" };

export default function Page() {
  return (
    <PageShell eyebrow="Last updated 25 December 2026" title="Terms">
      <div className="prose-ink max-w-3xl">
        <h2>1. What InkSpin is</h2>
        <p>InkSpin (inkspin.fun) is a capsule machine on the Ink network. Each spin costs a fixed 5 USDC and draws one capsule from a fixed, prefunded edition. The capsule’s tokens can then be claimed by the wallet that spun.</p>

        <h2>2. Who can take part</h2>
        <p>You must be of legal age where you live and allowed to take part in paid prize draws there. Spins are only offered in the locations InkSpin has chosen to serve, and using tools to get around location checks is not permitted. Each wallet has a spin limit per edition, enforced by the contract.</p>

        <h2>3. Price, odds and prizes</h2>
        <p>The price, the remaining capsules and each token’s chance are shown before you spin and come straight from the contract. Each capsule holds a fixed amount set before the edition opens. A capsule may be worth less than its price. Odds never depend on how much you spend, trade or hold, and a draw cannot be retried for a different result.</p>

        <h2>4. Payment and refunds</h2>
        <p>Your 5 USDC is taken by the contract inside the spin transaction and is not refundable once your draw is accepted. If a draw cannot be completed because the randomness reveal fails, your payment stays held by the contract against that draw; contact us through <Link href="/support">Support</Link>.</p>

        <h2>5. Claims</h2>
        <p>A settled prize belongs to the wallet that spun and can be claimed at any time, including after the edition ends. Only that wallet can receive it.</p>

        <h2>6. Wallets and network fees</h2>
        <p>You use your own wallet and pay Ink network fees for the transactions you send. InkSpin never asks for your seed phrase or private key, and never asks you to approve more than one spin’s price.</p>

        <h2>7. Tokens</h2>
        <p>The prize tokens are issued and controlled by third parties. InkSpin does not issue them, does not endorse them, and makes no statement about their value or future. Token values can fall to zero. Nothing on InkSpin is investment advice.</p>

        <h2>8. The Inkbook</h2>
        <p>The Inkbook is a collection inside this app. It is not an NFT, a security or proof that you own any token.</p>

        <h2>9. No affiliation</h2>
        <p>InkSpin is independent and is not affiliated with, sponsored by or endorsed by Ink, Kraken or any token issuer. Token names are used only to identify the tokens.</p>

        <h2>10. Risk and liability</h2>
        <p>InkSpin is provided as is. The smart contracts have not been independently audited. To the fullest extent the law allows, InkSpin is not liable for losses from token price changes, wallet or network problems, or third-party token contracts.</p>

        <h2>11. Changes and contact</h2>
        <p>These terms may change for future editions; an edition already open keeps its published price, odds and prizes. Questions go through <Link href="/support">Support</Link>.</p>
      </div>
    </PageShell>
  );
}
