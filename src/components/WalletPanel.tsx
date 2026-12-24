"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ChainEngine } from "@/adapters/chain/engine";
import { shortAddress } from "@/domain/units";
import { env } from "@/lib/env";
import { CopyButton } from "./CopyButton";
import { useEdition } from "./EditionProvider";

/** Wallet tools for chain modes. Connecting never requests a signature, and nothing here asks for an approval. */
export function WalletPanel() {
  const { engine, snapshot, mode } = useEdition();
  const chain = engine as unknown as ChainEngine;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, bump] = useState(0);
  const w = snapshot.wallet;
  const dep = snapshot.deployment;

  // EIP-6963 wallets can announce late; re-list for a moment after opening.
  useEffect(() => {
    const t = setInterval(() => bump((n) => n + 1), 500);
    const stop = setTimeout(() => clearInterval(t), 3000);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, []);

  if (mode === "demo" || typeof chain.listConnectors !== "function") return null;
  if (!dep) return <p className="mt-4 rounded-xl bg-lilac p-3 text-sm">{snapshot.warning ?? "No deployment is available for this mode."}</p>;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet error");
    } finally {
      setBusy(false);
    }
  };

  const connectors = chain.listConnectors().filter((c) => c.id !== "injected" || chain.listConnectors().length === 1);
  const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);

  return (
    <div className="mt-4 border-t border-line pt-4" data-testid="wallet-panel">
      <p className="eyebrow">Wallet</p>
      {!w?.connected ? (
        <>
          <p className="mt-1 text-sm text-ink-soft">Connecting only shares your public address. It never asks for a signature or a token approval.</p>
          <div className="mt-3 grid gap-2">
            {connectors.map((c) => (
              <button key={c.uid} type="button" className="btn justify-start" disabled={busy} onClick={() => run(() => chain.connectWallet(c.uid))} data-testid={`connect-${c.id}`}>
                {c.icon && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.icon} alt="" width={20} height={20} className="rounded" />
                )}
                Connect {c.name === "Injected" ? "browser wallet" : c.name}
              </button>
            ))}
          </div>
          {connectors.every((c) => c.id === "injected") && (
            <p className="mt-3 rounded-xl bg-lilac p-3 text-sm" data-testid="no-wallet">
              No wallet extension was detected.{" "}
              {mobile ? (
                <>
                  Open this page inside your wallet app’s browser.{" "}
                  <a className="underline" href={`https://metamask.app.link/dapp/${typeof location !== "undefined" ? location.host + location.pathname : ""}`}>
                    Open in MetaMask
                  </a>
                </>
              ) : (
                env.hidePlayMoney ? "Install a browser wallet such as MetaMask, then reload this page." : "Install a browser wallet, or keep playing with play money, which needs none."
              )}
            </p>
          )}
        </>
      ) : (
        <div className="mt-2 text-sm">
          <p className="mono font-semibold" data-testid="wallet-address" title={w.address}>
            {shortAddress(w.address!)}
          </p>
          <p className="text-ink-soft">
            Draws used: {w.drawsUsed ?? 0} of {w.perWalletLimit ?? "?"} · wallet on chain {w.chainId}
          </p>
          {w.wrongChain && (
            <p className="mt-2 rounded-xl border-[1.5px] border-persimmon p-2" role="alert" data-testid="wrong-chain">
              Wrong network. This edition is on chain {w.expectedChainId}.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {w.wrongChain && (
              <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(() => chain.switchNetwork())} data-testid="switch-network">
                Switch network
              </button>
            )}
            <CopyButton value={w.address!} label="Copy address" />
            {dep.explorer && (
              <a className="btn btn-sm" href={`${dep.explorer}/address/${w.address}`} target="_blank" rel="noreferrer noopener">
                Open explorer
              </a>
            )}
            <a className="btn btn-sm" href="/activity">
              Claims
            </a>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(() => chain.disconnectWallet())} data-testid="disconnect">
              Disconnect
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-2 text-sm" role="alert" data-testid="wallet-error">
          {error}
        </p>
      )}
      <p className="mono mt-3 break-all text-xs text-ink-soft">
        Machine {dep.machine} · chain {dep.chainId}
      </p>
      {mode === "local" && <LocalWalletTools />}
    </div>
  );
}

function LocalWalletTools() {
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
