"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { poolStore, usePool } from "@/lib/pool/store";
import { fmtEth, short } from "./ui";

const LocalWalletTools = dynamic(() => import("./LocalWallet").then((m) => m.LocalWalletTools), { ssr: false });

/** Wallet button with a small menu: pick a browser wallet, switch network, disconnect. */
export function WalletButton({ className = "" }: { className?: string }) {
  const s = usePool();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const store = poolStore();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const connectors = open ? store.connectors() : [];
  const label = s.wallet.address ? short(s.wallet.address) : "Connect wallet";

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button type="button" className="btn btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="wallet-button">
        <span className={`h-2 w-2 rounded-full ${s.wallet.connected ? (s.wallet.wrongChain ? "bg-persimmon" : "bg-mint-deep") : "bg-ink-soft/40"}`} aria-hidden="true" />
        {label}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-line bg-card p-3 shadow-[0_12px_40px_rgba(26,16,51,0.18)]" data-testid="wallet-menu">
          {s.status === "not-launched" && <p className="text-sm text-ink-soft">The prize pool isn’t open yet. You can connect once it is.</p>}
          {s.status === "ready" && !s.wallet.connected && (
            <>
              <p className="eyebrow">Connect a wallet</p>
              <div className="mt-2 grid gap-1.5">
                {connectors.length === 0 && <p className="text-sm text-ink-soft">No browser wallet found. Install one that supports Ink (for example Rabby or MetaMask), then reload.</p>}
                {connectors.map((c) => (
                  <button
                    key={c.uid}
                    type="button"
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-left font-semibold hover:bg-lilac"
                    data-testid={`connect-${c.id}`}
                    onClick={() =>
                      store
                        .connect(c.uid)
                        .then(() => setOpen(false))
                        .catch((e) => setErr(e.message))
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data: URIs from the wallet itself */}
                    {c.icon ? <img src={c.icon} alt="" width={20} height={20} className="rounded" /> : <span className="h-5 w-5 rounded bg-lilac" />}
                    {c.name}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-soft">Connecting never asks for a signature or spends anything.</p>
            </>
          )}
          {s.wallet.connected && (
            <div className="grid gap-2 text-sm">
              <div>
                <p className="eyebrow">Connected</p>
                <p className="mono mt-1" data-testid="wallet-address">
                  {s.wallet.address}
                </p>
                {s.player && <p className="mt-1 text-ink-soft">{fmtEth(s.player.ethBalance)} ETH</p>}
              </div>
              {s.wallet.wrongChain && (
                <button type="button" className="btn btn-sm" onClick={() => store.switchNetwork().catch((e) => setErr(e.message))}>
                  Switch to {s.network === "local" ? "the local chain" : "Ink"}
                </button>
              )}
              <button type="button" className="btn btn-sm btn-ghost !justify-start" onClick={() => store.disconnect().then(() => setOpen(false))}>
                Disconnect
              </button>
            </div>
          )}
          {s.network === "local" && <LocalWalletTools />}
          {err && <p className="mt-2 text-sm text-persimmon">{err}</p>}
        </div>
      )}
    </div>
  );
}
