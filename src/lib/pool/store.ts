"use client";

import { useSyncExternalStore } from "react";
import { type Address, BaseError, ContractFunctionRevertedError, createPublicClient, decodeEventLog, type Hex, http, keccak256, type PublicClient, type TransactionReceipt, UserRejectedRequestError } from "viem";
import { type Config, createConfig } from "wagmi";
import { connect, disconnect, getAccount, getConnectors, getWalletClient, reconnect, switchChain, watchAccount } from "wagmi/actions";
import { injected } from "wagmi/connectors";
import { inkSpinPoolAbi } from "@/lib/chain/generated";
import { CHAINS, EXPLORERS, RPC_URLS } from "@/lib/chain/networks";
import { env } from "@/lib/env";
import { type PoolDeployment, poolDeploymentSchema, type PoolNetwork } from "./deployment";
import { type PlayerState, type PoolState, readPlayer, readPool, readRecent, type SpinView } from "./read";

export type WalletState = { address?: Address; chainId?: number; connected: boolean; wrongChain: boolean };

export type PoolSnapshot = {
  network: PoolNetwork;
  status: "loading" | "not-launched" | "ready" | "error";
  dep?: PoolDeployment;
  pool?: PoolState;
  player?: PlayerState;
  recent: SpinView[];
  wallet: WalletState;
  /** What the app is doing for the player right now, in words. */
  busy: string | null;
  /** Where the player's spin is, for the machine animation. */
  stage: "idle" | "checking" | "wallet" | "pending" | "revealing";
  /** The spin this page just made, until the player dismisses its reveal. */
  current: { id: number; count: number } | null;
  error: string | null;
  explorer?: string;
};

const REVERTS: Record<string, string> = {
  IsPaused: "Spins are paused right now. Nothing was charged.",
  NoTable: "The pool has no prizes published yet.",
  WrongVersion: "The prize table just changed. Check the new odds, then spin again.",
  WrongPayment: "The spin price changed. Refresh and try again.",
  InsufficientStock: "The pool is restocking: not enough prizes for that many spins right now. Try fewer spins.",
  AuthorizationExpired: "Your spin permission expired. Press Spin again.",
  NonceAlreadyUsed: "That spin permission was already used. Press Spin again.",
  InvalidSignature: "Your spin permission was not accepted. Press Spin again.",
  NoCommitmentsLeft: "The randomness service is topping up. Try again in a moment.",
  NothingToWithdraw: "There is nothing to withdraw.",
  NotRefundable: "This spin can't be refunded yet: its randomness window is still open.",
};

export function friendlyError(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You rejected the request in your wallet. Nothing was sent.";
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (rev instanceof ContractFunctionRevertedError && rev.data?.errorName) return REVERTS[rev.data.errorName] ?? `The pool refused this (${rev.data.errorName}). Nothing was charged.`;
    const t = e.shortMessage ?? e.message;
    if (/insufficient funds/i.test(t)) return "This wallet doesn't have enough ETH for the spin plus network gas.";
    if (/rejected|denied/i.test(t)) return "You rejected the request in your wallet. Nothing was sent.";
    if (/timed out|timeout/i.test(t)) return "The network is slow. Your transaction may still go through; check again in a moment.";
    return t;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

/** The spin id from the SpinRequested event in a spin's receipt. */
function spinIdFrom(rc: TransactionReceipt, pool: Address): number | null {
  for (const log of rc.logs) {
    if (log.address.toLowerCase() !== pool.toLowerCase()) continue;
    try {
      const ev = decodeEventLog({ abi: inkSpinPoolAbi, data: log.data, topics: log.topics });
      if (ev.eventName === "SpinRequested") return Number((ev.args as { spinId: bigint }).spinId);
    } catch {}
  }
  return null;
}

function networkOf(): PoolNetwork {
  return env.defaultMode === "local" && env.enableLocalChain ? "local" : "ink";
}

class PoolStore {
  private listeners = new Set<() => void>();
  private snap: PoolSnapshot = { network: networkOf(), status: "loading", recent: [], wallet: { connected: false, wrongChain: false }, busy: null, error: null, stage: "idle", current: null };
  private client: PublicClient | null = null;
  private config: Config | null = null;
  private started = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ticking: Promise<void> | null = null;
  private lastPoke = 0;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    if (!this.started) void this.start();
    return () => this.listeners.delete(l);
  };
  get = () => this.snap;

  private set(p: Partial<PoolSnapshot>) {
    this.snap = { ...this.snap, ...p };
    this.listeners.forEach((l) => l());
  }

  private async start() {
    this.started = true;
    const network = this.snap.network;
    try {
      const res = await fetch(`/api/pool/deployment?network=${network}`, { cache: "no-store" });
      const body = res.ok ? await res.json() : null;
      const dep = body && body.published !== false ? poolDeploymentSchema.parse(body) : null;
      const rpc = network === "local" ? (dep?.rpcUrl ?? env.localRpc ?? RPC_URLS.local[0]) : RPC_URLS.ink[0];
      this.client = createPublicClient({ chain: CHAINS[network], transport: http(rpc, { timeout: 10_000, retryCount: 1 }), pollingInterval: network === "local" ? 300 : 1500 });
      if (network === "local") {
        const { installLocalTestWallet } = await import("@/lib/chain/localWallet");
        installLocalTestWallet(rpc);
      }
      // The wallet works before a pool exists, so the operator console can deploy one.
      this.config = createConfig({ chains: [CHAINS[network]], connectors: [injected()], transports: { [CHAINS[network].id]: http(rpc) } as never, multiInjectedProviderDiscovery: true, ssr: false });
      watchAccount(this.config, { onChange: () => void this.refresh() });
      void reconnect(this.config).catch(() => {});
      this.set({ explorer: EXPLORERS[network] });
      if (!dep) {
        this.set({ status: "not-launched" });
        await this.refresh();
        return;
      }
      const [pc, rc] = await Promise.all([this.client.getCode({ address: dep.pool }), this.client.getCode({ address: dep.random })]);
      if (!pc || keccak256(pc) !== dep.codeHashes.pool || !rc || keccak256(rc) !== dep.codeHashes.random) {
        return this.set({ status: "error", error: network === "local" ? "The local pool doesn't match its record. Run “npm run chain:up” again, then reload." : "Unexpected contract code at the pool address. Refusing to use it." });
      }
      this.set({ dep });
      await this.refresh();
      this.loop();
    } catch (e) {
      this.set({ status: "error", error: friendlyError(e) });
    }
  }

  private loop() {
    const active = (this.snap.pool?.outstandingPulls ?? 0) > 0 || this.snap.stage === "revealing" || this.snap.player?.spins.some((s) => s.state === "revealing" || s.state === "settling");
    if (active) void this.poke();
    this.timer = setTimeout(() => void this.refresh().finally(() => this.loop()), active ? 2000 : 6000);
  }

  refresh(): Promise<void> {
    if (!this.ticking) this.ticking = this.tick().finally(() => (this.ticking = null));
    return this.ticking;
  }

  private async tick() {
    const dep = this.snap.dep;
    const client = this.client;
    if (!client || !this.config) return;
    if (!dep) {
      const acc = getAccount(this.config);
      const chainId = CHAINS[this.snap.network].id;
      this.set({ wallet: { address: acc.address, chainId: acc.chainId, connected: Boolean(acc.address), wrongChain: Boolean(acc.address) && acc.chainId !== chainId } });
      return;
    }
    try {
      const pool = await readPool(client, dep);
      const acc = getAccount(this.config);
      const wallet: WalletState = { address: acc.address, chainId: acc.chainId, connected: Boolean(acc.address), wrongChain: Boolean(acc.address) && acc.chainId !== dep.chainId };
      const [player, recent] = await Promise.all([acc.address ? readPlayer(client, dep, acc.address, pool.blockNumber) : Promise.resolve(undefined), readRecent(client, dep, pool.spinCount, pool.blockNumber, 8)]);
      this.set({ status: "ready", pool, player, recent, wallet, error: this.snap.busy ? this.snap.error : null });
    } catch (e) {
      this.set({ error: `Couldn't read the pool: ${friendlyError(e)}` });
    }
  }

  /** Ask the server to reveal and settle. Public, deterministic steps only. */
  async poke() {
    if (Date.now() - this.lastPoke < 1500) return;
    this.lastPoke = Date.now();
    try {
      const r = await fetch(`/api/pool/keeper?network=${this.snap.network}`, { method: "POST", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (j.state === "worked" || j.state === "partial") void this.refresh();
    } catch {}
  }

  /* wallet */
  connectors() {
    if (!this.config) return [];
    const all = getConnectors(this.config).map((c) => ({ uid: c.uid, name: c.name, icon: c.icon, id: c.id }));
    // The generic "Injected" entry is only useful when no wallet announced itself by name.
    const named = all.filter((c) => c.id !== "injected");
    const hasLegacy = typeof window !== "undefined" && Boolean((window as { ethereum?: unknown }).ethereum);
    return named.length > 0 || !hasLegacy ? named : all;
  }
  async connect(uid: string) {
    const c = getConnectors(this.config!).find((x) => x.uid === uid);
    if (!c) throw new Error("That wallet is no longer available.");
    try {
      await connect(this.config!, { connector: c });
    } catch (e) {
      throw new Error(friendlyError(e));
    }
    await this.refresh();
  }
  async disconnect() {
    await disconnect(this.config!).catch(() => {});
    await this.refresh();
  }
  async switchNetwork() {
    try {
      await switchChain(this.config!, { chainId: CHAINS[this.snap.network].id as never });
    } catch (e) {
      throw new Error(friendlyError(e));
    }
    await this.refresh();
  }

  private async write(functionName: "spin" | "withdrawRefund" | "refund", args: unknown[], value?: bigint) {
    const dep = this.snap.dep!;
    const acc = getAccount(this.config!);
    if (!acc.address) throw new Error("Connect a wallet first.");
    if (acc.chainId !== dep.chainId) throw new Error("Your wallet is on another network. Switch to Ink first.");
    const { request } = await this.client!.simulateContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: functionName as never, args: args as never, account: acc.address, value } as never);
    const wallet = await getWalletClient(this.config!);
    const hash: Hex = await wallet.writeContract(request as never);
    if (functionName === "spin") this.set({ stage: "pending", busy: "Spin sent. Waiting for Ink to include it…" });
    const rc = await this.client!.waitForTransactionReceipt({ hash, timeout: 120_000 });
    if (rc.status !== "success") throw new Error("The transaction reverted. Nothing was charged except network gas.");
    return rc;
  }

  async spin(count: 1 | 3 | 5) {
    const { dep, pool } = this.snap;
    if (!dep || !pool) return;
    const acc = getAccount(this.config!);
    this.set({ busy: "Checking you can spin…", error: null, stage: "checking", current: null });
    try {
      if (!acc.address) throw new Error("Connect a wallet first.");
      const cost = pool.price * BigInt(count);
      const bal = await this.client!.getBalance({ address: acc.address });
      if (bal < cost + 20_000_000_000_000n) throw new Error("This wallet doesn't have enough ETH for that many spins plus network gas.");
      const res = await fetch(`/api/pool/authorize?network=${this.snap.network}&player=${acc.address}`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.eligible) throw new Error(j.reason ?? "The spin service is unavailable. Nothing was charged.");
      this.set({ busy: "Confirm the spin in your wallet…", stage: "wallet" });
      const rc = await this.write("spin", [count, pool.version, BigInt(j.nonce), BigInt(j.expiry), j.signature], cost);
      const id = spinIdFrom(rc, dep.pool);
      this.set({ busy: "Spin accepted. Revealing your prizes…", stage: "revealing", current: id ? { id, count } : null });
      this.lastPoke = 0;
      await this.refresh();
      void this.poke();
    } catch (e) {
      this.set({ error: friendlyError(e), stage: "idle" });
    } finally {
      this.set({ busy: null });
    }
  }

  /** The machine has shown the result; back to idle. */
  dismissCurrent() {
    this.set({ current: null, stage: "idle" });
  }

  async refund(spinId: number) {
    this.set({ busy: "Refunding the spin…", error: null });
    try {
      await this.write("refund", [BigInt(spinId)]);
      await this.refresh();
    } catch (e) {
      this.set({ error: friendlyError(e) });
    } finally {
      this.set({ busy: null });
    }
  }

  async withdrawRefund() {
    this.set({ busy: "Confirm the withdrawal in your wallet…", error: null });
    try {
      await this.write("withdrawRefund", []);
      await this.refresh();
    } catch (e) {
      this.set({ error: friendlyError(e) });
    } finally {
      this.set({ busy: null });
    }
  }

  /** For the operator console: the same wallet and RPC the app uses. */
  operator() {
    if (!this.config || !this.client) throw new Error("The wallet isn't ready yet.");
    return { config: this.config, client: this.client, network: this.snap.network };
  }

  clearError() {
    this.set({ error: null });
  }
}

let store: PoolStore | null = null;
export function poolStore(): PoolStore {
  if (!store) store = new PoolStore();
  return store;
}

const SERVER: PoolSnapshot = { network: networkOf(), status: "loading", recent: [], wallet: { connected: false, wrongChain: false }, busy: null, error: null, stage: "idle", current: null };

export function usePool(): PoolSnapshot {
  const s = poolStore();
  return useSyncExternalStore(s.subscribe, s.get, () => SERVER);
}
