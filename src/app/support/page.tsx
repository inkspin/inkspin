import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { Faq, HelpBadge, SafetyChecklist, StatusGuide } from "@/components/pool/explainers";
import { FadeUp } from "@/components/pool/motion";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Support" };

const SAFETY = [
  "InkSpin never asks for a seed phrase or private key.",
  "A spin is one ETH payment to the pool contract shown in the app. InkSpin never asks for a token approval; reject any that claims to be from us.",
  "Nothing is signed when the page loads. Every request names the action and the contract first.",
  "Check that the address bar says inkspin.fun.",
];

const FAQ = [
  {
    q: "My wallet rejected or dropped the transaction",
    a: "Nothing was taken. ETH only moves inside a successful spin. Try again.",
  },
  {
    q: "I can’t see a prize in my wallet",
    a: (
      <>
        Some wallets hide new tokens until you add them. Use the token contract link on the prize in the app. If a transfer ever failed, the prize is held for you in the pool contract and can be claimed there with <code>claimOwed(token)</code>.
      </>
    ),
  },
  {
    q: "“The pool is restocking”",
    a: "The pool only accepts spins it can pay in full, whatever you pull. When stock runs low, spins pause until it’s restocked.",
  },
  {
    q: "Wrong network",
    a: "Use the wallet menu to switch to Ink. InkSpin never sends a transaction on any other network.",
  },
  {
    q: "Can I leave while my spin is revealing?",
    a: (
      <>
        Yes. Your prizes are sent to your wallet either way, and the <Link href="/app">app</Link> shows them when you come back with the same wallet.
      </>
    ),
  },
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
    <PageShell eyebrow="Help and safety" title="Support" intro="What every spin status means, how to stay safe, and how to reach us." aside={<div className="hidden md:block"><HelpBadge /></div>}>
      <div className="space-y-14">
        <section aria-labelledby="status" className="rise-in">
          <H2 id="status">What your spin status means</H2>
          <p className="mt-2 text-ink-soft">These are the labels on your spins in the app.</p>
          <div className="mt-5">
            <StatusGuide />
          </div>
        </section>

        <FadeUp>
          <section aria-labelledby="safety" className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-start">
            <div>
              <H2 id="safety">Wallet safety</H2>
              <p className="mt-2 leading-relaxed text-ink-soft">Four rules that keep you safe on InkSpin and everywhere else on chain.</p>
            </div>
            <SafetyChecklist items={SAFETY} />
          </section>
        </FadeUp>

        <FadeUp>
          <section aria-labelledby="faq">
            <H2 id="faq">Common questions</H2>
            <div className="mt-5">
              <Faq items={FAQ} />
            </div>
          </section>
        </FadeUp>

        <FadeUp>
          <section aria-labelledby="contact" className="relative overflow-hidden rounded-[2rem] border border-line bg-gradient-to-br from-lilac to-card p-8">
            <div className="float-y pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-mint/40 blur-2xl" aria-hidden="true" />
            <H2 id="contact">Contact</H2>
            {env.supportEmail ? (
              <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">
                Email <a className="font-semibold text-ink underline" href={`mailto:${env.supportEmail}`}>{env.supportEmail}</a>. Include the spin number and the transaction hash. Never send a seed phrase.
              </p>
            ) : (
              <p className="mt-2 max-w-2xl leading-relaxed text-ink-soft">Reach the InkSpin team through the community where you found this site. Include the spin number and the transaction hash, and never share a seed phrase.</p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/app" className="btn btn-primary btn-shine">
                Open the app
              </Link>
              <Link href="/how-it-works" className="btn !min-h-14 !px-6">
                How it works
              </Link>
            </div>
          </section>
        </FadeUp>
      </div>
    </PageShell>
  );
}
