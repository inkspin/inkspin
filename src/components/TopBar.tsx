"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoMark, Wordmark } from "@/art/Logo";
import { useTheme } from "@/lib/hooks";
import { usePool } from "@/lib/pool/store";
import { WalletButton } from "./pool/WalletButton";
import { Sheet } from "./Sheet";

const NAV: [string, string][] = [
  ["/", "Home"],
  ["/app", "Spin"],
  ["/how-it-works", "How it works"],
  ["/support", "Support"],
];

export function TopBar() {
  const pathname = usePathname();
  const [theme, setTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const s = usePool();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const live = s.status === "ready" && s.pool && !s.pool.paused && s.pool.pullsAvailable > 0;

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 rounded-full border border-line bg-card/85 px-3 shadow-[0_8px_30px_rgba(26,16,51,0.08)] backdrop-blur-md">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-full pr-2" aria-label="InkSpin home">
          <LogoMark size={30} />
          <Wordmark height={19} className="text-ink" />
        </Link>

        <nav aria-label="Main" className="ml-3 hidden items-center gap-0.5 md:flex">
          {NAV.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-semibold transition-colors hover:bg-lilac ${isActive(href) ? "bg-lilac" : ""}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-semibold lg:inline-flex" data-testid="pool-status-chip">
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-mint-deep" : "bg-ink-soft/40"}`} aria-hidden="true" />
            {s.status === "not-launched" ? "Opening soon" : live ? (s.network === "local" ? "Local test chain" : "Live on Ink") : s.pool?.paused ? "Paused" : "Ink"}
          </span>
          <button type="button" className="btn btn-ghost btn-sm hidden !min-h-10 !min-w-10 !px-0 sm:inline-flex" aria-label={theme === "night" ? "Lights on" : "Lights off"} onClick={() => setTheme(theme === "night" ? "day" : "night")}>
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
              {theme === "night" ? <circle cx="10" cy="10" r="4" /> : <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" />}
            </svg>
          </button>
          <WalletButton className="hidden md:block" />
          <button type="button" className="btn btn-ghost btn-sm !min-h-11 !min-w-11 !px-0 md:hidden" aria-label="Open menu" onClick={() => setMenu(true)} data-testid="menu-button">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <Sheet open={menu} onOpenChange={setMenu} title="Menu">
        <nav aria-label="Menu" className="mt-3 grid gap-1">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setMenu(false)} aria-current={isActive(href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-xl px-3 font-display text-lg font-bold hover:bg-lilac ${isActive(href) ? "bg-lilac" : ""}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          <WalletButton />
          <button type="button" className="btn btn-sm" onClick={() => setTheme(theme === "night" ? "day" : "night")}>
            {theme === "night" ? "Lights on" : "After hours"}
          </button>
        </div>
      </Sheet>
    </header>
  );
}
