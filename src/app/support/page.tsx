import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Support" };

export default function Page() {
  return (
    <PageShell eyebrow="Help and safety" title="Support">
      <div className="prose-ink max-w-3xl">
        <h2>Spins</h2>
        <h3>My spin says “Revealing…”</h3>
        <p>Your spin was accepted and the randomness is being revealed, which usually takes a few seconds. You can leave; your prizes are sent to your wallet either way, and the <Link href="/app">app</Link> shows them when you come back with the same wallet.</p>
        <h3>My spin says “Refund due”</h3>
        <p>Its randomness wasn’t revealed within its window. Press Refund (anyone can), then Withdraw: you get the full price back plus a penalty from the operator’s bond. Other spins are not affected.</p>
        <h3>My wallet rejected or dropped the transaction</h3>
        <p>Nothing was taken. ETH only moves inside a successful spin. Try again.</p>
        <h3>I can’t see a prize in my wallet</h3>
        <p>Some wallets hide new tokens until you add them. Use the token contract link on the prize in the app. If a transfer ever failed, the prize is held for you in the pool contract and can be claimed there with <code>claimOwed(token)</code>.</p>
        <h3>“The pool is restocking”</h3>
        <p>The pool only accepts spins it can pay in full, whatever you pull. When stock runs low, spins pause until it’s restocked.</p>
        <h3>Wrong network</h3>
        <p>Use the wallet menu to switch to Ink. InkSpin never sends a transaction on any other network.</p>

        <h2>Wallet safety</h2>
        <ul>
          <li>InkSpin never asks for a seed phrase or private key.</li>
          <li>A spin is one ETH payment to the pool contract shown in the app. InkSpin never asks for a token approval; reject any that claims to be from us.</li>
          <li>Nothing is signed when the page loads. Every request names the action and the contract first.</li>
          <li>Check that the address bar says inkspin.fun.</li>
        </ul>

        <h2>Contact</h2>
        {env.supportEmail ? (
          <p>
            Email <a href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a>. Include the spin number and the transaction hash. Never send a seed phrase.
          </p>
        ) : (
          <p>Reach the InkSpin team through the community where you found this site. Include the spin number and the transaction hash, and never share a seed phrase.</p>
        )}
      </div>
    </PageShell>
  );
}
