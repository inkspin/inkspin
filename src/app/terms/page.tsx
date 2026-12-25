import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Terms" };

export default function Page() {
  return (
    <PageShell eyebrow="Last updated 25 December 2026" title="Terms">
      <div className="prose-ink max-w-3xl">
        <h2>1. What InkSpin is</h2>
        <p>InkSpin (inkspin.fun) is a prize machine on the Ink network. You pay a fixed price in ETH for 1 to 5 spins, and each spin pays one prize from a published prize pool to the wallet that spun.</p>

        <h2>2. Who can take part</h2>
        <p>You must be 18 or older and allowed to take part in paid games of chance where you live. Spins are not offered in Pakistan, and using tools to get around location checks is not permitted.</p>

        <h2>3. Price, odds and prizes</h2>
        <p>The price, each prize and its chance are shown before you spin and come straight from the pool contract. Odds are fixed for a published prize table and cannot change while a spin is in flight. A prize may be worth less than the price. Odds never depend on how much you spend, trade or hold, and a spin cannot be retried for a different result.</p>

        <h2>4. Payment and refunds</h2>
        <p>Your payment is held by the pool contract until your spin settles, then it becomes pool revenue. A settled spin is final. If a spin’s randomness is not revealed within its window, anyone can trigger a refund of the full price plus the published penalty, which you can withdraw to your wallet.</p>

        <h2>5. Prizes</h2>
        <p>Prizes are sent to the wallet that spun when the spin settles. If a token transfer fails, the prize is recorded for that wallet and can be claimed from the contract later. Only that wallet can receive it.</p>

        <h2>6. Wallets and network fees</h2>
        <p>You use your own wallet and pay Ink network fees for the transactions you send. InkSpin never asks for your seed phrase or private key and never asks for a token approval.</p>

        <h2>7. Tokens</h2>
        <p>The prize tokens are issued and controlled by third parties. InkSpin does not issue them, does not endorse them, and makes no statement about their value or future. Token values can fall to zero. Nothing on InkSpin is investment advice.</p>

        <h2>8. No affiliation</h2>
        <p>InkSpin is independent and is not affiliated with, sponsored by or endorsed by Ink, Kraken or any token issuer. Token names are used only to identify the tokens.</p>

        <h2>9. Risk and liability</h2>
        <p>InkSpin is provided as is. The smart contracts have not been independently audited. To the fullest extent the law allows, InkSpin is not liable for losses from token price changes, wallet or network problems, or third-party token contracts.</p>

        <h2>10. Changes and contact</h2>
        <p>The prize table and price may change between spins; any spin already accepted settles on the table and price it was accepted at. Questions go through <Link href="/support">Support</Link>.</p>
      </div>
    </PageShell>
  );
}
