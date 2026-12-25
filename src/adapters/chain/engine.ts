import { type Address, BaseError, ContractFunctionRevertedError, createPublicClient, type Hex, http, keccak256, type PublicClient, UserRejectedRequestError } from "viem";
import { type Config, createConfig } from "wagmi";
import { connect, disconnect, getAccount, getConnectors, getWalletClient, reconnect, switchChain, watchAccount } from "wagmi/actions";
import { injected } from "wagmi/connectors";
import { FIRST_PRESS } from "@/domain/manifest";
import type { DrawReceipt, DrawStatus, EditionStatus, EditionView, Mode } from "@/domain/types";
import { type Deployment, fetchDeployment } from "@/lib/chain/deployment";
import { inkSpinEntropyAbi, inkSpinMachineAbi, mockErc20Abi } from "@/lib/chain/generated";
import { formatUnitsExact } from "@/domain/units";
import { CHAIN_IDS, CHAINS, EXPLORERS, RPC_URLS } from "@/lib/chain/networks";
import { env } from "@/lib/env";
import { type Engine, type EngineSnapshot, initialView } from "../types";
import { EVENTS, readLogs } from "./replayChain";

type ChainMode = Exclude<Mode, "demo">;
const KYBER_ROUTER = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
/** A single spin's ETH swap may never exceed this (≈ 3× the entry price at current ETH prices). */
const MAX_SPIN_ETH = 10_000_000_000_000_000n;

const REVERT_COPY: Record<string, string> = {
  StaleRevision: "The inventory changed just before your request, so the odds you saw were out of date. They have been refreshed. Nothing was used; try again.",
  DrawInProgress: "Another draw is in progress. The machine handles one request at a time so every player gets exactly the odds shown.",
  WalletLimitReached: "This wallet has used all of its draws for this edition.",
  AuthorizationExpired: "Your eligibility authorization expired before the request landed. Nothing was used; try again for a fresh one.",
  NonceAlreadyUsed: "This authorization was already used. Try again for a fresh one.",
  InvalidSignature: "The eligibility authorization was not accepted for this wallet.",
  MachinePaused: "New draws are paused by the operator. Existing rewards can still be claimed.",
  MachineHalted: "New draws are halted while a stalled randomness request is resolved.",
  SoldOut: "Edition complete. Every capsule has been drawn.",
  EditionEnded: "This edition has ended.",
  InsufficientFeeBudget: "The machine's randomness budget is empty. The operator needs to top it up.",
  TokenDeficient: "A reward token balance is short, so new draws are refused until the operator fixes it.",
  WrongState: "The edition is not open.",
  SafeERC20FailedOperation: "The token transfer failed. The claim was not consumed and can be retried.",
  InvalidDrawStatus: "This draw is not in the right state for that action.",
  ERC20InsufficientAllowance: "The machine is not approved to take the entry price. Approve exactly the entry price and try again.",
  ERC20InsufficientBalance: "This wallet does not hold enough of the entry token.",
  EntryDeltaMismatch: "The entry token did not transfer the exact price. Nothing was used.",
  DeadlineNotReached: "The provider's deadline has not passed yet.",
};

export function friendlyError(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You rejected the request in your wallet. Nothing was sent and nothing was used.";
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (rev instanceof ContractFunctionRevertedError) {
      const name = rev.data?.errorName;
      if (name && REVERT_COPY[name]) return REVERT_COPY[name];
      if (name) return `The contract refused this action (${name}).`;
    }
    const text = e.shortMessage ?? e.message;
    if (/insufficient funds/i.test(text)) return "This wallet does not have enough ETH to pay the network fee.";
    if (/rejected/i.test(text)) return "You rejected the request in your wallet. Nothing was sent and nothing was used.";
    if (/timed out|timeout|took too long/i.test(text)) return "The network is slow. The transaction may still be included. Use Refresh to check before trying again.";
    if (/replaced|cancel/i.test(text)) return "The transaction was replaced or cancelled in your wallet.";
    if (/fetch|network|HTTP request failed/i.test(text)) return "The RPC endpoint could not be reached. Check your connection and try again.";
    return text;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

/** True when a simulation failed on the entry token (allowance/balance), which a lagging RPC node can cause. */
export function staleTokenRead(e: unknown): boolean {
  if (!(e instanceof BaseError)) return false;
  const rev = e.walk((x) => x instanceof ContractFunctionRevertedError);
  if (rev instanceof ContractFunctionRevertedError) {
    const name = rev.data?.errorName;
    if (name) return /^(ERC20|SafeERC20)/.test(name);
    // Undecoded token errors: ERC20InsufficientAllowance, ERC20InsufficientBalance.
    if (rev.signature && ["0xfb8f41b2", "0xe450d38c"].includes(rev.signature.toLowerCase())) return true;
  }
  return /allowance|insufficient balance|transfer amount exceeds|SafeERC20/i.test(e.shortMessage + " " + e.message);
}

const STATUS: Record<number, DrawStatus> = { 1: "randomness", 2: "finalizing", 3: "settled", 4: "claimed" };

export class ChainEngine implements Engine {
  private listeners = new Set<() => void>();
  private snapshot: EngineSnapshot;
  private dep: Deployment | null = null;
  private client: PublicClient | null = null;
  private config: Config | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private ticking: Promise<void> | null = null;
  private verified = false;
  private fatal: string | null = null;
  private localPending: DrawReceipt | null = null;
  private txs = new Map<string, { request?: Hex; settle?: Hex; claim?: Hex }>();
  private unwatch: (() => void) | null = null;
  private inflight: Promise<DrawReceipt> | null = null;
  private entry: EditionView["entry"] | null = null;

  constructor(readonly mode: ChainMode) {
    this.snapshot = { mode, ready: false, view: initialView(mode), draws: [], warning: null, blocked: "Loading…" };
  }

  getSnapshot = () => this.snapshot;
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  private emit(next: EngineSnapshot) {
    this.snapshot = next;
    for (const l of this.listeners) l();
  }

  /** wagmi config (injected wallets via EIP-6963). Created only once a deployment is known. */
  getConfig(): Config | null {
    return this.config;
  }
  getDeployment(): Deployment | null {
    return this.dep;
  }
  getClient(): PublicClient | null {
    return this.client;
  }

  start() {
    if (this.running) return;
    this.running = true;
    void this.loop();
  }

  dispose() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private async loop() {
    if (!this.running) return;
    if (typeof document === "undefined" || !document.hidden) await this.refresh();
    if (this.snapshot.view.busy) void this.pokeReveal();
    const fast = this.snapshot.view.busy || this.snapshot.draws.some((d) => d.status === "signing" || d.status === "confirming");
    if (this.running) this.timer = setTimeout(() => void this.loop(), fast ? 1500 : this.mode === "local" ? 1200 : 6000);
  }

  private lastPoke = 0;
  /** Randomness is revealed by the site's own server route, so no separate service has to stay online. Anyone may trigger it; it only performs public, deterministic steps. */
  private async pokeReveal() {
    if (Date.now() - this.lastPoke < 1400) return;
    this.lastPoke = Date.now();
    try {
      const r = await fetch(`/api/reveal?network=${this.mode}`, { method: "POST", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (j.state === "revealed" || j.state === "finalized") void this.refresh();
    } catch {}
  }

  refresh(): Promise<void> {
    if (!this.ticking) {
      this.ticking = this.tick()
        .catch((e) => {
          this.emit({ ...this.snapshot, ready: true, warning: friendlyError(e), blocked: this.snapshot.blocked ?? "The chain could not be read." });
        })
        .finally(() => {
          this.ticking = null;
        });
    }
    return this.ticking;
  }

  private unavailable(reason: string) {
    this.emit({ mode: this.mode, ready: true, view: { ...initialView(this.mode), status: "unavailable" }, draws: [], warning: reason, blocked: reason });
  }

  private async init(): Promise<boolean> {
    if (this.fatal) {
      this.unavailable(this.fatal);
      return false;
    }
    if (this.mode === "ink" && !env.mainnetRewards) {
      this.unavailable("Sponsor-funded rewards on Ink are not active. This mode is read-only token discovery: browse the edition, odds and contracts. Nothing can be drawn or signed.");
      return false;
    }
    if (!this.dep) {
      const dep = await fetchDeployment(this.mode);
      if (!dep) {
        this.unavailable(this.mode === "local" ? "No local deployment found. In a terminal run “npm run chain:up”, then press Refresh." : "No deployment manifest exists for this network in this build.");
        return false;
      }
      if (dep.chainId !== CHAIN_IDS[this.mode]) {
        this.fatal = "The deployment manifest is for a different network. Refusing to use it.";
        this.unavailable(this.fatal);
        return false;
      }
      if (this.mode === "ink" && (dep.providerIsMock || dep.tokens.some((t) => t.mock))) {
        this.fatal = "This mainnet manifest references mock contracts. Activation refused.";
        this.unavailable(this.fatal);
        return false;
      }
      this.dep = dep;
      this.entry = { raw: dep.entry.price, decimals: dep.entry.decimals, symbol: dep.entry.symbol, usdLabel: `$${formatUnitsExact(dep.entry.price, dep.entry.decimals)}`, token: dep.entry.token, simulated: false };
      const rpc = this.mode === "local" ? (dep.rpcUrl ?? RPC_URLS.local[0]) : RPC_URLS[this.mode][0];
      this.client = createPublicClient({ chain: CHAINS[this.mode], transport: http(rpc, { timeout: 10_000, retryCount: 1 }), pollingInterval: this.mode === "local" ? 300 : 2000 });
      if (this.mode === "local") {
        const { installLocalTestWallet } = await import("@/lib/chain/localWallet");
        installLocalTestWallet(rpc);
      }
      this.config = createConfig({
        chains: [CHAINS[this.mode]],
        connectors: [injected()],
        transports: { [CHAINS[this.mode].id]: http(rpc) } as never,
        multiInjectedProviderDiscovery: true,
        ssr: false,
      });
      this.unwatch?.();
      this.unwatch = watchAccount(this.config, { onChange: () => void this.refresh() });
      void reconnect(this.config).catch(() => {});
    }
    if (!this.verified) {
      const client = this.client!;
      const rpcChain = await client.getChainId();
      if (rpcChain !== this.dep.chainId) {
        this.fatal = `Wrong network: the RPC reports chain ${rpcChain}, but this edition is on chain ${this.dep.chainId}.`;
        this.unavailable(this.fatal);
        return false;
      }
      const code = await client.getCode({ address: this.dep.machine });
      if (!code || keccak256(code).toLowerCase() !== this.dep.bytecodeHashes.machine.toLowerCase()) {
        this.fatal = this.mode === "local" ? "The machine contract on this chain does not match the manifest (the local chain was probably restarted). Run “npm run chain:up” again, then reload." : "Unexpected contract bytecode at the machine address. Refusing to interact with it.";
        this.unavailable(this.fatal);
        this.fatal = this.mode === "local" ? null : this.fatal;
        if (this.mode === "local") this.dep = null;
        return false;
      }
      this.verified = true;
    }
    return true;
  }

  private openedKey(account: Address) {
    return `inkspin:opened:${this.dep!.chainId}:${this.dep!.machine.toLowerCase()}:${account.toLowerCase()}`;
  }
  private readOpened(account: Address): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(this.openedKey(account)) ?? "{}");
    } catch {
      return {};
    }
  }

  private receiptId(drawId: bigint | string) {
    return `${this.dep!.chainId}:${this.dep!.machine.toLowerCase()}:${drawId}`;
  }

  private async tick() {
    if (!(await this.init())) return;
    const dep = this.dep!;
    const client = this.client!;
    const config = this.config!;
    const read = <F extends string>(functionName: F, args?: unknown[]) => client.readContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: functionName as never, args: args as never }) as Promise<unknown>;

    const block = await client.getBlock();
    const [state, paused, halted, revision, remaining, pendingDrawId] = (await Promise.all([read("state"), read("paused"), read("halted"), read("inventoryRevision"), read("remainingCounts"), read("pendingDrawId")])) as [number, boolean, boolean, bigint, number[], bigint];

    const total = remaining.reduce((a, c) => a + c, 0);
    let status: EditionStatus = "open";
    if (state === 0) status = "draft";
    else if (state === 2) status = "closed";
    else if (total === 0) status = "complete";
    else if (halted) status = "halted";
    else if (paused) status = "paused";

    const view: EditionView = {
      mode: this.mode,
      editionId: FIRST_PRESS.id,
      name: FIRST_PRESS.name,
      number: FIRST_PRESS.number,
      slots: dep.tokens.map((t, index) => {
        const def = FIRST_PRESS.slots.find((s) => s.slug === t.slug) ?? FIRST_PRESS.slots[index];
        return { ...def, index, decimals: t.decimals, initialCount: t.initialCount, remaining: remaining[index], amount: t.amountPerCapsule, activeAddress: t.address };
      }),
      totalInitial: dep.tokens.reduce((a, t) => a + t.initialCount, 0),
      totalRemaining: total,
      revision: Number(revision),
      status,
      source: { kind: "block", number: block.number.toString(), at: Date.now() },
      entry: this.entry ?? { raw: "0", decimals: 6, symbol: "USDC", usdLabel: "$0", simulated: false },
      busy: pendingDrawId !== 0n,
    };

    // A pending request whose block hash has left the pin window (256 blocks, or 8191 where the
    // randomness contract can read the EIP-2935 history) can never be revealed
    // (the randomness contract has no reroll or refund by design), so the edition cannot continue.
    let expired = false;
    if (pendingDrawId !== 0n && dep.provider) {
      try {
        const pd = (await read("getDraw", [pendingDrawId])) as { requestId: bigint; status: number };
        if (pd.status === 1) {
          const [, reqBlock, pinned, fulfilled] = (await client.readContract({ address: dep.provider, abi: inkSpinEntropyAbi, functionName: "getRequest", args: [pd.requestId] })) as [Address, bigint, Hex, boolean];
          // Older randomness contracts have no pinWindow(): they only see 256 blocks back.
          const window = (await client.readContract({ address: dep.provider, abi: inkSpinEntropyAbi, functionName: "pinWindow" }).catch(() => 256n)) as bigint;
          expired = !fulfilled && /^0x0+$/.test(pinned) && block.number > BigInt(reqBlock) + 1n + window;
        }
      } catch {}
    }

    const account = getAccount(config);
    const address = account.address;
    const wrongChain = Boolean(address) && account.chainId !== dep.chainId;
    let draws: DrawReceipt[] = [];
    let drawsUsed = 0;
    let entryBalance: bigint | undefined;
    let ethBalance: bigint | undefined;

    if (address) {
      const [ids, used] = (await Promise.all([read("drawsOf", [address]), read("drawsUsed", [address])])) as [bigint[], number];
      drawsUsed = Number(used);
      [entryBalance, ethBalance] = await Promise.all([
        client.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [address] }) as Promise<bigint>,
        client.getBalance({ address }),
      ]);
      const raw = (await Promise.all(ids.map((id) => read("getDraw", [id])))) as {
        player: Address; requestId: bigint; status: number; revisionAtRequest: bigint; totalBefore: number; slotCountBefore: number; slot: number; index: number; serial: number; word: bigint; deadline: bigint; token: Address; amount: bigint;
      }[];
      const needTx = ids.some((id, i) => {
        const t = this.txs.get(id.toString());
        return !t?.request || (raw[i].status >= 3 && !t.settle) || (raw[i].status === 4 && !t.claim);
      });
      if (needTx) {
        // Transaction links are cosmetic: a failed log read must never stop the page from seeing a
        // pending draw (that is what triggers the reveal).
        try {
        const from = BigInt(dep.deploymentBlock);
        const [rq, st, cl] = await Promise.all([
          readLogs(client, dep.machine, EVENTS.requested, from, block.number, { player: address }),
          readLogs(client, dep.machine, EVENTS.settled, from, block.number, { player: address }),
          readLogs(client, dep.machine, EVENTS.claimed, from, block.number, { player: address }),
        ]);
        const put = (id: bigint, k: "request" | "settle" | "claim", h: Hex) => this.txs.set(id.toString(), { ...this.txs.get(id.toString()), [k]: h });
        rq.forEach((l) => put(l.args.drawId!, "request", l.transactionHash));
        st.forEach((l) => put(l.args.drawId!, "settle", l.transactionHash));
        cl.forEach((l) => put(l.args.drawId!, "claim", l.transactionHash));
        } catch {}
      }
      const opened = this.readOpened(address);
      const pulls = new Map<string, number>();
      const order = ids.map((id, i) => ({ id, d: raw[i] })).sort((a, b) => (a.d.serial || 1e9) - (b.d.serial || 1e9) || Number(a.id - b.id));
      draws = order.map(({ id, d }) => {
        const settled = d.status >= 3;
        const slug = settled ? view.slots[d.slot].slug : undefined;
        let pullNumber: number | undefined;
        if (slug) {
          pullNumber = (pulls.get(slug) ?? 0) + 1;
          pulls.set(slug, pullNumber);
        }
        let st: DrawStatus = STATUS[d.status] ?? "failed";
        if (d.status === 1 && (halted || expired || block.timestamp > d.deadline)) st = "stalled";
        const t = this.txs.get(id.toString());
        return {
          id: this.receiptId(id),
          mode: this.mode,
          editionId: FIRST_PRESS.id,
          runId: dep.campaignId,
          status: st,
          serial: settled ? d.serial : undefined,
          slotIndex: settled ? d.slot : undefined,
          slug,
          index: settled ? d.index : undefined,
          totalBefore: d.totalBefore,
          slotCountBefore: settled ? d.slotCountBefore : undefined,
          amount: settled ? d.amount.toString() : undefined,
          pullNumber,
          drawnAt: Date.now(),
          openedAt: opened[id.toString()] ?? null,
          chain: { chainId: dep.chainId, machine: dep.machine, drawId: id.toString(), player: d.player, requestId: d.requestId.toString(), requestTx: t?.request, settleTx: t?.settle, claimTx: t?.claim, word: d.status >= 2 ? (`0x${d.word.toString(16).padStart(64, "0")}` as Hex) : undefined, block: block.number.toString(), deadline: Number(d.deadline) },
        } satisfies DrawReceipt;
      });
    }
    if (this.localPending) draws = [...draws, this.localPending];

    const mine = draws.some((d) => d.status === "randomness" || d.status === "finalizing" || d.status === "stalled" || d.status === "signing" || d.status === "confirming");
    let blocked: string | null = null;
    if (expired) blocked = "Spins are closed on this edition. A draw’s randomness was not revealed within its time window, so the machine cannot take new spins. No new payment will be taken.";
    else if (status === "draft") blocked = "This edition has not opened yet.";
    else if (status === "closed") blocked = "This edition has ended. Settled rewards can still be claimed.";
    else if (status === "complete") blocked = "Edition complete. Every capsule has been drawn.";
    else if (status === "halted") blocked = REVERT_COPY.MachineHalted;
    else if (status === "paused") blocked = REVERT_COPY.MachinePaused;
    else if (!address) blocked = "Connect a wallet from the wallet menu to draw. Connecting never asks for a signature.";
    else if (wrongChain) blocked = `Your wallet is on the wrong network. Switch to chain ${dep.chainId} from the wallet menu.`;
    else if (view.busy && !mine) blocked = "Draw in progress for another player. The machine handles one request at a time; this usually clears in a few seconds.";
    else if (drawsUsed >= dep.perWalletLimit) blocked = REVERT_COPY.WalletLimitReached;

    this.emit({
      mode: this.mode,
      ready: true,
      view,
      draws,
      warning: dep.providerIsMock ? "Test-only randomness: this deployment uses a mock provider with no proof. It demonstrates the flow and proves nothing about fairness." : this.mode === "local" ? "Local test chain: test tokens only. Randomness is InkSpin’s own commit-reveal contract, which has not been independently reviewed." : null,
      blocked,
      wallet: { address, chainId: account.chainId, expectedChainId: dep.chainId, connected: Boolean(address), wrongChain, drawsUsed, perWalletLimit: dep.perWalletLimit, entryBalance: entryBalance?.toString(), ethBalance: ethBalance?.toString() },
      deployment: { chainId: dep.chainId, machine: dep.machine, deploymentBlock: dep.deploymentBlock, explorer: EXPLORERS[this.mode] },
    });
  }

  /* ── wallet ─────────────────────────────────────────────── */
  listConnectors() {
    return this.config ? getConnectors(this.config).map((c) => ({ id: c.id, name: c.name, uid: c.uid, icon: c.icon })) : [];
  }
  async connectWallet(uid: string) {
    const c = getConnectors(this.config!).find((x) => x.uid === uid);
    if (!c) throw new Error("That wallet is no longer available.");
    try {
      await connect(this.config!, { connector: c });
    } catch (e) {
      throw new Error(friendlyError(e));
    }
    await this.refresh();
  }
  async disconnectWallet() {
    await disconnect(this.config!).catch(() => {});
    await this.refresh();
  }
  async switchNetwork() {
    try {
      await switchChain(this.config!, { chainId: this.dep!.chainId as never });
    } catch (e) {
      throw new Error(friendlyError(e));
    }
    await this.refresh();
  }

  private async authorization(player: Address): Promise<{ nonce: bigint; expiry: bigint; signature: Hex }> {
    const res = await fetch(this.mode === "local" ? `/api/local/authorization?player=${player}` : `/api/authorization?network=${this.mode}&player=${player}`, { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.reason ?? j.error ?? "The eligibility service is unavailable.");
    if (!j.eligible) throw new Error(j.reason ?? "This wallet is not eligible for this edition.");
    return { nonce: BigInt(j.nonce), expiry: BigInt(j.expiry), signature: j.signature };
  }

  private async send(functionName: "requestDraw" | "finalize" | "claim" | "flagStalled" | "approve", args: unknown[], onHash?: (h: Hex) => void) {
    const dep = this.dep!;
    const target = functionName === "approve" ? { address: dep.entry.token, abi: mockErc20Abi } : { address: dep.machine, abi: inkSpinMachineAbi };
    const client = this.client!;
    const account = getAccount(this.config!);
    if (!account.address) throw new Error("Connect a wallet first.");
    if (account.chainId !== dep.chainId) throw new Error(`Your wallet is on the wrong network. Switch to chain ${dep.chainId} first.`);
    // Reject an invalid chain or unexpected bytecode before any write.
    if ((await client.getChainId()) !== dep.chainId) throw new Error("The RPC is on the wrong network. Nothing was sent.");
    const code = await client.getCode({ address: dep.machine });
    if (!code || keccak256(code).toLowerCase() !== dep.bytecodeHashes.machine.toLowerCase()) throw new Error("Unexpected contract bytecode. Nothing was sent.");
    try {
      // A spin right after an approval can be checked by an RPC node that is a block behind. Retry
      // the check briefly on token (ERC-20) errors; a machine rule failing is final.
      let request: unknown;
      for (let attempt = 0; ; attempt++) {
        try {
          ({ request } = await client.simulateContract({ address: target.address, abi: target.abi as never, functionName: functionName as never, args: args as never, account: account.address }));
          break;
        } catch (e) {
          if (functionName !== "requestDraw" || attempt >= 4 || !staleTokenRead(e)) throw e;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      const wallet = await getWalletClient(this.config!);
      const hash = await wallet.writeContract(request as never);
      onHash?.(hash);
      let finalHash = hash;
      const receipt = await client.waitForTransactionReceipt({
        hash,
        timeout: this.mode === "local" ? 30_000 : 120_000,
        onReplaced: (r) => {
          if (r.reason === "cancelled") throw new Error("The transaction was cancelled in your wallet.");
          finalHash = r.transaction.hash;
        },
      });
      if (receipt.status !== "success") throw new Error("The transaction reverted. Nothing was consumed.");
      return { receipt, hash: finalHash };
    } catch (e) {
      throw new Error(friendlyError(e));
    }
  }

  requestDraw(opts?: { payWith?: "usdc" | "eth" }): Promise<DrawReceipt> {
    if (!this.inflight) {
      this.inflight = this.doRequest(opts?.payWith ?? "usdc").finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  private async doRequest(payWith: "usdc" | "eth"): Promise<DrawReceipt> {
    const existing = this.snapshot.draws.find((d) => ["randomness", "finalizing", "stalled"].includes(d.status) || (d.status === "settled" && !d.openedAt) || (d.status === "claimed" && !d.openedAt));
    if (existing) return existing;
    if (this.snapshot.blocked) throw new Error(this.snapshot.blocked);
    const dep = this.dep!;
    const player = getAccount(this.config!).address;
    if (!player) throw new Error("Connect a wallet first.");
    const expectedRevision = BigInt(this.snapshot.view.revision);
    // Paid entry: the player approves EXACTLY one entry price to the machine, never more.
    const price = BigInt(dep.entry.price);
    if (price > 0n) {
      const [balance, allowance] = (await Promise.all([
        this.client!.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player] }),
        this.client!.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "allowance", args: [player, dep.machine] }),
      ])) as [bigint, bigint];
      if (balance < price) {
        if (payWith !== "eth" || this.mode !== "ink") throw new Error(`This wallet holds less than the ${this.entry?.usdLabel} entry price in ${dep.entry.symbol}. Choose “Pay with ETH”, or add ${dep.entry.symbol}. Nothing was sent.`);
        await this.swapEthForEntry(player, price);
      }
      if (allowance < price) await this.send("approve", [dep.machine, price]);
      // The RPC can answer from a node that has not seen the swap or approval yet. Wait until both
      // are visible, so the spin is never prepared against stale state.
      await this.waitForEntry(player, price);
    }
    const auth = await this.authorization(player);
    const temp: DrawReceipt = { id: `pending:${Date.now()}`, mode: this.mode, editionId: FIRST_PRESS.id, runId: dep.campaignId, status: "signing", drawnAt: Date.now(), openedAt: null };
    const setPending = (p: DrawReceipt | null) => {
      this.localPending = p;
      const rest = this.snapshot.draws.filter((d) => !d.id.startsWith("pending:"));
      this.emit({ ...this.snapshot, draws: p ? [...rest, p] : rest });
    };
    setPending(temp);
    try {
      const { receipt } = await this.send("requestDraw", [expectedRevision, auth.nonce, auth.expiry, auth.signature], (h) => setPending({ ...temp, status: "confirming", chain: { chainId: dep.chainId, machine: dep.machine, drawId: "", player, requestTx: h } }));
      void receipt;
    } finally {
      this.localPending = null;
    }
    // Ask the server to reveal at once; the loop keeps asking while the draw is pending.
    this.lastPoke = 0;
    void this.pokeReveal();
    await this.tick();
    const made = this.snapshot.draws.filter((d) => d.chain?.player.toLowerCase() === player.toLowerCase()).at(-1);
    const live = this.snapshot.draws.find((d) => ["randomness", "finalizing", "stalled"].includes(d.status) || ((d.status === "settled" || d.status === "claimed") && !d.openedAt)) ?? made;
    if (!live) throw new Error("The request was included but the draw could not be read back. Use Refresh.");
    return live;
  }

  /** Poll `check` until it is true (about 20 s at most). Returns whether it became true. */
  private async until(check: () => Promise<boolean>, tries = this.mode === "local" ? 3 : 20, everyMs = 1000): Promise<boolean> {
    for (let i = 0; i < tries; i++) {
      try {
        if (await check()) return true;
      } catch {}
      await new Promise((r) => setTimeout(r, everyMs));
    }
    return false;
  }

  /** Wait until the RPC shows the entry balance and the exact approval for this player. */
  private async waitForEntry(player: Address, price: bigint) {
    const dep = this.dep!;
    const ready = await this.until(async () => {
      const [balance, allowance] = (await Promise.all([
        this.client!.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player] }),
        this.client!.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "allowance", args: [player, dep.machine] }),
      ])) as [bigint, bigint];
      return balance >= price && allowance >= price;
    });
    if (!ready) throw new Error(`Your ${dep.entry.symbol} and approval are confirmed but the network has not caught up yet. Nothing more was spent; press Spin again in a moment.`);
  }

  /** Pay with ETH: swap for exactly the missing USDC (quoted + simulated by the site), signed by the player. */
  private async swapEthForEntry(player: Address, price: bigint) {
    const dep = this.dep!;
    const pending: DrawReceipt = { id: `pending:${Date.now()}`, mode: this.mode, editionId: FIRST_PRESS.id, runId: dep.campaignId, status: "swapping", drawnAt: Date.now(), openedAt: null };
    this.localPending = pending;
    this.emit({ ...this.snapshot, draws: [...this.snapshot.draws.filter((d) => !d.id.startsWith("pending:")), pending] });
    try {
      const res = await fetch("/api/spin/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: player }), cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Could not get an ETH price right now. Nothing was sent.");
      if (BigInt(j.need ?? "0") === 0n) return;
      const p = j.purchase as { amountIn: string; minOut: string; gas: number; tx: { to: Address; data: Hex; value: string } };
      if (!j.simulation?.ok) throw new Error("The ETH swap did not pass its safety check. Nothing was sent.");
      if (p.tx.to.toLowerCase() !== KYBER_ROUTER.toLowerCase() || p.tx.value !== p.amountIn || BigInt(p.amountIn) > MAX_SPIN_ETH || BigInt(p.minOut) < BigInt(j.need)) throw new Error("The ETH quote did not match the spin price. Nothing was sent.");
      const value = BigInt(p.tx.value);
      const eth = await this.client!.getBalance({ address: player });
      if (eth < value + 20_000_000_000_000n) throw new Error("This wallet does not hold enough ETH for the spin plus network gas.");
      if ((await this.client!.getChainId()) !== dep.chainId) throw new Error("The RPC is on the wrong network. Nothing was sent.");
      const wallet = await getWalletClient(this.config!);
      const gas = BigInt(Math.min(Math.ceil(Math.max(p.gas || 0, j.simulation.gasUsed || 0, 300_000) * 1.4), 4_000_000));
      const hash = await wallet.sendTransaction({ to: p.tx.to, data: p.tx.data, value, gas, account: player, chain: wallet.chain });
      const rc = await this.client!.waitForTransactionReceipt({ hash, timeout: 120_000 });
      if (rc.status !== "success") throw new Error("The ETH swap reverted. Only network gas was spent; try again.");
      const ok = await this.until(async () => ((await this.client!.readContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player] })) as bigint) >= price);
      if (!ok) throw new Error("The swap completed but the USDC has not shown up yet. Your USDC is safe in your wallet; press Spin again in a moment.");
    } catch (e) {
      throw new Error(friendlyError(e));
    } finally {
      this.localPending = null;
    }
  }

  private drawIdOf(id: string): bigint {
    return BigInt(id.split(":").at(-1) ?? "0");
  }

  async finalize(id: string) {
    await this.send("finalize", [this.drawIdOf(id)]);
    await this.refresh();
  }
  async claim(id: string) {
    await this.send("claim", [this.drawIdOf(id)]);
    await this.tick();
  }
  async flagStalled(id: string) {
    await this.send("flagStalled", [this.drawIdOf(id)]);
    await this.refresh();
  }

  async markOpened(id: string) {
    const address = getAccount(this.config!).address;
    if (!address) return;
    const map = this.readOpened(address);
    map[this.drawIdOf(id).toString()] = Date.now();
    try {
      localStorage.setItem(this.openedKey(address), JSON.stringify(map));
    } catch {}
    this.emit({ ...this.snapshot, draws: this.snapshot.draws.map((d) => (d.id === id ? { ...d, openedAt: Date.now() } : d)) });
  }
}

const engines = new Map<Mode, ChainEngine>();

export function getChainEngine(mode: Mode): ChainEngine {
  if (mode === "demo") throw new Error("demo is not a chain mode");
  let e = engines.get(mode);
  if (!e) {
    e = new ChainEngine(mode);
    engines.set(mode, e);
  }
  return e;
}
