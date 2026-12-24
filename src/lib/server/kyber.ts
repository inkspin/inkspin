import { type Address, getAddress, type Hex, isAddress } from "viem";

/**
 * Token procurement quotes for the operator dashboard, via KyberSwap's public aggregator API
 * (Ink is supported; checked 2026-12-25). Server-side only: fixed host, validated inputs,
 * timeouts. Every built transaction is simulated with eth_simulateV1 before it is returned, and
 * the browser re-checks the router and value before asking the operator's wallet to sign.
 * Nothing here signs or sends anything.
 */

export const KYBER_ROUTER: Address = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";
const BASE = "https://aggregator-api.kyberswap.com/ink/api/v1";
const NATIVE = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";
const HEADERS = { "x-client-id": "inkspin", accept: "application/json" };
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
/** Per-quote ceiling (~$45 at 24 Dec prices): far above any single prize purchase in a $50 budget. */
export const MAX_QUOTE_WEI = 30_000_000_000_000_000n;

interface RouteSummary {
  amountIn: string;
  amountOut: string;
  amountInUsd: string;
  amountOutUsd: string;
  route: { exchange: string }[][];
  [k: string]: unknown;
}

async function kyber<T>(path: string, init?: RequestInit): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(BASE + path, { ...init, headers: { ...HEADERS, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.code === 0 && json.data) return json.data as T;
      last = new Error(`Quote service: ${json.message ?? res.status}`);
      if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
    } catch (e) {
      last = e instanceof Error && e.name === "TimeoutError" ? new Error("Quote service timed out.") : e;
    }
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
  }
  throw last instanceof Error ? last : new Error("Quote service unavailable.");
}

async function route(tokenOut: Address, amountIn: bigint): Promise<RouteSummary> {
  const d = await kyber<{ routeSummary: RouteSummary; routerAddress: string }>(`/routes?tokenIn=${NATIVE}&tokenOut=${tokenOut}&amountIn=${amountIn}`);
  if (getAddress(d.routerAddress) !== KYBER_ROUTER) throw new Error("Quote service returned an unexpected router. Refusing.");
  return d.routeSummary;
}

export interface Purchase {
  token: Address;
  wallet: Address;
  target: string;
  amountIn: string;
  expectedOut: string;
  minOut: string;
  usdIn: number;
  usdOut: number;
  gasUsd: number;
  /** Router's own gas estimate for this route. */
  gas: number;
  via: string[];
  slippageBps: number;
  tx: { to: Address; data: Hex; value: string };
  quotedAt: number;
}

/** Quote ETH → token so that even the slippage-limited minimum covers `target` base units. */
export async function buildPurchase(tokenIn: string, walletIn: string, targetIn: string, slippageBps = 300, cushionBps = 200): Promise<Purchase> {
  if (!isAddress(tokenIn) || !isAddress(walletIn) || !/^[1-9]\d{0,40}$/.test(targetIn)) throw new Error("Invalid quote request.");
  const token = getAddress(tokenIn);
  const wallet = getAddress(walletIn);
  const target = BigInt(targetIn);
  const keep = BigInt(10_000 - slippageBps);

  // Probe the price, then size the input so minOut ≥ target with a 2% cushion.
  const probeIn = 1_000_000_000_000_000n;
  const probe = await route(token, probeIn);
  if (BigInt(probe.amountOut) === 0n) throw new Error("No liquidity for this token right now.");
  let amountIn = (target * probeIn * 10_000n * 10_000n) / (BigInt(probe.amountOut) * keep * BigInt(10_000 - cushionBps)) + 1n;
  let rs = await route(token, amountIn);
  for (let i = 0; i < 3 && (BigInt(rs.amountOut) * keep) / 10_000n < target; i++) {
    amountIn = (amountIn * target * 10_000n * 102n) / ((BigInt(rs.amountOut) * keep) / 1n) / 100n + 1n;
    rs = await route(token, amountIn);
  }
  if (amountIn > MAX_QUOTE_WEI) throw new Error("This purchase would need more than 0.03 ETH. Refusing; check the amount.");
  if ((BigInt(rs.amountOut) * keep) / 10_000n < target) throw new Error("Could not find a quote that covers the amount with slippage protection. Try again shortly.");

  const built = await kyber<{ data: Hex; routerAddress: string; transactionValue: string; amountIn: string; amountOut: string; amountInUsd: string; amountOutUsd: string; gasUsd: string; gas: string }>("/route/build", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ routeSummary: rs, sender: wallet, recipient: wallet, slippageTolerance: slippageBps, source: "inkspin", deadline: Math.floor(Date.now() / 1000) + 600 }),
  });
  if (getAddress(built.routerAddress) !== KYBER_ROUTER) throw new Error("Built transaction targets an unexpected router. Refusing.");
  if (BigInt(built.transactionValue) !== amountIn) throw new Error("Built transaction value does not match the quote. Refusing.");
  const minOut = (BigInt(built.amountOut) * keep) / 10_000n;
  return {
    token,
    wallet,
    target: target.toString(),
    amountIn: amountIn.toString(),
    expectedOut: built.amountOut,
    minOut: minOut.toString(),
    usdIn: Number(built.amountInUsd),
    usdOut: Number(built.amountOutUsd),
    gasUsd: Number(built.gasUsd),
    gas: Number(built.gas),
    via: [...new Set(rs.route.flat().map((h) => h.exchange))],
    slippageBps,
    tx: { to: KYBER_ROUTER, data: built.data, value: built.transactionValue },
    quotedAt: Date.now(),
  };
}

export interface Simulation {
  ok: boolean;
  received: string;
  ethSpent: string;
  gasUsed: number;
  issues: string[];
}

/**
 * Runs the exact transaction against current Ink state with eth_simulateV1 and checks every
 * value transfer: only the quoted ETH leaves the wallet, it goes to the router, nothing else
 * leaves the wallet, and at least `target` of the token arrives at the wallet.
 */
export async function simulatePurchase(rpc: string, p: Purchase, timeoutMs = 12_000): Promise<Simulation> {
  const lower = (a: string) => a.toLowerCase();
  const w = lower(p.wallet);
  const body = {
    jsonrpc: "2.0",
    id: 1,
    method: "eth_simulateV1",
    params: [
      {
        blockStateCalls: [{ stateOverrides: { [p.wallet]: { balance: "0x" + (BigInt(p.tx.value) + 10n ** 16n).toString(16) } }, calls: [{ from: p.wallet, to: p.tx.to, data: p.tx.data, value: "0x" + BigInt(p.tx.value).toString(16) }] }],
        traceTransfers: true,
        validation: false,
      },
      "latest",
    ],
  };
  const res = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  const json = await res.json();
  if (json.error) return { ok: false, received: "0", ethSpent: "0", gasUsed: 0, issues: [`Simulation unavailable: ${json.error.message}`] };
  const call = json.result[0].calls[0];
  const issues: string[] = [];
  if (call.status !== "0x1") issues.push("The swap reverts at current prices.");
  let received = 0n;
  let ethSpent = 0n;
  for (const l of call.logs as { address: string; topics: string[]; data: string }[]) {
    if (l.topics[0] !== TRANSFER || l.topics.length !== 3) continue;
    const from = "0x" + l.topics[1].slice(26);
    const to = "0x" + l.topics[2].slice(26);
    const amount = BigInt(l.data);
    const isEth = lower(l.address) === lower(NATIVE);
    if (from === w) {
      if (isEth && to === lower(p.tx.to)) ethSpent += amount;
      else issues.push(`Unexpected transfer out of your wallet (${isEth ? "ETH" : l.address}).`);
    }
    if (to === w && lower(l.address) === lower(p.token)) received += amount;
  }
  if (ethSpent !== BigInt(p.tx.value)) issues.push("ETH leaving your wallet does not match the quote.");
  if (received < BigInt(p.target)) issues.push("You would receive less than the amount the machine needs.");
  return { ok: issues.length === 0, received: received.toString(), ethSpent: ethSpent.toString(), gasUsed: Number(BigInt(call.gasUsed)), issues };
}

/** Indicative ETH price in USD from a 0.01 ETH → USDC quote. Display only; never used to settle anything. */
export async function ethUsd(usdc: Address): Promise<number | null> {
  try {
    const rs = await route(usdc, 10_000_000_000_000_000n);
    return Number(rs.amountInUsd) / 0.01;
  } catch {
    return null;
  }
}

/**
 * Gas limit for a purchase. Multi-pool routes are under-estimated by eth_estimateGas, so use the
 * larger of the router's estimate and the simulated gas, plus 40%. Only gas used is charged.
 */
export function purchaseGasLimit(p: { gas: number }, sim?: { gasUsed: number }): bigint {
  const base = Math.max(p.gas || 0, sim?.gasUsed || 0, 300_000);
  return BigInt(Math.min(Math.ceil(base * 1.4), 4_000_000));
}

export interface PlannedSlot {
  token: Address;
  symbol: string;
  decimals: number;
  count: number;
  amountPerCapsule: string;
  usdPerCapsule: number;
}

/**
 * Size each capsule from executable quotes so that buying one capsule's prize, including the
 * 3% slippage limit and 2% cushion used at purchase, costs about `targetUsd` or less.
 * Amounts are rounded DOWN to 3 significant figures.
 */
export async function planSlots(tokens: { address: string; symbol: string; decimals: number; count: number }[], targetUsd: number, priceEthUsd: number, slippageBps = 300): Promise<PlannedSlot[]> {
  if (!(targetUsd > 0 && targetUsd < 5)) throw new Error("Capsule value must be under the $5 entry price.");
  const probeIn = BigInt(Math.round((targetUsd / priceEthUsd) * 1e18));
  const keep = BigInt(10_000 - slippageBps);
  const out: PlannedSlot[] = [];
  for (const t of tokens) {
    const rs = await route(getAddress(t.address), probeIn);
    const safe = (BigInt(rs.amountOut) * keep * 9_800n) / (10_000n * 10_000n);
    if (safe <= 0n) throw new Error(`${t.symbol}: no usable liquidity.`);
    const digits = safe.toString().length;
    const unit = 10n ** BigInt(Math.max(0, digits - 3));
    const amount = (safe / unit) * unit;
    out.push({ token: getAddress(t.address), symbol: t.symbol, decimals: t.decimals, count: t.count, amountPerCapsule: amount.toString(), usdPerCapsule: (Number(rs.amountInUsd) * Number(amount)) / Number(rs.amountOut) / ((Number(keep) / 10_000) * 0.98) });
  }
  return out;
}
