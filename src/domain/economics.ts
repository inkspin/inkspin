import { parseUnitsExact } from "./manifest";
import { formatUnitsExact } from "./units";

/**
 * Paid-entry economics. Every spin costs a fixed entry price and prizes are stocked in
 * advance, so "do we lose money?" is a question about prize COST versus entry REVENUE.
 * All math is integer micro-dollars. An unknown cost is never treated as zero.
 *
 * Two policies:
 *  - strict   : every single capsule costs at most price × (1 − margin). The house cannot be
 *               behind after any spin, in any draw order, even if the edition never sells out.
 *  - edition  : total prize cost is at most total revenue × (1 − margin). Profitable only at
 *               sell-out; until then the house can be behind by `worstCaseExposure`.
 */

export const ENTRY_PRICE_USD = "5";
/** The on-chain entry fee: 5 units of a 6-decimal USD stablecoin. */
export const ENTRY_TOKEN_DECIMALS = 6;
export const ENTRY_PRICE_RAW = parseUnitsExact(ENTRY_PRICE_USD, ENTRY_TOKEN_DECIMALS).toString();
/** Play-money balance for the demo: exactly enough for a full 200-capsule run. */
export const DEMO_STARTING_CREDITS_USD = 1000;

const MICRO = 6;

export interface EconInput {
  symbol: string;
  count: number;
  /** Operator's cost basis for ONE capsule's prize in USD, decimal string, or null if unknown. */
  costUsdPerCapsule: string | null;
}

export interface EconResult {
  priceMicro: bigint;
  capMicro: bigint;
  capsules: number;
  revenueAtSelloutMicro: bigint;
  /** Symbols with no cost basis. While non-empty nothing can be approved. */
  unknown: string[];
  totalCostMicro: bigint | null;
  /** Rows whose per-capsule cost exceeds the strict cap. */
  overCap: { symbol: string; costMicro: bigint }[];
  strictOk: boolean;
  editionOk: boolean;
  /** Largest amount the house can be behind at any point (worst draw order). 0 when strict holds. */
  worstCaseExposureMicro: bigint | null;
  worstCaseAfterDraws: number;
  profitAtSelloutMicro: bigint | null;
}

export function usd(micro: bigint): string {
  const neg = micro < 0n;
  const cents = ((neg ? -micro : micro) + 5000n) / 10000n;
  const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}$${whole}.${(cents % 100n).toString().padStart(2, "0")}`;
}

export function evaluateEconomics(rows: EconInput[], priceUsd: string = ENTRY_PRICE_USD, marginBps = 1000): EconResult {
  if (marginBps < 0 || marginBps >= 10000) throw new Error("margin must be between 0% and 100%");
  const priceMicro = parseUnitsExact(priceUsd, MICRO);
  const capMicro = (priceMicro * BigInt(10000 - marginBps)) / 10000n;
  const capsules = rows.reduce((a, r) => a + r.count, 0);
  const revenue = priceMicro * BigInt(capsules);
  const unknown: string[] = [];
  const overCap: EconResult["overCap"] = [];
  const perCapsule: bigint[] = [];
  let total = 0n;
  for (const r of rows) {
    if (r.costUsdPerCapsule === null || r.costUsdPerCapsule.trim() === "") {
      unknown.push(r.symbol);
      continue;
    }
    const c = parseUnitsExact(r.costUsdPerCapsule, MICRO);
    total += c * BigInt(r.count);
    if (c > capMicro) overCap.push({ symbol: r.symbol, costMicro: c });
    for (let i = 0; i < r.count; i++) perCapsule.push(c);
  }
  const known = unknown.length === 0;
  // Worst order for the house: the most expensive capsules come out first.
  let worst = 0n;
  let worstAt = 0;
  if (known) {
    perCapsule.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
    let paid = 0n;
    for (let k = 0; k < perCapsule.length; k++) {
      paid += perCapsule[k];
      const behind = paid - priceMicro * BigInt(k + 1);
      if (behind > worst) {
        worst = behind;
        worstAt = k + 1;
      }
    }
  }
  return {
    priceMicro,
    capMicro,
    capsules,
    revenueAtSelloutMicro: revenue,
    unknown,
    totalCostMicro: known ? total : null,
    overCap,
    strictOk: known && overCap.length === 0,
    editionOk: known && total <= (revenue * BigInt(10000 - marginBps)) / 10000n,
    worstCaseExposureMicro: known ? worst : null,
    worstCaseAfterDraws: worstAt,
    profitAtSelloutMicro: known ? revenue - total : null,
  };
}

/** USD cost of one capsule from whole units × unit price, exact to micro-dollars (rounded up). */
export function capsuleCostUsd(unitsPerCapsule: string, priceUsdPerUnit: string | undefined, decimals: number): string | null {
  if (!priceUsdPerUnit || priceUsdPerUnit.trim() === "") return null;
  try {
    const units = parseUnitsExact(unitsPerCapsule, decimals);
    const price = parseUnitsExact(priceUsdPerUnit, 12);
    const scale = 10n ** BigInt(decimals) * 10n ** 6n;
    const micro = (units * price + scale - 1n) / scale;
    return formatUnitsExact(micro, MICRO).replace(/,/g, "");
  } catch {
    return null;
  }
}
