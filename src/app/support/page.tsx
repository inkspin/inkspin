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
        <h3>My spin says “Draw in progress”</h3>
        <p>Your spin was accepted and the random value is being revealed, which usually takes a few seconds. You can leave; the result will be there when you come back with the same wallet. Use Refresh to re-read the chain.</p>
        <h3>The spin is stuck or marked overdue</h3>
        <p>If the reveal misses its deadline, anyone can flag the request, which pauses new spins and records it on chain. Your spin is not cancelled and settles if the reveal arrives late. There is no reroll. Your 5 USDC stays held by the contract against your spin. Contact us with the request number shown on screen.</p>
        <h3>My wallet rejected or dropped the transaction</h3>
        <p>Nothing was taken. The 5 USDC only moves inside a successful spin. Try again.</p>
        <h3>I closed the page before opening my capsule</h3>
        <p>Come back with the same wallet. The capsule is waiting in the tray with the same result.</p>
        <h3>I can’t find my prize</h3>
        <p>
          Prizes wait in the machine contract for the winning wallet. Open <Link href="/activity">Activity</Link> with that wallet connected and press Claim. Claims work while new spins are paused and after the edition ends, and a failed claim can be retried. If this site is ever unavailable, the claim can be sent directly to the contract with <code>claim(drawId)</code>.
        </p>
        <h3>Wrong network</h3>
        <p>Use the wallet menu to switch to Ink. InkSpin never sends a transaction on any other network.</p>

        <h2>Wallet safety</h2>
        <ul>
          <li>InkSpin never asks for a seed phrase or private key.</li>
          <li>A spin asks you to approve exactly 5 USDC to the machine contract shown on screen. Reject any request for a larger or unlimited amount, or for a different contract.</li>
          <li>Nothing is signed when the page loads. Every request names the action and the contract first.</li>
          <li>Check that the address bar says inkspin.fun.</li>
        </ul>

        <h2>Contact</h2>
        {env.supportEmail ? (
          <p>
            Email <a href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a>. Include the draw number and the transaction hash. Never send a seed phrase.
          </p>
        ) : (
          <p>Reach the InkSpin team through the community where you found this site. Include the draw number and the transaction hash, and never share a seed phrase.</p>
        )}
      </div>
    </PageShell>
  );
}
