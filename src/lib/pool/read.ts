import type { Address, PublicClient } from "viem";
import { inkSpinPoolAbi, inkSpinRandomAbi, mockErc20Abi } from "@/lib/chain/generated";
import type { PoolDeployment } from "./deployment";
import { pickPrize, RARITY, type Rarity } from "./outcome";

/**
 * Everything the site shows is read from the pool and randomness contracts with plain calls.
 * No eth_getLogs: Ink's public RPC limits log ranges, and a failed log read once hid a pending
 * draw (edition 3). Results are recomputed from each revealed word, exactly as the contract does.
 */

export type PrizeView = {
  index: number;
  token: Address;
  symbol: string;
  name: string;
  slug: string;
  decimals: number;
  amount: bigint;
  weight: bigint;
  rarity: Rarity;
  /** Probability of this prize on each pull, 0..1. */
  odds: number;
  /** Tokens held for prizes (net of failed deliveries). */
  stock: bigint;
};

export type PoolState = {
  blockNumber: bigint;
  version: number;
  price: bigint;
  paused: boolean;
  prizes: PrizeView[];
  pullsAvailable: number;
  spinCount: number;
  totalPulls: number;
  outstandingPulls: number;
  commitmentsLeft: number;
  bond: bigint;
  missPenalty: bigint;
  revealWindow: number;
  revenue: bigint;
};

export type PullView = { pull: number; prize: PrizeView };

export type SpinState = "revealing" | "settling" | "settled" | "refundable" | "refunded";

export type SpinView = {
  id: number;
  player: Address;
  count: number;
  paid: bigint;
  version: number;
  requestId: bigint;
  requestBlock: bigint;
  deadline: bigint;
  state: SpinState;
  word?: bigint;
  pulls: PullView[];
};

export type PlayerState = {
  address: Address;
  ethBalance: bigint;
  refundable: bigint;
  spins: SpinView[];
};

type RawPrize = { token: Address; weight: bigint; rarity: number; amount: bigint };
type RawSpin = { player: Address; version: number; count: number; status: number; requestBlock: bigint; requestId: bigint; paid: bigint };
type RawRequest = { consumer: Address; requestBlock: bigint; index: number; state: number; anchorHash: `0x${string}`; word: bigint };

const tableCache = new Map<string, RawPrize[]>();

function meta(dep: PoolDeployment, token: Address) {
  const t = dep.tokens.find((x) => x.address.toLowerCase() === token.toLowerCase());
  return t ?? { address: token, symbol: `${token.slice(0, 6)}…`, name: "Unlisted token", slug: "", decimals: 18 };
}

function toPrizes(dep: PoolDeployment, raw: RawPrize[], stock: Map<string, bigint>): PrizeView[] {
  const total = raw.reduce((a, p) => a + p.weight, 0n);
  return raw.map((p, index) => {
    const m = meta(dep, p.token);
    return {
      index,
      token: p.token,
      symbol: m.symbol,
      name: m.name,
      slug: m.slug,
      decimals: m.decimals,
      amount: p.amount,
      weight: p.weight,
      rarity: RARITY[p.rarity] ?? "Common",
      odds: total === 0n ? 0 : Number((p.weight * 1_000_000n) / total) / 1_000_000,
      stock: stock.get(p.token.toLowerCase()) ?? 0n,
    };
  });
}

async function table(client: PublicClient, dep: PoolDeployment, version: number): Promise<RawPrize[]> {
  const key = `${dep.pool}:${version}`;
  const hit = tableCache.get(key);
  if (hit) return hit;
  const raw = (await client.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "prizes", args: [version] })) as RawPrize[];
  tableCache.set(key, raw);
  return raw;
}

export async function readPool(client: PublicClient, dep: PoolDeployment): Promise<PoolState> {
  const P = { address: dep.pool, abi: inkSpinPoolAbi } as const;
  const R = { address: dep.random, abi: inkSpinRandomAbi } as const;
  const [blockNumber, version, price, paused, pullsAvailable, spinCount, totalPulls, outstandingPulls, revenue, commitmentsLeft, bond, missPenalty, revealWindow] = await Promise.all([
    client.getBlockNumber({ cacheTime: 0 }),
    client.readContract({ ...P, functionName: "version" }),
    client.readContract({ ...P, functionName: "price" }),
    client.readContract({ ...P, functionName: "paused" }),
    client.readContract({ ...P, functionName: "pullsAvailable" }),
    client.readContract({ ...P, functionName: "spinCount" }),
    client.readContract({ ...P, functionName: "totalPulls" }),
    client.readContract({ ...P, functionName: "outstandingPulls" }),
    client.readContract({ ...P, functionName: "revenue" }),
    client.readContract({ ...R, functionName: "commitmentsLeft" }),
    client.readContract({ ...R, functionName: "bond" }),
    client.readContract({ ...R, functionName: "missPenalty" }),
    client.readContract({ ...R, functionName: "revealWindow" }),
  ]);
  const v = Number(version);
  const raw = v === 0 ? [] : await table(client, dep, v);
  const tokens = [...new Set(raw.map((p) => p.token.toLowerCase()))] as Address[];
  const held = await Promise.all(tokens.map((t) => client.readContract({ ...P, functionName: "stockOf", args: [t] }) as Promise<bigint>));
  const stock = new Map(tokens.map((t, i) => [t, held[i]]));
  return {
    blockNumber,
    version: v,
    price: price as bigint,
    paused: paused as boolean,
    prizes: toPrizes(dep, raw, stock),
    pullsAvailable: Number(pullsAvailable),
    spinCount: Number(spinCount),
    totalPulls: Number(totalPulls),
    outstandingPulls: Number(outstandingPulls),
    commitmentsLeft: Number(commitmentsLeft),
    bond: bond as bigint,
    missPenalty: missPenalty as bigint,
    revealWindow: Number(revealWindow),
    revenue: revenue as bigint,
  };
}

async function spinView(client: PublicClient, dep: PoolDeployment, id: number, blockNumber: bigint): Promise<SpinView> {
  const s = (await client.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "spinOf", args: [BigInt(id)] })) as RawSpin;
  const r = (await client.readContract({ address: dep.random, abi: inkSpinRandomAbi, functionName: "getRequest", args: [s.requestId] })) as RawRequest;
  const deadline = BigInt(r.requestBlock) + 1n + BigInt(await revealWindowOf(client, dep));
  let state: SpinState;
  if (s.status === 2) state = "settled";
  else if (s.status === 3) state = "refunded";
  else if (r.state === 2) state = "settling";
  else if (r.state === 3 || blockNumber > deadline) state = "refundable";
  else state = "revealing";
  const pulls: PullView[] = [];
  if (r.state === 2) {
    const raw = await table(client, dep, Number(s.version));
    const prizes = toPrizes(dep, raw, new Map());
    const weights = raw.map((p) => p.weight);
    for (let i = 0; i < Number(s.count); i++) pulls.push({ pull: i, prize: prizes[pickPrize(r.word, i, weights)] });
  }
  return {
    id,
    player: s.player,
    count: Number(s.count),
    paid: s.paid,
    version: Number(s.version),
    requestId: s.requestId,
    requestBlock: BigInt(s.requestBlock),
    deadline,
    state,
    word: r.state === 2 ? r.word : undefined,
    pulls,
  };
}

let windowCache: { pool: string; value: number } | null = null;
async function revealWindowOf(client: PublicClient, dep: PoolDeployment) {
  if (windowCache?.pool === dep.pool) return windowCache.value;
  const value = Number(await client.readContract({ address: dep.random, abi: inkSpinRandomAbi, functionName: "revealWindow" }));
  windowCache = { pool: dep.pool, value };
  return value;
}

export async function readPlayer(client: PublicClient, dep: PoolDeployment, address: Address, blockNumber: bigint, limit = 12): Promise<PlayerState> {
  const P = { address: dep.pool, abi: inkSpinPoolAbi } as const;
  const [ids, refundable, ethBalance] = await Promise.all([
    client.readContract({ ...P, functionName: "spinsOf", args: [address] }) as Promise<bigint[]>,
    client.readContract({ ...P, functionName: "refundable", args: [address] }) as Promise<bigint>,
    client.getBalance({ address }),
  ]);
  const recent = ids.slice(-limit).reverse();
  const spins = await Promise.all(recent.map((id) => spinView(client, dep, Number(id), blockNumber)));
  return { address, ethBalance, refundable, spins };
}

/** The latest spins by anyone, newest first. */
export async function readRecent(client: PublicClient, dep: PoolDeployment, spinCount: number, blockNumber: bigint, limit = 10): Promise<SpinView[]> {
  const ids: number[] = [];
  for (let id = spinCount; id >= 1 && ids.length < limit; id--) ids.push(id);
  return Promise.all(ids.map((id) => spinView(client, dep, id, blockNumber)));
}

export async function tokenBalance(client: PublicClient, token: Address, holder: Address) {
  return (await client.readContract({ address: token, abi: mockErc20Abi, functionName: "balanceOf", args: [holder] })) as bigint;
}
