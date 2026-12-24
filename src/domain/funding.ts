import { parseUnitsExact } from "./manifest";
import { formatUnitsExact } from "./units";

/** Funding worksheet math. Bigint only; a missing price is "unknown", never zero. */

export interface FundingInput {
  slug: string;
  symbol: string;
  address: string;
  decimals: number;
  count: number;
  /** Draft whole-unit amount per capsule, decimal string. */
  unitsPerCapsule: string;
  /** Draft whole-unit vault balance, decimal string. */
  balance: string;
  /** Optional indicative USD price per whole unit, decimal string. */
  priceUsd?: string;
  priceSource?: string;
  /** ISO timestamp of the price. */
  priceAt?: string;
}

export interface FundingRow extends FundingInput {
  valid: boolean;
  error?: string;
  perCapsuleRaw: string;
  requiredRaw: string;
  balanceRaw: string;
  shortfallRaw: string;
  surplusRaw: string;
  funded: boolean;
  /** Indicative only; null when no price was supplied. */
  requiredUsd: string | null;
  priceStale: boolean;
}

export const PRICE_STALE_MS = 60 * 60 * 1000;

export function computeFundingRow(input: FundingInput, now = Date.now()): FundingRow {
  const base = { ...input, perCapsuleRaw: "0", requiredRaw: "0", balanceRaw: "0", shortfallRaw: "0", surplusRaw: "0", funded: false, requiredUsd: null, priceStale: false };
  try {
    const per = parseUnitsExact(input.unitsPerCapsule || "0", input.decimals);
    if (per <= 0n) return { ...base, valid: false, error: "Amount per capsule must be positive" };
    const balance = parseUnitsExact(input.balance || "0", input.decimals);
    const required = BigInt(input.count) * per;
    const shortfall = required > balance ? required - balance : 0n;
    const surplus = balance > required ? balance - required : 0n;
    let requiredUsd: string | null = null;
    let priceStale = false;
    if (input.priceUsd && input.priceUsd.trim() !== "") {
      const price = parseUnitsExact(input.priceUsd, 8);
      const usd = (required * price) / 10n ** BigInt(input.decimals);
      requiredUsd = formatUnitsExact((usd / 10n ** 6n) * 1n, 2);
      priceStale = !input.priceAt || now - Date.parse(input.priceAt) > PRICE_STALE_MS;
    }
    return { ...input, valid: true, perCapsuleRaw: per.toString(), requiredRaw: required.toString(), balanceRaw: balance.toString(), shortfallRaw: shortfall.toString(), surplusRaw: surplus.toString(), funded: shortfall === 0n, requiredUsd, priceStale };
  } catch (e) {
    return { ...base, valid: false, error: e instanceof Error ? e.message : "Invalid number" };
  }
}

export function fundingCsv(rows: FundingRow[]): string {
  const head = ["symbol", "address", "decimals", "capsules", "units_per_capsule", "per_capsule_raw", "required_raw", "balance_raw", "shortfall_raw", "funded", "indicative_required_usd", "price_source", "price_at", "price_stale"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [r.symbol, r.address, r.decimals, r.count, r.unitsPerCapsule, r.perCapsuleRaw, r.requiredRaw, r.balanceRaw, r.shortfallRaw, r.funded, r.requiredUsd ?? "unknown", r.priceSource ?? "", r.priceAt ?? "", r.requiredUsd === null ? "" : r.priceStale].map(esc).join(","));
  return [head.join(","), ...lines].join("\n") + "\n";
}
