/**
 * Builds the next prize table for the live Ink pool from what is on chain now:
 *  - every current prize keeps its token, amount and tier;
 *  - weights follow POOL_SHAPE (src/lib/server/poolPlan.ts);
 *  - tokens in POOL_SHAPE that the pool doesn't have yet are added, priced from live KyberSwap
 *    quotes at the same multiple of the current spin price.
 * The price per spin is unchanged. Writes the table to the given JSON file and prints a summary.
 *   npx tsx scripts/pool/next-table.ts <out.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, formatEther, formatUnits, http } from "viem";
import { inkSpinPoolAbi } from "../../src/lib/chain/generated";
import { CHAINS, RPC_URLS } from "../../src/lib/chain/networks";
import { poolDeploymentSchema } from "../../src/lib/pool/deployment";
import { ethUsd, planSlots } from "../../src/lib/server/kyber";
import { POOL_SHAPE } from "../../src/lib/server/poolPlan";

const out = process.argv[2];
if (!out) throw new Error("usage: next-table.ts <out.json>");
const ROOT = path.resolve(import.meta.dirname, "../..");
const dep = poolDeploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments/ink-pool.json"), "utf8")));
const pub = createPublicClient({ chain: CHAINS.ink, transport: http(RPC_URLS.ink[0]) });

async function main() {
  const [current, price] = await Promise.all([
    pub.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "currentPrizes" }) as Promise<{ token: `0x${string}`; weight: bigint; rarity: number; amount: bigint }[]>,
    pub.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "price" }) as Promise<bigint>,
  ]);
  const eth = await ethUsd("0x2D270e6886d130D724215A266106e6832161EAEd");
  if (!eth) throw new Error("ETH price unavailable right now.");
  const priceUsd = Number(formatEther(price)) * eth;
  const meta = (addr: string) => dep.tokens.find((t) => t.address.toLowerCase() === addr.toLowerCase());
  const rows: { token: string; symbol: string; amount: string; weight: number; rarity: number; isNew: boolean; usd?: number; decimals: number }[] = [];
  for (const s of POOL_SHAPE) {
    const t = dep.tokens.find((x) => x.symbol === s.symbol);
    if (!t) throw new Error(`${s.symbol} is missing from deployments/ink-pool.json`);
    const have = current.find((c) => c.token.toLowerCase() === t.address.toLowerCase());
    if (have) {
      rows.push({ token: t.address, symbol: t.symbol, amount: have.amount.toString(), weight: s.weight, rarity: have.rarity, isNew: false, decimals: t.decimals });
    } else {
      const [p] = await planSlots([{ address: t.address, symbol: t.symbol, decimals: t.decimals, count: 1 }], priceUsd * s.x, eth);
      rows.push({ token: t.address, symbol: t.symbol, amount: p.amountPerCapsule, weight: s.weight, rarity: s.rarity, isNew: true, usd: p.usdPerCapsule, decimals: t.decimals });
    }
  }
  for (const c of current) if (!rows.some((r) => r.token.toLowerCase() === c.token.toLowerCase())) throw new Error(`current prize ${meta(c.token)?.symbol ?? c.token} is not in POOL_SHAPE; refusing to drop it silently`);
  writeFileSync(out, JSON.stringify({ priceWei: price.toString(), rows }, null, 2));
  const total = rows.reduce((a, r) => a + r.weight, 0);
  console.log(`Next table (price unchanged: ${formatEther(price)} ETH ≈ $${priceUsd.toFixed(2)}):`);
  for (const r of rows) console.log(`  ${r.symbol.padEnd(8)} ${formatUnits(BigInt(r.amount), r.decimals).padStart(16)}  ${["Common", "Rare", "Epic", "Legendary"][r.rarity].padEnd(9)} weight ${String(r.weight).padStart(2)} (${((r.weight / total) * 100).toFixed(0)}%)${r.isNew ? `  NEW ≈ $${r.usd!.toFixed(2)}` : ""}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
