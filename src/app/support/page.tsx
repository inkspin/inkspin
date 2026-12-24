import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Support" };

export default function Page() {
  return (
    <PageShell eyebrow="Recovery and safety" title="Support">
      <div className="prose-ink max-w-3xl">
        <h2>Play money</h2>
        <h3>I closed the page before opening my capsule</h3>
        <p>Come back on the same device and browser. The capsule is waiting in the tray with the same result.</p>
        <h3>My Inkbook is empty or gone</h3>
        <p>Play-money data lives only in this browser. It is lost if you start over, clear site data, use private browsing, or switch device or browser. It cannot be restored, and it has no value.</p>
        <h3>I see a storage warning</h3>
        <p>Your browser is blocking storage, so the game is running in memory and will be lost on reload. Leave private mode or allow site data to keep your run.</p>
        <h3>The machine says “Edition complete”</h3>
        <p>All 200 play-money capsules have been drawn. Use “Start over” under the main button to start a fresh run.</p>

        <h2>Chain modes</h2>
        <h3>My draw says “Draw in progress”</h3>
        <p>Your request was accepted and is waiting for the randomness provider. You can leave; the result will be there when you return with the same wallet. Use Refresh to re-read the chain.</p>
        <h3>The draw is stuck or marked overdue</h3>
        <p>If the provider misses its deadline, anyone can flag the request, which halts new draws and records an incident. Your draw is not cancelled and will settle if the provider answers late. There is no reroll. Note the request ID shown on screen when contacting the operator.</p>
        <h3>My wallet rejected or dropped the transaction</h3>
        <p>Nothing was consumed and no entry fee was taken. The fee is only charged inside a successful request. Try again.</p>
        <h3>I paid but the draw has not settled</h3>
        <p>Your entry fee is held by the contract against your draw and cannot be withdrawn by the operator until the draw settles. If the randomness provider is overdue, see “stuck or marked overdue” below and contact the operator with the request ID.</p>
        <h3>I can’t find my reward</h3>
        <p>Settled rewards wait in the machine contract as a claim bound to the winning wallet. Open <Link href="/activity">Activity</Link> with that wallet connected and press Claim. Claims work while new draws are paused and after the edition ends. If a claim transaction fails it is not consumed; retry it. If the web app is unavailable, the claim can be sent directly to the contract with <code>claim(drawId)</code>; the repository’s operations guide has the exact command.</p>
        <h3>Wrong network</h3>
        <p>Use the wallet menu to switch to the network shown on the mode badge. InkSpin never sends a transaction on a network other than the one the edition is deployed to.</p>

        <h2>Wallet safety</h2>
        <ul>
          <li>InkSpin never asks for a seed phrase or private key.</li>
          <li>A paid spin asks you to approve exactly the entry price ($5) to the machine contract shown on screen. Reject any prompt for a larger or unlimited allowance, or for a different contract.</li>
          <li>Nothing is signed on page load. Every prompt names the action and the contract first.</li>
          <li>Check the address bar. Only use a link you trust.</li>
        </ul>

        <h2>Contact</h2>
        {env.supportEmail ? (
          <p>
            Email <a href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a>. Include the mode, the draw identifier and, for chain draws, the transaction hash. Never send a seed phrase.
          </p>
        ) : (
          <p>No contact address is configured for this build. The recovery steps above work without one.</p>
        )}
      </div>
    </PageShell>
  );
}
