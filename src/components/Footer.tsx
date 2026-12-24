import Link from "next/link";
import { LogoMark } from "@/art/Logo";
import { env } from "@/lib/env";

const LINKS: [string, string][] = [
  ["/how-it-works", "How it works"],
  ["/odds", "Odds"],
  ["/activity", "Activity"],
  ["/verify", "Verify a draw"],
  ["/support", "Support"],
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/operator", "Operator"],
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 text-sm text-ink-soft md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <LogoMark size={22} /> InkSpin
          </div>
          <p className="mt-2 leading-relaxed">
            Play-money mode uses play money and simulated quantities with no monetary value. Paid spins with real money are not active. The Inkbook is an in-app collection, not an NFT and not proof that you hold any token. InkSpin is an independent project and is not affiliated with or endorsed by Ink, Kraken or any token issuer.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-1 sm:grid-cols-4 md:grid-cols-2">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-9 items-center hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
          {env.socialX && (
            <a href={env.socialX} rel="noreferrer noopener" target="_blank" className="inline-flex min-h-9 items-center hover:text-ink hover:underline">
              X
            </a>
          )}
        </nav>
      </div>
    </footer>
  );
}
