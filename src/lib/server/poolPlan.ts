import type { Address } from "viem";
import { planSlots } from "./kyber";

/**
 * Prize table shape: each prize is worth a multiple of the spin price. With these weights players
 * get back about 77% of the price on average, leaving a margin that restocks the pool and pays gas.
 */
export const POOL_SHAPE = [
  { symbol: "HKT", rarity: 0, weight: 20, x: 0.5 },
  { symbol: "SENTRY", rarity: 0, weight: 20, x: 0.5 },
  { symbol: "MIM", rarity: 0, weight: 20, x: 0.5 },
  { symbol: "BEAST", rarity: 1, weight: 25, x: 0.8 },
  { symbol: "WIRED", rarity: 2, weight: 10, x: 1.2 },
  { symbol: "QUOTRON", rarity: 3, weight: 5, x: 3 },
] as const;

export type PlannedPrize = { token: Address; symbol: string; slug: string; decimals: number; amount: string; weight: number; rarity: number; usd: number };

/** Size every prize from live executable KyberSwap prices on Ink. */
export async function planPool(tokens: { address: string; symbol: string; slug: string; decimals: number }[], priceUsd: number, ethUsd: number) {
  const rows: PlannedPrize[] = [];
  for (const s of POOL_SHAPE) {
    const t = tokens.find((x) => x.symbol === s.symbol);
    if (!t) throw new Error(`${s.symbol} is not in the token list.`);
    const [p] = await planSlots([{ address: t.address, symbol: t.symbol, decimals: t.decimals, count: 1 }], priceUsd * s.x, ethUsd);
    rows.push({ token: p.token, symbol: t.symbol, slug: t.slug, decimals: t.decimals, amount: p.amountPerCapsule, weight: s.weight, rarity: s.rarity, usd: p.usdPerCapsule });
  }
  const total = rows.reduce((a, r) => a + r.weight, 0);
  const evUsd = rows.reduce((a, r) => a + (r.weight / total) * r.usd, 0);
  const priceWei = (BigInt(Math.round((priceUsd / ethUsd) * 1e18)) / 10_000_000_000_000n) * 10_000_000_000_000n; // 0.00001 ETH steps
  return { rows, priceWei, returnToPlayer: evUsd / priceUsd, stockUsdFor5: rows.reduce((a, r) => a + r.usd * 5, 0) };
}
