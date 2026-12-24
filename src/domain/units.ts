/** Bigint-only amount formatting. Balances never pass through floating point. */

export function formatUnitsExact(raw: string | bigint, decimals: number): string {
  const v = typeof raw === "bigint" ? raw : BigInt(raw);
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${wholeStr}${decimals > 0 && frac ? "." + frac : ""}`;
}

export function formatAmount(raw: string | bigint, decimals: number, symbol: string): string {
  return `${formatUnitsExact(raw, decimals)} ${symbol}`;
}

/** required = initial count × raw units per capsule */
export function requiredInventory(initialCount: number, amountPerCapsule: string | bigint): bigint {
  return BigInt(initialCount) * BigInt(amountPerCapsule);
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function serialLabel(serial: number, total = 200): string {
  return `${String(serial).padStart(3, "0")}/${total}`;
}
