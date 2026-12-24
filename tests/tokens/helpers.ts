import { vi } from "vitest";
import type { NormalisedPool, ProviderId } from "../../scripts/tokens/lib/providers";

/** Any accidental network use in a token test is an immediate failure. */
export function forbidNetwork(): void {
  vi.stubGlobal("fetch", () => {
    throw new Error("network access is forbidden in tests/tokens");
  });
}

export const addr = (n: number) => "0x" + n.toString(16).padStart(40, "0");
export const NOW = Date.parse("2026-12-24T00:00:00Z");
export const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

export function pool(p: {
  id: string;
  base: number | string;
  quote: number | string;
  vol: number | null;
  liq: number | null;
  ageDays?: number | null;
  provider?: ProviderId;
  baseSymbol?: string;
  quoteSymbol?: string;
  hints?: string[];
  quoteHints?: string[];
  traders?: number;
  txns?: number;
}): NormalisedPool {
  const a = (x: number | string) => (typeof x === "number" ? addr(x) : x);
  return {
    id: p.id,
    provider: p.provider ?? "geckoterminal",
    dex: "testdex",
    base: { address: a(p.base), symbol: p.baseSymbol ?? `T${p.base}`, name: `Token ${p.base}`, provenanceHints: p.hints ?? ["test:listed"] },
    quote: { address: a(p.quote), symbol: p.quoteSymbol ?? `T${p.quote}`, name: `Token ${p.quote}`, provenanceHints: p.quoteHints ?? ["test:listed"] },
    volume24hUsd: p.vol,
    liquidityUsd: p.liq,
    createdAt: p.ageDays === null ? null : daysAgo(p.ageDays ?? 100),
    txns24h: p.txns !== undefined ? { buys: p.txns, sells: 0, uniqueTraders: p.traders } : null,
    fetchedAt: new Date(NOW).toISOString(),
    stale: false,
  };
}
