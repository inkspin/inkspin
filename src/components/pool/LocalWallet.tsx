"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Tools for the built-in local test wallet (chain 31337 only): pick an account, fake a wrong network. */
export function LocalWalletTools() {
  const [wallet, setWallet] = useState<import("@/lib/chain/localWallet").LocalTestWallet | null>(null);
  const [, bump] = useState(0);
  useEffect(() => {
    void import("@/lib/chain/localWallet").then((m) => setWallet(m.getLocalTestWallet()));
  }, []);
  if (!wallet) return null;
  return (
    <div className="mt-3 rounded-xl border-[1.5px] border-dashed border-ink p-3 text-sm" data-testid="local-wallet-tools">
      <p className="font-semibold">Local test wallet (chain 31337 only)</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          Account
          <select
            className="btn btn-sm"
            value={wallet.index}
            onChange={(e) => {
              wallet.selectAccount(Number(e.target.value));
              bump((n) => n + 1);
            }}
            data-testid="local-account"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <option key={i} value={i}>
                #{i}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            wallet.setWalletChain(wallet.chainId === 31337 ? 1 : 31337);
            bump((n) => n + 1);
          }}
          data-testid="local-wrong-chain"
        >
          {wallet.chainId === 31337 ? "Simulate wrong network" : "Back to chain 31337"}
        </button>
      </div>
    </div>
  );
}

/** Approval prompt for the local test wallet. Mounted only in local chain mode. */
export function LocalWalletPrompt() {
  const [wallet, setWallet] = useState<import("@/lib/chain/localWallet").LocalTestWallet | null>(null);
  useEffect(() => {
    let alive = true;
    const find = () =>
      import("@/lib/chain/localWallet").then((m) => {
        const w = m.getLocalTestWallet();
        if (!alive) return;
        if (w) setWallet(w);
        else setTimeout(find, 400);
      });
    void find();
    return () => {
      alive = false;
    };
  }, []);
  const pending = useSyncExternalStore(
    wallet ? wallet.subscribePrompt : () => () => {},
    () => wallet?.getPending() ?? null,
    () => null,
  );
  if (!pending) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-[80] p-3 sm:inset-x-auto sm:bottom-4 sm:right-4" style={{ pointerEvents: "auto" }} data-keep-dialog role="alertdialog" aria-label="Local test wallet request" data-testid="local-wallet-prompt" data-request={pending.id}>
      <div className="mx-auto max-w-sm rounded-2xl border-2 border-ink bg-mint p-4 text-[#1A1033] shadow-[0_6px_0_#1A1033]">
        <p className="eyebrow !text-[#1A1033]">Local test wallet · chain 31337</p>
        <p className="mt-1 font-semibold">{pending.summary}</p>
        {pending.to && <p className="mono mt-1 break-all text-xs">to {pending.to}</p>}
        <p className="mt-1 text-xs">Test ETH only. No token approval is requested.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn btn-sm !bg-[#1A1033] !text-white" onClick={() => pending.resolve(true)} data-testid="local-approve">
            Approve
          </button>
          <button type="button" className="btn btn-sm" onClick={() => pending.resolve(false)} data-testid="local-reject">
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}
