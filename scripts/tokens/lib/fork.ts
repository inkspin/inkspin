import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { encodeAbiParameters, keccak256, toHex, type Hex } from "viem";
import { SELECTORS, decodeUint, encodeAddressArg, encodeTransfer } from "./onchain";
import { httpRpc, type RpcClient } from "./rpc";

/**
 * Transfer behaviour test on a LOCAL anvil fork. No public network ever receives a transaction:
 * the write-capable client is only created for 127.0.0.1 and only after the node identifies as anvil.
 */

export interface TransferFinding {
  severity: "fail" | "warn" | "info";
  code: string;
  message: string;
}

export interface DeltaInput {
  label: string;
  amount: bigint;
  senderBefore: bigint;
  senderAfter: bigint;
  recipientBefore: bigint;
  recipientAfter: bigint;
  supplyBefore: bigint | null;
  supplyAfter: bigint | null;
}

/** Pure: compare observed balance changes with an exact, fee-free ERC-20 transfer. */
export function evaluateTransferDeltas(d: DeltaInput): TransferFinding[] {
  const out: TransferFinding[] = [];
  const got = d.recipientAfter - d.recipientBefore;
  const sent = d.senderBefore - d.senderAfter;
  if (got < d.amount) {
    out.push({ severity: "fail", code: "fee-on-transfer", message: `${d.label}: recipient received ${got} for a transfer of ${d.amount} (short by ${d.amount - got}) — tax, fee or burn on transfer` });
  } else if (got > d.amount) {
    out.push({ severity: "fail", code: "recipient-delta-over", message: `${d.label}: recipient balance rose by ${got} for a transfer of ${d.amount} — reflection/rebasing or non-standard accounting` });
  }
  if (sent !== d.amount) {
    out.push({ severity: "fail", code: "sender-delta-mismatch", message: `${d.label}: sender balance fell by ${sent} for a transfer of ${d.amount}` });
  }
  if (d.supplyBefore !== null && d.supplyAfter !== null && d.supplyBefore !== d.supplyAfter) {
    out.push({ severity: "fail", code: "supply-changed", message: `${d.label}: totalSupply changed from ${d.supplyBefore} to ${d.supplyAfter} during a plain transfer` });
  }
  return out;
}

/** Pure: balances must not drift while nothing is transferred. */
export function evaluateIdleDrift(label: string, before: bigint[], after: bigint[]): TransferFinding[] {
  return before.some((b, i) => b !== after[i])
    ? [{ severity: "fail", code: "rebasing", message: `${label}: balances changed with no transfer (${before.join(",")} -> ${after.join(",")}) — rebasing or time-dependent balance` }]
    : [];
}

export interface TransferTestResult {
  ran: boolean;
  result: "passed" | "failed" | "inconclusive" | "not-run";
  forkBlock: number | null;
  fundingMethod: string | null;
  amounts: { funded: string; first: string; second: string } | null;
  gasUsed: { first: string | null; second: string | null };
  findings: TransferFinding[];
  note: string;
}

export const NOT_RUN: TransferTestResult = {
  ran: false, result: "not-run", forkBlock: null, fundingMethod: null, amounts: null, gasUsed: { first: null, second: null }, findings: [],
  note: "transfer test not run (use --fork)",
};

function labelAddress(label: string): string {
  return "0x" + keccak256(toHex(`inkspin-fork-test:${label}`)).slice(-40);
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const a = s.address();
      const port = typeof a === "object" && a ? a.port : 0;
      s.close(() => resolve(port));
    });
  });
}

export interface AnvilFork {
  rpc: RpcClient;
  url: string;
  block: number;
  stop(): void;
}

export async function startAnvilFork(forkUrl: string, block: number, expectedChainId: number, anvilBin = "anvil"): Promise<AnvilFork> {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const child: ChildProcess = spawn(anvilBin, ["--fork-url", forkUrl, "--fork-block-number", String(block), "--port", String(port), "--host", "127.0.0.1", "--auto-impersonate", "--silent"], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  child.stderr?.on("data", (d) => (stderr = (stderr + String(d)).slice(-2000)));
  let exited = false;
  child.once("exit", () => (exited = true));
  const stop = () => {
    if (!exited) child.kill("SIGTERM");
  };
  const probe = httpRpc(url, { timeoutMs: 5_000, label: "anvil-fork" });
  try {
    const deadline = Date.now() + 60_000;
    while (true) {
      if (exited) throw new Error(`anvil exited early: ${stderr || "no output"}`);
      try {
        await probe.request("eth_chainId", []);
        break;
      } catch {
        if (Date.now() > deadline) throw new Error("anvil did not become ready within 60 s");
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    // Hard guards before any write-capable client exists.
    const version = String(await probe.request("web3_clientVersion", []));
    if (!/^anvil\//i.test(version)) throw new Error(`refusing to continue: node at ${url} is "${version}", not anvil`);
    const chainId = Number(await probe.request("eth_chainId", []));
    if (chainId !== expectedChainId) throw new Error(`fork reports chain ${chainId}, expected ${expectedChainId}`);
    return { rpc: httpRpc(url, { timeoutMs: 60_000, label: "anvil-fork", allowWrites: true }), url, block, stop };
  } catch (e) {
    stop();
    throw e;
  }
}

async function call(rpc: RpcClient, to: string, data: string): Promise<string | null> {
  try {
    return String(await rpc.request("eth_call", [{ to, data }, "latest"]));
  } catch {
    return null;
  }
}

async function balanceOf(rpc: RpcClient, token: string, who: string): Promise<bigint | null> {
  return decodeUint(await call(rpc, token, encodeAddressArg(SELECTORS.balanceOf, who)));
}

const OZ_V5_ERC20_STORAGE = "0x52c63247e1f47db19d5ce0460030c497f067ca4cebf71ba98eeadabe20bace00";

/** Candidate storage keys for `balances[holder]` across common layouts. */
export function balanceSlotCandidates(holder: string): { key: string; layout: string }[] {
  const out: { key: string; layout: string }[] = [];
  const h = holder as Hex;
  for (let slot = 0n; slot <= 20n; slot++) {
    out.push({ key: keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [h, slot])), layout: `solidity mapping at slot ${slot}` });
  }
  out.push({ key: keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [h, BigInt(OZ_V5_ERC20_STORAGE)])), layout: "OpenZeppelin v5 namespaced ERC20 storage" });
  out.push({ key: keccak256(("0x" + holder.slice(2).toLowerCase() + "000000000000000087a211a2") as Hex), layout: "Solady ERC20" });
  for (let slot = 0n; slot <= 8n; slot++) {
    out.push({ key: keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }], [slot, h])), layout: `vyper mapping at slot ${slot}` });
  }
  return out;
}

class ForkInfraError extends Error {}

async function send(rpc: RpcClient, from: string, to: string, data: string): Promise<{ ok: boolean; gasUsed: string | null; error: string | null }> {
  try {
    const hash = await rpc.request("eth_sendTransaction", [{ from, to, data, gas: "0xf4240" }]);
    // Automine is asynchronous on a fork: force a block, then wait briefly for the receipt.
    type Receipt = { status?: string; gasUsed?: string };
    const poll = async (): Promise<Receipt | null> => {
      for (let i = 0; i < 25; i++) {
        if (i % 5 === 0) await rpc.request("evm_mine", []);
        const r = (await rpc.request("eth_getTransactionReceipt", [hash])) as Receipt | null;
        if (r) return r;
        await new Promise((res) => setTimeout(res, 200));
      }
      return null;
    };
    const receipt = await poll();
    if (!receipt) throw new ForkInfraError("local fork produced no receipt for a submitted transaction");
    return { ok: receipt.status === "0x1", gasUsed: receipt.gasUsed ? BigInt(receipt.gasUsed).toString() : null, error: receipt.status === "0x1" ? null : "transaction reverted" };
  } catch (e) {
    if (e instanceof ForkInfraError) throw e;
    return { ok: false, gasUsed: null, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) };
  }
}

export interface ForkTokenInput {
  symbol: string;
  address: string;
  decimals: number;
  /** Addresses that may hold the token (e.g. pool contracts), used only if storage funding fails. */
  holderCandidates: string[];
}

export async function runTransferTest(fork: AnvilFork, t: ForkTokenInput): Promise<TransferTestResult> {
  const rpc = fork.rpc;
  const vault = labelAddress(`vault:${t.address}`);
  const fresh = labelAddress(`fresh:${t.address}`);
  const onward = labelAddress(`onward:${t.address}`);
  const findings: TransferFinding[] = [];
  const base: TransferTestResult = { ...NOT_RUN, ran: true, forkBlock: fork.block, findings, note: "" };
  try {
    for (const a of [vault, fresh, onward]) await rpc.request("anvil_setBalance", [a, "0xde0b6b3a7640000"]);
    const start = [await balanceOf(rpc, t.address, vault), await balanceOf(rpc, t.address, fresh), await balanceOf(rpc, t.address, onward)];
    if (start.some((b) => b === null)) return { ...base, result: "failed", findings: [{ severity: "fail", code: "balanceOf-failed", message: "balanceOf() reverted or returned no data on the fork" }], note: "balanceOf unusable" };
    if (start.some((b) => b !== 0n)) return { ...base, result: "inconclusive", note: "test accounts unexpectedly hold a balance" };

    // --- fund the fake vault ---
    const target = 1000n * 10n ** BigInt(t.decimals);
    let funded = 0n;
    let fundingMethod: string | null = null;
    for (const c of balanceSlotCandidates(vault)) {
      const snap = await rpc.request("evm_snapshot", []);
      await rpc.request("anvil_setStorageAt", [t.address, c.key, "0x" + target.toString(16).padStart(64, "0")]);
      if ((await balanceOf(rpc, t.address, vault)) === target) {
        funded = target;
        fundingMethod = `anvil_setStorageAt (${c.layout})`;
        break;
      }
      await rpc.request("evm_revert", [snap]);
    }
    if (funded === 0n) {
      for (const holder of t.holderCandidates) {
        const bal = await balanceOf(rpc, t.address, holder);
        if (!bal || bal < 400n) continue;
        const amount = bal / 100n < target ? bal / 100n : target;
        await rpc.request("anvil_setBalance", [holder, "0xde0b6b3a7640000"]);
        const tx = await send(rpc, holder, t.address, encodeTransfer(vault, amount));
        const got = (await balanceOf(rpc, t.address, vault)) ?? 0n;
        if (tx.ok && got > 0n) {
          funded = got;
          fundingMethod = `impersonated holder ${holder} on the fork`;
          if (got !== amount) findings.push({ severity: "warn", code: "funding-delta", message: `funding transfer from holder delivered ${got} of ${amount} (holder may be a pool with special treatment)` });
          break;
        }
      }
    }
    if (funded < 4n || !fundingMethod) {
      return { ...base, result: "inconclusive", note: "could not fund a fake vault on the fork (no known balance layout matched and no usable holder). Supply --holder SYMBOL=0x… to retry." };
    }

    const supply = async () => decodeUint(await call(rpc, t.address, SELECTORS.totalSupply));
    const first = funded / 4n;
    const second = first / 2n;

    // --- vault -> fresh ---
    let s0 = await supply();
    const tx1 = await send(rpc, vault, t.address, encodeTransfer(fresh, first));
    if (!tx1.ok) {
      findings.push({ severity: "fail", code: "transfer-reverted", message: `vault -> fresh transfer failed (${tx1.error}) — paused, blacklisted, anti-bot or trading-disabled behaviour` });
    } else {
      findings.push(...evaluateTransferDeltas({
        label: "vault -> fresh", amount: first, senderBefore: funded, senderAfter: (await balanceOf(rpc, t.address, vault)) ?? -1n,
        recipientBefore: 0n, recipientAfter: (await balanceOf(rpc, t.address, fresh)) ?? -1n, supplyBefore: s0, supplyAfter: await supply(),
      }));
    }

    // --- fresh -> onward ---
    let tx2: Awaited<ReturnType<typeof send>> = { ok: false, gasUsed: null, error: "skipped" };
    if (tx1.ok) {
      const freshBefore = (await balanceOf(rpc, t.address, fresh)) ?? 0n;
      const amount2 = second <= freshBefore ? second : freshBefore / 2n;
      s0 = await supply();
      tx2 = await send(rpc, fresh, t.address, encodeTransfer(onward, amount2));
      if (!tx2.ok) {
        findings.push({ severity: "fail", code: "onward-transfer-reverted", message: `fresh -> onward transfer failed (${tx2.error}) — recipient could not move the token on` });
      } else {
        findings.push(...evaluateTransferDeltas({
          label: "fresh -> onward", amount: amount2, senderBefore: freshBefore, senderAfter: (await balanceOf(rpc, t.address, fresh)) ?? -1n,
          recipientBefore: 0n, recipientAfter: (await balanceOf(rpc, t.address, onward)) ?? -1n, supplyBefore: s0, supplyAfter: await supply(),
        }));
      }
      // --- idle drift (rebasing) ---
      const read = async () => [(await balanceOf(rpc, t.address, vault)) ?? -1n, (await balanceOf(rpc, t.address, fresh)) ?? -1n, (await balanceOf(rpc, t.address, onward)) ?? -1n];
      const before = await read();
      await rpc.request("evm_increaseTime", ["0x15180"]);
      await rpc.request("evm_mine", []);
      findings.push(...evaluateIdleDrift("after +24h on the fork", before, await read()));
    }

    const failed = findings.some((f) => f.severity === "fail");
    return {
      ran: true,
      result: failed ? "failed" : "passed",
      forkBlock: fork.block,
      fundingMethod,
      amounts: { funded: funded.toString(), first: first.toString(), second: second.toString() },
      gasUsed: { first: tx1.gasUsed, second: tx2.gasUsed },
      findings,
      note: failed
        ? "non-standard or failing transfer behaviour on the fork — exclude from any real reward configuration"
        : "exact-delta transfers vault -> fresh -> onward succeeded on the fork at the test amounts. Caps above the test amount, per-address rules and future admin actions are not covered.",
    };
  } catch (e) {
    return { ...base, result: "inconclusive", note: `fork test error: ${(e instanceof Error ? e.message : String(e)).slice(0, 200)}` };
  }
}
