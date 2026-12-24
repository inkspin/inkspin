"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Address, type Hex, keccak256, type PublicClient, type TransactionReceipt } from "viem";
import { getWalletClient } from "wagmi/actions";
import type { ChainEngine } from "@/adapters/chain/engine";
import { formatUnitsExact, shortAddress } from "@/domain/units";
import type { Deployment } from "@/lib/chain/deployment";
import { inkSpinEntropyAbi, inkSpinMachineAbi, mockErc20Abi } from "@/lib/chain/generated";
import seedLedger from "../../deployments/ink.ledger.json";
import { useEdition } from "./EditionProvider";
import { WalletPanel } from "./WalletPanel";
import { TokenIcon } from "./TokenIcon";

/**
 * Launch console: everything the operator needs to take an edition live, signed in the
 * operator's own wallet. Claude-built tooling prepares, quotes and simulates; the wallet shows
 * every transaction and the operator decides. Nothing here holds or asks for a private key.
 */

const KYBER_ROUTER = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
const CAP_USD = 50;
const REVEALER_TOPUP = 300_000_000_000_000n; // 0.0003 ETH ≈ hundreds of reveals
const REVEALER_MIN = 150_000_000_000_000n;

interface ServerConfig {
  network: string;
  chainId: number;
  signer: Address | null;
  revealer: Address | null;
  revealerBalance: string | null;
  entropy: { head: Hex; length: number } | null;
  eligibility: { mode: "any" | "list"; countries: string[]; blocked?: string[]; description?: string };
  ethUsd: number | null;
}

interface Edition {
  machine: Address;
  provider: Address;
  deploymentBlock: string;
  pending: boolean;
}

interface LedgerEntry {
  tx: string;
  label: string;
  feeWei: string;
  valueWei: string;
}

interface Purchase {
  token: Address;
  amountIn: string;
  expectedOut: string;
  minOut: string;
  usdIn: number;
  usdOut: number;
  gas: number;
  via: string[];
  tx: { to: Address; data: Hex; value: string };
  quotedAt: number;
}
interface Simulation {
  ok: boolean;
  received: string;
  issues: string[];
  gasUsed: number;
}

interface Plan {
  slots: { token: Address; symbol: string; decimals: number; count: number; amountPerCapsule: string; usdPerCapsule: number }[];
  stockUsd: number;
  plannedAt: number;
}

interface SlotRow {
  token: Address;
  symbol: string;
  decimals: number;
  need: bigint;
  inMachine: bigint;
  inWallet: bigint;
}

const ledgerKey = (w: string) => `inkspin:ledger:${w.toLowerCase()}`;
const pendingKey = (chainId: number) => `inkspin:operator:edition:${chainId}`;
const eth = (wei: bigint | string, d = 6) => {
  const s = formatUnitsExact(typeof wei === "string" ? BigInt(wei) : wei, 18);
  const [w, f = ""] = s.split(".");
  return f ? `${w}.${f.slice(0, d)}` : w;
};

function Step({ n, title, status, children }: { n: number; title: string; status: "done" | "todo" | "blocked" | "info"; children: React.ReactNode }) {
  const chip = { done: ["Done", "bg-mint text-[#1A1033]"], todo: ["To do", "bg-card"], blocked: ["Waiting", "bg-lilac"], info: ["", ""] }[status];
  return (
    <section className="card p-4" data-testid={`launch-step-${n}`} data-status={status}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">
          <span className="mono mr-2 text-sm text-ink-soft">0{n}</span>
          {title}
        </h3>
        {chip[0] && <span className={`chip ${chip[1]}`}>{chip[0]}</span>}
      </div>
      <div className="mt-2 text-sm">{children}</div>
    </section>
  );
}

export function LaunchConsole() {
  const { engine, snapshot, mode } = useEdition();
  const chain = engine as unknown as ChainEngine;
  const dep: Deployment | null = typeof chain.getDeployment === "function" ? chain.getDeployment() : null;
  const pub: PublicClient | null = typeof chain.getClient === "function" ? chain.getClient() : null;
  const wallet = snapshot.wallet?.address ?? null;
  const onRightChain = Boolean(snapshot.wallet?.connected && !snapshot.wallet.wrongChain);

  const [cfg, setCfg] = useState<ServerConfig | null>(null);
  const [cfgError, setCfgError] = useState<string | null>(null);
  const [pending, setPending] = useState<Edition | null>(null);
  const [chainState, setChainState] = useState<{ state: number; signer: Address; provider: Address; commitment: Hex; revealed: bigint; consumer: Address; configurator: Address } | null>(null);
  const [rows, setRows] = useState<SlotRow[]>([]);
  const [walletEth, setWalletEth] = useState<bigint | null>(null);
  const [revealerEth, setRevealerEth] = useState<bigint | null>(null);
  const [local, setLocal] = useState<LedgerEntry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<Record<string, { purchase: Purchase; simulation: Simulation } | { error: string }>>({});
  const say = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} · ${m}`, ...l].slice(0, 30));

  const edition: Edition | null = pending ?? (dep ? { machine: dep.machine, provider: dep.provider, deploymentBlock: dep.deploymentBlock, pending: false } : null);
  // Refreshes can be triggered from long-running transaction flows started on an earlier render;
  // they must always read the edition being shown now, not the one captured back then.
  const editionRef = useRef<Edition | null>(edition);
  useEffect(() => {
    editionRef.current = edition;
  });

  /* ── load ───────────────────────────────────────────── */
  useEffect(() => {
    fetch(`/api/operator/config?network=${mode}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? setCfg(await r.json()) : setCfgError(`Server check unavailable (${r.status}).`)))
      .catch(() => setCfgError("Server check unavailable."));
  }, [mode, log.length]);

  useEffect(() => {
    if (!dep) return;
    try {
      const p = JSON.parse(localStorage.getItem(pendingKey(dep.chainId)) ?? "null");
      if (p?.machine) setPending({ ...p, pending: true });
    } catch {}
  }, [dep]);

  useEffect(() => {
    if (!wallet) return;
    try {
      setLocal(JSON.parse(localStorage.getItem(ledgerKey(wallet)) ?? "[]"));
    } catch {}
  }, [wallet, log.length]);

  const reload = useCallback(async () => {
    const edition = editionRef.current;
    if (!pub || !edition || !dep) return;
    const M = { address: edition.machine, abi: inkSpinMachineAbi } as const;
    const E = { address: edition.provider, abi: inkSpinEntropyAbi } as const;
    try {
      const [state, signer, provider, slots, configurator] = await Promise.all([
        pub.readContract({ ...M, functionName: "state" }),
        pub.readContract({ ...M, functionName: "eligibilitySigner" }),
        pub.readContract({ ...M, functionName: "provider" }),
        pub.readContract({ ...M, functionName: "getSlots" }),
        pub.readContract({ ...M, functionName: "configurator" }),
      ]);
      const [commitment, revealed, consumer] = await Promise.all([
        pub.readContract({ ...E, functionName: "commitment" }),
        pub.readContract({ ...E, functionName: "revealedCount" }),
        pub.readContract({ ...E, functionName: "consumer" }),
      ]);
      setChainState({ state, signer, provider, commitment, revealed: BigInt(revealed), consumer, configurator });
      const next = await Promise.all(
        slots.map(async (s) => {
          const meta = dep.tokens.find((t) => t.address.toLowerCase() === s.token.toLowerCase());
          const [inMachine, inWallet] = await Promise.all([
            pub.readContract({ address: s.token, abi: mockErc20Abi, functionName: "balanceOf", args: [edition.machine] }),
            wallet ? pub.readContract({ address: s.token, abi: mockErc20Abi, functionName: "balanceOf", args: [wallet] }) : Promise.resolve(0n),
          ]);
          return { token: s.token, symbol: meta?.symbol ?? shortAddress(s.token), decimals: meta?.decimals ?? 18, need: BigInt(s.initialCount) * s.amountPerCapsule, inMachine, inWallet } as SlotRow;
        }),
      );
      setRows(next);
      if (wallet) setWalletEth(await pub.getBalance({ address: wallet }));
      if (cfg?.revealer) setRevealerEth(await pub.getBalance({ address: cfg.revealer }));
    } catch (e) {
      say(`Could not read the edition: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    }
  }, [pub, dep, wallet, cfg?.revealer]);

  const reloadRef = useRef(reload);
  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  useEffect(() => {
    void reload();
  }, [reload, edition?.machine, edition?.provider]);

  /* ── budget ─────────────────────────────────────────── */
  const spentWei = useMemo(() => {
    const all = [...(seedLedger.entries as LedgerEntry[]), ...local.filter((e) => !(seedLedger.entries as LedgerEntry[]).some((s) => s.tx === e.tx))];
    return all.reduce((a, e) => a + BigInt(e.feeWei) + BigInt(e.valueWei), 0n);
  }, [local]);
  const usd = (wei: bigint) => (cfg?.ethUsd ? (Number(wei) / 1e18) * cfg.ethUsd : null);
  const spentUsd = usd(spentWei);
  const fits = (extraWei: bigint) => {
    const u = usd(spentWei + extraWei);
    return u === null || u <= CAP_USD;
  };

  /* ── transactions ───────────────────────────────────── */
  async function send(label: string, fn: (w: Awaited<ReturnType<typeof getWalletClient>>) => Promise<Hex>, valueWei = 0n): Promise<TransactionReceipt | null> {
    if (!pub || !wallet) return null;
    const config = chain.getConfig();
    if (!config) return null;
    setBusy(label);
    say(`${label}: check the request in your wallet.`);
    try {
      if ((await pub.getChainId()) !== cfg?.chainId) throw new Error("The RPC is on the wrong network.");
      const w = await getWalletClient(config);
      const hash = await fn(w);
      say(`${label}: sent ${hash.slice(0, 10)}…, waiting for confirmation.`);
      const rc = await pub.waitForTransactionReceipt({ hash, timeout: 120_000 });
      const fee = rc.gasUsed * rc.effectiveGasPrice + ((rc as unknown as { l1Fee?: bigint }).l1Fee ?? 0n);
      const entry: LedgerEntry = { tx: hash, label, feeWei: fee.toString(), valueWei: valueWei.toString() };
      const next = [...local, entry];
      localStorage.setItem(ledgerKey(wallet), JSON.stringify(next));
      setLocal(next);
      if (rc.status !== "success") throw new Error("The transaction reverted on chain.");
      say(`${label}: confirmed in block ${rc.blockNumber}.`);
      return rc;
    } catch (e) {
      const msg = e instanceof Error ? (e.message.includes("rejected") || e.message.includes("denied") ? "You rejected it in your wallet. Nothing was sent." : e.message.split("\n")[0]) : String(e);
      say(`${label}: ${msg}`);
      return null;
    } finally {
      setBusy(null);
      void reloadRef.current();
    }
  }

  async function priceEdition() {
    setPlanError(null);
    setBusy("Pricing prizes");
    try {
      if (cfg?.network === "local" && dep) {
        setPlan({ slots: dep.tokens.map((t) => ({ token: t.address, symbol: t.symbol, decimals: t.decimals, count: t.initialCount, amountPerCapsule: t.amountPerCapsule, usdPerCapsule: 0 })), stockUsd: 0, plannedAt: Date.now() });
        return;
      }
      const r = await fetch("/api/operator/plan?usd=4", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Pricing failed.");
      setPlan(j);
    } catch (e) {
      setPlanError(e instanceof Error ? e.message : "Pricing failed.");
    } finally {
      setBusy(null);
    }
  }

  async function deployEdition() {
    if (!dep || !cfg?.signer || !cfg.entropy || !wallet || !pub) return;
    if (!plan || Date.now() - plan.plannedAt > 5 * 60_000) return say("Price the prizes first (prices older than five minutes are refreshed).");
    if (cfg.ethUsd && !fits(BigInt(Math.round((plan.stockUsd / cfg.ethUsd) * 1e18)) + 600_000_000_000_000n)) return say(`Stocking this edition would take total spending past the $${CAP_USD} cap.`);
    const g = await import("@/lib/chain/generated");
    const est = 300_000_000_000_000n; // generous gas allowance for budgeting (~$0.45)
    if (!fits(est)) return say(`Deploying would exceed the $${CAP_USD} cap.`);
    const rcE = await send("Deploy randomness contract", (w) => w.deployContract({ abi: g.inkSpinEntropyAbi, bytecode: g.inkSpinEntropyBytecode as Hex, args: [cfg.entropy!.head, BigInt(cfg.entropy!.length), 0n, wallet], account: wallet, chain: w.chain }));
    if (!rcE?.contractAddress) return;
    const provider = rcE.contractAddress;
    const now = BigInt(Math.floor(Date.now() / 1000));
    const machineCfg = {
      editionId: `0x${(3).toString(16).padStart(64, "0")}` as Hex,
      provider,
      eligibilitySigner: cfg.signer,
      perWalletLimit: dep.perWalletLimit,
      closesAt: now + 21n * 86400n,
      requestTimeout: BigInt(dep.requestTimeout),
      configurator: wallet,
      pauser: wallet,
      treasurer: wallet,
      entryToken: dep.entry.token,
      entryPrice: BigInt(dep.entry.price),
    };
    const slots = plan.slots.map((t) => ({ token: t.token, amountPerCapsule: BigInt(t.amountPerCapsule), initialCount: t.count }));
    const rcM = await send("Deploy machine", (w) => w.deployContract({ abi: g.inkSpinMachineAbi, bytecode: g.inkSpinMachineBytecode as Hex, args: [machineCfg, slots], account: wallet, chain: w.chain }));
    if (!rcM?.contractAddress) return;
    const machine = rcM.contractAddress;
    const p: Edition = { machine, provider, deploymentBlock: rcE.blockNumber.toString(), pending: true };
    localStorage.setItem(pendingKey(dep.chainId), JSON.stringify(p));
    editionRef.current = p;
    setPending(p);
    await send("Link randomness to the machine", (w) => w.writeContract({ address: provider, abi: g.inkSpinEntropyAbi, functionName: "bindConsumer", args: [machine], account: wallet, chain: w.chain }));
  }

  async function downloadRecord() {
    if (!pub || !edition || !dep) return;
    const [mCode, pCode, configHash, closesAt, perWalletLimit, requestTimeout, onchainSlots] = await Promise.all([
      pub.getCode({ address: edition.machine }),
      pub.getCode({ address: edition.provider }),
      pub.readContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "configHash" }),
      pub.readContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "closesAt" }),
      pub.readContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "perWalletLimit" }),
      pub.readContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "requestTimeout" }),
      pub.readContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "getSlots" }),
    ]);
    const record = {
      ...dep,
      machine: edition.machine,
      provider: edition.provider,
      eligibilitySigner: chainState?.signer ?? dep.eligibilitySigner,
      deploymentBlock: edition.deploymentBlock,
      bytecodeHashes: { machine: keccak256(mCode!), provider: keccak256(pCode!) },
      editionId: `0x${(3).toString(16).padStart(64, "0")}`,
      campaignId: "first-press-starter-003-ink",
      configHash,
      closesAt: Number(closesAt),
      perWalletLimit: Number(perWalletLimit),
      requestTimeout: Number(requestTimeout),
      tokens: onchainSlots.map((s) => {
        const meta = dep.tokens.find((t) => t.address.toLowerCase() === s.token.toLowerCase())!;
        return { ...meta, amountPerCapsule: s.amountPerCapsule.toString(), initialCount: s.initialCount };
      }),
      createdAt: new Date().toISOString(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2) + "\n"], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${dep.network}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function quote(r: SlotRow) {
    if (!wallet) return;
    const short = r.need - r.inMachine - r.inWallet;
    if (short <= 0n) return;
    setBusy(`Quote ${r.symbol}`);
    try {
      const res = await fetch("/api/operator/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: r.token, wallet, target: short.toString() }) });
      const j = await res.json();
      setQuotes((q) => ({ ...q, [r.token]: res.ok ? j : { error: j.error ?? "Quote failed." } }));
    } catch {
      setQuotes((q) => ({ ...q, [r.token]: { error: "Quote service unreachable." } }));
    } finally {
      setBusy(null);
    }
  }

  async function buy(r: SlotRow) {
    const q = quotes[r.token];
    if (!q || "error" in q || !wallet) return;
    const { purchase, simulation } = q;
    if (!simulation.ok) return say(`${r.symbol}: simulation did not pass. Not sending.`);
    if (Date.now() - purchase.quotedAt > 60_000) return say(`${r.symbol}: the quote is over a minute old. Get a fresh quote.`);
    if (purchase.tx.to.toLowerCase() !== KYBER_ROUTER.toLowerCase() || purchase.tx.value !== purchase.amountIn || purchase.token.toLowerCase() !== r.token.toLowerCase()) return say(`${r.symbol}: the quote does not match what was requested. Not sending.`);
    const value = BigInt(purchase.tx.value);
    const gasAllowance = 20_000_000_000_000n;
    if (walletEth !== null && walletEth < value + gasAllowance) return say(`${r.symbol}: your wallet needs about ${eth(value + gasAllowance)} ETH for this; it holds ${eth(walletEth)}.`);
    if (!fits(value + gasAllowance)) return say(`${r.symbol}: buying would take total spending past the $${CAP_USD} cap.`);
    // Multi-pool routes need more gas than wallets estimate; only gas used is charged.
    const gas = BigInt(Math.min(Math.ceil(Math.max(purchase.gas || 0, simulation.gasUsed || 0, 300_000) * 1.4), 4_000_000));
    const rc = await send(`Buy ${r.symbol}`, (w) => w.sendTransaction({ to: purchase.tx.to, data: purchase.tx.data, value, gas, account: wallet, chain: w.chain }), value);
    if (rc) setQuotes((x) => ({ ...x, [r.token]: undefined as never }));
  }

  async function mintTest(r: SlotRow) {
    if (!wallet) return;
    const short = r.need - r.inMachine - r.inWallet;
    await send(`Mint test ${r.symbol}`, (w) => w.writeContract({ address: r.token, abi: mockErc20Abi, functionName: "mint", args: [wallet, short], account: wallet, chain: w.chain }));
  }

  async function fund(r: SlotRow) {
    if (!edition || !wallet || !pub) return;
    const amt = r.need - r.inMachine;
    if (amt <= 0n) return;
    if (r.inWallet < amt) return say(`${r.symbol}: your wallet holds ${formatUnitsExact(r.inWallet, r.decimals)}, the machine needs ${formatUnitsExact(amt, r.decimals)} more.`);
    const allowance = await pub.readContract({ address: r.token, abi: mockErc20Abi, functionName: "allowance", args: [wallet, edition.machine] });
    if (allowance < amt) {
      const ok = await send(`Approve exactly ${formatUnitsExact(amt, r.decimals)} ${r.symbol} for the machine`, (w) => w.writeContract({ address: r.token, abi: mockErc20Abi, functionName: "approve", args: [edition.machine, amt], account: wallet, chain: w.chain }));
      if (!ok) return;
    }
    await send(`Fund ${r.symbol}`, (w) => w.writeContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "fund", args: [r.token, amt], account: wallet, chain: w.chain }));
  }

  async function topUpRevealer() {
    if (!cfg?.revealer || !wallet) return;
    if (!fits(REVEALER_TOPUP)) return say(`Topping up would exceed the $${CAP_USD} cap.`);
    await send("Send gas money to the site's revealer", (w) => w.sendTransaction({ to: cfg.revealer!, value: REVEALER_TOPUP, account: wallet, chain: w.chain }), REVEALER_TOPUP);
  }

  async function openEdition() {
    if (!edition || !wallet) return;
    await send("Open the edition", (w) => w.writeContract({ address: edition.machine, abi: inkSpinMachineAbi, functionName: "open", account: wallet, chain: w.chain }));
  }

  /* ── derived checks ─────────────────────────────────── */
  if (mode === "demo" || !dep) {
    return null;
  }
  const signerOk = Boolean(chainState && cfg?.signer && chainState.signer.toLowerCase() === cfg.signer.toLowerCase());
  const entropyOk = Boolean(chainState && cfg?.entropy && chainState.revealed === 0n && chainState.commitment.toLowerCase() === cfg.entropy.head.toLowerCase());
  const linkedOk = Boolean(chainState && edition && chainState.consumer.toLowerCase() === edition.machine.toLowerCase());
  const editionOk = signerOk && entropyOk && linkedOk;
  const procured = rows.length > 0 && rows.every((r) => r.inMachine + r.inWallet >= r.need);
  const funded = rows.length > 0 && rows.every((r) => r.inMachine >= r.need);
  const revealerOk = revealerEth !== null && revealerEth >= REVEALER_MIN;
  const eligibilityOk = Boolean(cfg && (cfg.network === "local" || cfg.eligibility.countries.length > 0));
  const isOpen = chainState?.state === 1;
  const isOperator = Boolean(wallet && chainState && chainState.configurator.toLowerCase() === wallet.toLowerCase());
  const can = Boolean(onRightChain && !busy);
  const isLocal = cfg?.network === "local";

  return (
    <section className="mb-10" aria-labelledby="launch" data-testid="launch-console">
      <h2 id="launch" className="text-2xl font-bold">
        Launch console
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-ink-soft">
        Every step is a transaction you sign in your own wallet. This page prepares, quotes and simulates each one first and names the contract it goes to. It never holds or asks for your private key.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Step n={1} title="Connect your operator wallet" status={onRightChain ? "done" : "todo"}>
          <WalletPanel />
          {wallet && chainState && !isOperator && edition && !edition.pending && !editionOk && <p className="mt-2 text-ink-soft">This wallet will be the new edition’s operator.</p>}
        </Step>

        <Step n={2} title={`Budget: $${CAP_USD} cap`} status="info">
          <dl className="grid grid-cols-2 gap-2" data-testid="launch-budget">
            <div>
              <dt className="eyebrow">Spent so far</dt>
              <dd className="mono font-semibold">{spentUsd === null ? `${eth(spentWei)} ETH` : `$${spentUsd.toFixed(2)}`}</dd>
            </div>
            <div>
              <dt className="eyebrow">Left under the cap</dt>
              <dd className="mono font-semibold">{spentUsd === null ? "—" : `$${(CAP_USD - spentUsd).toFixed(2)}`}</dd>
            </div>
            <div>
              <dt className="eyebrow">Wallet ETH</dt>
              <dd className="mono">{walletEth === null ? "—" : `${eth(walletEth)}${usd(walletEth) !== null ? ` ($${usd(walletEth)!.toFixed(2)})` : ""}`}</dd>
            </div>
            <div>
              <dt className="eyebrow">ETH price</dt>
              <dd className="mono">{cfg?.ethUsd ? `$${cfg.ethUsd.toFixed(0)}` : "—"}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-ink-soft">Counts every fee and every ETH amount sent from this wallet by the deployments and this console. Spending that would pass the cap is refused here.</p>
        </Step>

        <Step n={3} title="Edition the site can run" status={editionOk ? "done" : cfg?.signer && cfg.entropy ? "todo" : "blocked"}>
          {cfgError && <p role="alert">{cfgError}</p>}
          {edition && (
            <p className="mono break-all text-xs">
              {edition.pending ? "New edition (not yet published on the site)" : "Published edition"}: machine {edition.machine}
            </p>
          )}
          <ul className="mt-2 space-y-1">
            <li>{signerOk ? "✓" : "✗"} Player permissions are signed by the site’s server key{cfg?.signer ? ` (${shortAddress(cfg.signer)})` : " (not configured)"}</li>
            <li>{entropyOk ? "✓" : "✗"} Randomness commitment matches the site’s secret{cfg?.entropy ? "" : " (secret not configured)"}</li>
            <li>{linkedOk ? "✓" : "✗"} Randomness contract is linked to this machine</li>
          </ul>
          {!editionOk && cfg?.signer && cfg.entropy && (
            <>
              <p className="mt-2">
                {signerOk ? "" : "This machine’s player permissions can only be signed by your own wallet key, which the site must never hold. "}
                Deploy a fresh edition with the same five prizes, each capsule sized to about $4 at current prices. Three wallet signatures: the randomness contract, the machine, then linking them. About $0.30 in gas.
              </p>
              {plan ? (
                <table className="tbl mt-3" data-testid="launch-plan">
                  <thead>
                    <tr>
                      <th scope="col">Prize</th>
                      <th scope="col" className="!text-right">
                        Capsules
                      </th>
                      <th scope="col" className="!text-right">
                        Inside each
                      </th>
                      <th scope="col" className="!text-right">
                        Cost each
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.slots.map((p) => (
                      <tr key={p.token}>
                        <th scope="row" className="pl-2 text-left font-semibold">
                          <span className="inline-flex items-center gap-2">
                            <TokenIcon slug={`${p.symbol.toLowerCase()}-${p.token.slice(-4).toLowerCase()}`} symbol={p.symbol} size={20} />
                            {p.symbol}
                          </span>
                        </th>
                        <td className="num">{p.count}</td>
                        <td className="num">{formatUnitsExact(BigInt(p.amountPerCapsule), p.decimals)}</td>
                        <td className="num">{p.usdPerCapsule ? `$${p.usdPerCapsule.toFixed(2)}` : "test"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              {plan && plan.stockUsd > 0 && <p className="mt-1 text-xs text-ink-soft">Prize stock ≈ ${plan.stockUsd.toFixed(2)} at prices you can trade at now. Every capsule stays under the $5 a player pays.</p>}
              {planError && <p role="alert">{planError}</p>}
              <button type="button" className="btn mt-3" disabled={!can} onClick={priceEdition} data-testid="launch-price">
                {busy === "Pricing prizes" ? "Pricing…" : plan ? "Re-price" : "Price the prizes now"}
              </button>{" "}
              <button type="button" className="btn btn-primary mt-3 !min-h-11 !text-base" disabled={!can || !plan} onClick={deployEdition} data-testid="launch-deploy">
                {busy?.startsWith("Deploy") || busy?.startsWith("Link") ? busy : "Deploy new edition"}
              </button>
            </>
          )}
          {edition?.pending && editionOk && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm" onClick={downloadRecord} data-testid="launch-record">
                Download deployment record
              </button>
              <span className="text-xs text-ink-soft">The public site switches to this edition when the record is published in the repository.</span>
            </div>
          )}
        </Step>

        <Step n={4} title="Server ready to run spins" status={revealerOk && eligibilityOk ? "done" : "todo"}>
          <ul className="space-y-1">
            <li>
              {revealerOk ? "✓" : "✗"} Revealer gas: {revealerEth === null ? "—" : `${eth(revealerEth)} ETH`} at {cfg?.revealer ? shortAddress(cfg.revealer) : "—"}
            </li>
            <li>
              {eligibilityOk ? "✓" : "✗"} Who can play: {cfg ? (cfg.eligibility.mode === "any" ? "any wallet" : "listed wallets") : "—"}, in {cfg?.eligibility.description ?? (cfg?.eligibility.countries.length ? cfg.eligibility.countries.join(", ") : "no countries set")}
            </li>
          </ul>
          {!revealerOk && cfg?.revealer && (
            <button type="button" className="btn btn-sm mt-3" disabled={!can} onClick={topUpRevealer} data-testid="launch-topup">
              Send 0.0003 ETH for reveal gas
            </button>
          )}
        </Step>
      </div>

      <div className="mt-4">
        <Step n={5} title={isLocal ? "Get the prize tokens (test tokens)" : "Buy the prize tokens"} status={procured ? "done" : editionOk ? "todo" : "blocked"}>
          <div className="overflow-x-auto">
            <table className="tbl" data-testid="launch-procure">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col" className="!text-right">
                    Machine needs
                  </th>
                  <th scope="col" className="!text-right">
                    In machine
                  </th>
                  <th scope="col" className="!text-right">
                    In wallet
                  </th>
                  <th scope="col">Quote</th>
                  <th scope="col"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const short = r.need - r.inMachine - r.inWallet;
                  const q = quotes[r.token];
                  return (
                    <tr key={r.token} data-symbol={r.symbol}>
                      <th scope="row" className="pl-2 text-left font-semibold">
                        <span className="inline-flex items-center gap-2">
                          <TokenIcon slug={`${r.symbol.toLowerCase()}-${r.token.slice(-4).toLowerCase()}`} symbol={r.symbol} size={20} />
                          {r.symbol}
                        </span>
                      </th>
                      <td className="num">{formatUnitsExact(r.need, r.decimals)}</td>
                      <td className="num">{formatUnitsExact(r.inMachine, r.decimals)}</td>
                      <td className="num">{formatUnitsExact(r.inWallet, r.decimals)}</td>
                      <td className="text-xs">
                        {short <= 0n ? (
                          "Covered"
                        ) : !q ? (
                          "—"
                        ) : "error" in q ? (
                          <span role="alert">{q.error}</span>
                        ) : (
                          <span>
                            Pay {eth(q.purchase.amountIn)} ETH (${q.purchase.usdIn.toFixed(2)}) · get at least {formatUnitsExact(BigInt(q.purchase.minOut), r.decimals)} · via {q.purchase.via.join(", ")} · simulation {q.simulation.ok ? "passed" : `failed: ${q.simulation.issues.join(" ")}`}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {short > 0n &&
                          (isLocal ? (
                            <button type="button" className="btn btn-sm" disabled={!can || !editionOk} onClick={() => mintTest(r)}>
                              Mint test tokens
                            </button>
                          ) : (
                            <>
                              <button type="button" className="btn btn-sm" disabled={!can || !editionOk} onClick={() => quote(r)} data-testid={`quote-${r.symbol}`}>
                                {busy === `Quote ${r.symbol}` ? "Quoting…" : "Quote"}
                              </button>{" "}
                              <button type="button" className="btn btn-sm" disabled={!can || !q || "error" in q || !q.simulation.ok} onClick={() => buy(r)} data-testid={`buy-${r.symbol}`}>
                                Buy
                              </button>
                            </>
                          ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!isLocal && (
            <p className="mt-2 text-xs text-ink-soft">
              Quotes come from KyberSwap’s aggregator and go through its router {shortAddress(KYBER_ROUTER)}. Each is simulated against live Ink state first: only the quoted ETH may leave your wallet, and at least the machine’s amount must arrive. Prices are limited to 3% slippage, and a quote expires after a minute.
            </p>
          )}
        </Step>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Step n={6} title="Fund the machine" status={funded ? "done" : procured && editionOk ? "todo" : "blocked"}>
          <p>Moves exactly the needed amount of each token from your wallet into the machine: an exact approval, then the funding call.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {rows
              .filter((r) => r.inMachine < r.need)
              .map((r) => (
                <button key={r.token} type="button" className="btn btn-sm" disabled={!can || !editionOk || r.inWallet < r.need - r.inMachine} onClick={() => fund(r)} data-testid={`fund-${r.symbol}`}>
                  Fund {r.symbol}
                </button>
              ))}
          </div>
        </Step>

        <Step n={7} title="Open the edition" status={isOpen ? "done" : funded && editionOk && revealerOk && eligibilityOk ? "todo" : "blocked"}>
          {isOpen ? (
            <p data-testid="launch-open-done">Open on chain. Spins are live once the site serves this edition.</p>
          ) : (
            <>
              <p>Starts the edition: players can spin from here. Every prize must already be in the machine.</p>
              <button type="button" className="btn btn-primary mt-3 !min-h-11 !text-base" disabled={!can || !(funded && editionOk && revealerOk && eligibilityOk)} onClick={openEdition} data-testid="launch-open">
                Open the edition
              </button>
            </>
          )}
        </Step>
      </div>

      {log.length > 0 && (
        <ol className="card mono mt-4 max-h-56 space-y-1 overflow-y-auto p-3 text-xs" aria-label="Activity" data-testid="launch-log">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
