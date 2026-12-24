"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MODE_BADGE, MODE_LABEL } from "@/adapters/types";
import { LogoMark, Wordmark } from "@/art/Logo";
import type { Mode } from "@/domain/types";
import { useSound, useTheme } from "@/lib/hooks";
import { useEdition } from "./EditionProvider";
import { Sheet } from "./Sheet";

const WalletPanel = dynamic(() => import("./WalletPanel").then((m) => m.WalletPanel), {
  ssr: false,
  loading: () => <p className="mt-3 text-sm text-ink-soft">Loading wallet tools…</p>,
});

const NAV: [string, string][] = [
  ["/", "Machine"],
  ["/inkbook", "Inkbook"],
  ["/odds", "Odds"],
];
const MORE: [string, string][] = [
  ["/activity", "Activity"],
  ["/how-it-works", "How it works"],
  ["/verify", "Verify a draw"],
  ["/support", "Support"],
];

const MODE_NOTE: Record<Mode, string> = {
  demo: "Simulated $5 spins paid with play money, stored on this device. No wallet, no signature, no real money.",
  local: "Anvil test chain on your computer with mock tokens and the real contract logic.",
  sepolia: "Ink Sepolia testnet with test assets only.",
  ink: "Live on Ink mainnet. Each spin costs 5 USDC plus network gas.",
};

export function ModeChip({ mode, className = "" }: { mode: Mode; className?: string }) {
  return (
    <span className={`chip ${mode === "demo" ? "chip-demo" : "chip-test"} ${className}`} data-testid="mode-chip">
      {MODE_BADGE[mode]}
    </span>
  );
}

export function TopBar() {
  const pathname = usePathname();
  const { mode, modes, setMode, switching, snapshot } = useEdition();
  const [sound, setSound] = useSound();
  const [theme, setTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const [wallet, setWallet] = useState(false);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-5">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-lg pr-2" aria-label="InkSpin home">
          <LogoMark size={30} />
          <Wordmark height={19} className="text-ink" />
        </Link>

        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-semibold transition-colors hover:bg-lilac ${isActive(href) ? "bg-lilac" : ""}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {pathname !== "/" && <ModeChip mode={mode} className="mr-1 hidden lg:inline-flex" />}
          <button
            type="button"
            className="btn btn-ghost btn-sm !min-h-11 !min-w-11 !px-0"
            aria-pressed={sound}
            aria-label={sound ? "Turn sound off" : "Turn sound on"}
            title={sound ? "Sound on" : "Sound off"}
            onClick={() => setSound(!sound)}
            data-testid="sound-toggle"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="currentColor" fillOpacity={sound ? 0.25 : 0} />
              {sound ? <path d="M13 7a4 4 0 0 1 0 6M15.3 4.8a7 7 0 0 1 0 10.4" /> : <path d="M13.5 7.5l4 5M17.5 7.5l-4 5" />}
            </svg>
          </button>
          <button
            type="button"
            className="btn btn-sm hidden md:inline-flex"
            onClick={() => setWallet(true)}
            data-testid="wallet-menu"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="1.5" y="3.5" width="13" height="10" rx="2.5" />
              <path d="M10 8.5h4.5" strokeLinecap="round" />
            </svg>
            {mode === "demo" ? "Wallet" : snapshot.wallet?.address ? `${snapshot.wallet.address.slice(0, 6)}…${snapshot.wallet.address.slice(-4)}` : "Connect wallet"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm !min-h-11 !min-w-11 !px-0 md:hidden" aria-label="Open menu" onClick={() => setMenu(true)} data-testid="menu-button">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <Sheet open={menu} onOpenChange={setMenu} title="Menu">
        <nav aria-label="Menu" className="mt-3 grid gap-1">
          {[...NAV, ...MORE].map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setMenu(false)} aria-current={isActive(href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-xl px-3 font-display text-lg font-bold hover:bg-lilac ${isActive(href) ? "bg-lilac" : ""}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setMenu(false);
              setWallet(true);
            }}
          >
            Wallet &amp; mode
          </button>
          <button type="button" className="btn" onClick={() => setTheme(theme === "night" ? "day" : "night")}>
            {theme === "night" ? "Lights on" : "After hours"}
          </button>
        </div>
        <div className="mt-3">
          <ModeChip mode={mode} />
        </div>
      </Sheet>

      <Sheet open={wallet} onOpenChange={setWallet} title="Wallet & mode" testId="wallet-sheet">
        <fieldset className={`mt-3 grid gap-2 ${modes.length < 2 ? "hidden" : ""}`} disabled={switching}>
          <legend className="eyebrow mb-1">Mode</legend>
          {modes.map((m) => (
            <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] p-3 ${mode === m ? "border-ink bg-lilac" : "border-line"}`}>
              <input type="radio" name="mode" className="mt-1 h-4 w-4 accent-[#6038EB]" checked={mode === m} onChange={() => setMode(m)} data-testid={`mode-${m}`} />
              <span>
                <span className="block font-semibold">{MODE_LABEL[m]}</span>
                <span className="block text-sm text-ink-soft">{MODE_NOTE[m]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {mode === "demo" ? (
          <p className="mt-4 rounded-xl bg-lilac p-3 text-sm">
            Play-money mode needs no wallet: nothing here will ask you to connect, sign or pay. Wallet tools appear only in a chain mode.
          </p>
        ) : (
          <WalletPanel />
        )}
        <div className="mt-4 hidden border-t border-line pt-4 md:block">
          <button type="button" className="btn btn-sm" onClick={() => setTheme(theme === "night" ? "day" : "night")}>
            {theme === "night" ? "Lights on" : "After hours"}
          </button>
        </div>
      </Sheet>
    </header>
  );
}
