import { beforeAll, describe, expect, it } from "vitest";
import { parseDsPairs, parseGtPools, sanitiseLabel, trimProviderBody, gtPoolsUrl } from "../../scripts/tokens/lib/providers";
import { compareSymbol, foldSymbol } from "../../scripts/tokens/lib/symbols";
import { forbidNetwork } from "./helpers";

beforeAll(forbidNetwork);

const T1 = "0x" + "11".repeat(20);
const T2 = "0x" + "22".repeat(20);
const gtBody = (over: Record<string, unknown> = {}) => ({
  data: [
    {
      id: `ink_0x${"ab".repeat(32)}`,
      type: "pool",
      attributes: { address: `0x${"AB".repeat(32)}`, pool_created_at: "2026-12-01T00:00:00Z", volume_usd: { h24: "123.5" }, reserve_in_usd: "1000", transactions: { h24: { buys: 3, sells: 2, unique_traders: 4 } }, ...over },
      relationships: { base_token: { data: { id: `ink_${T1}` } }, quote_token: { data: { id: `ink_${T2}` } }, dex: { data: { id: "uniswap-v4-ink" } } },
    },
    { id: "junk", type: "pool" },
  ],
  included: [{ id: `ink_${T1}`, type: "token", attributes: { address: T1, name: "One<script>", symbol: "ONE\u202e", decimals: 18, coingecko_coin_id: "one" } }],
});

describe("GeckoTerminal parsing (untrusted input)", () => {
  it("normalises a pool, keeps a 32-byte v4 pool id, and skips malformed items", () => {
    const out = parseGtPools(gtBody(), "2026-12-24T00:00:00Z", false);
    expect(out.items).toBe(2);
    expect(out.skipped).toHaveLength(1);
    const p = out.pools[0];
    expect(p.id).toBe("0x" + "ab".repeat(32));
    expect(p.base.address).toBe(T1);
    expect(p.base.symbol).toBe("ONE");
    expect(p.base.name).toBe("Onescript");
    expect(p.base.provenanceHints).toEqual(["geckoterminal:coingecko_coin_id=one"]);
    expect(p.quote.provenanceHints).toEqual([]);
    expect(p.volume24hUsd).toBe(123.5);
    expect(p.txns24h).toEqual({ buys: 3, sells: 2, uniqueTraders: 4 });
  });
  it("turns absurd or negative numbers into null instead of trusting them", () => {
    const p = parseGtPools(gtBody({ volume_usd: { h24: "NaN" }, reserve_in_usd: "-5" }), "2026-12-24T00:00:00Z", false).pools[0];
    expect(p.volume24hUsd).toBeNull();
    expect(p.liquidityUsd).toBeNull();
  });
  it("throws on a body that is not the documented shape", () => {
    expect(() => parseGtPools({ errors: [{ status: "401" }] }, "x", false)).toThrow(/documented shape/);
  });
  it("trimming a fixture keeps parsed values identical", () => {
    const trimmed = JSON.parse(trimProviderBody(gtPoolsUrl(1), JSON.stringify(gtBody())));
    expect(parseGtPools(trimmed, "t", false).pools).toEqual(parseGtPools(gtBody(), "t", false).pools);
  });
});

describe("DEX Screener parsing (untrusted input)", () => {
  const pair = (over: Record<string, unknown> = {}) => ({
    chainId: "ink", dexId: "uniswap", pairAddress: "0x" + "Cd".repeat(20),
    baseToken: { address: T1.toUpperCase().replace("0X", "0x"), name: "One", symbol: "ONE" }, quoteToken: { address: T2, name: "Two", symbol: "TWO" },
    volume: { h24: 10, h1: 1 }, liquidity: { usd: 500 }, pairCreatedAt: 1797800353000, txns: { h24: { buys: 1, sells: 1 } },
    info: { websites: [{ url: "javascript:alert(1)" }, { url: "https://one.example/path" }], socials: [{ type: "twitter", url: "https://x.com/one" }] },
    ...over,
  });
  it("lower-cases ids, attaches provenance hints to the base token only, and rejects non-https links", () => {
    const p = parseDsPairs([pair()], "t", false).pools[0];
    expect(p.id).toBe("0x" + "cd".repeat(20));
    expect(p.base.address).toBe(T1);
    expect(p.base.provenanceHints).toEqual(["dexscreener:website=one.example", "dexscreener:socials-listed"]);
    expect(p.quote.provenanceHints).toEqual([]);
  });
  it("ignores pairs from another chain and pairs with unusable addresses", () => {
    const out = parseDsPairs([pair({ chainId: "base" }), pair({ quoteToken: { address: null } }), pair({ pairAddress: "nope" }), 7], "t", false);
    expect(out.pools).toHaveLength(0);
    expect(out.skipped).toHaveLength(4);
  });
});

describe("labels and symbols", () => {
  it("strips control, bidi and table-breaking characters", () => {
    expect(sanitiseLabel("A\u0000B\u202eC|D`E<F>")).toBe("ABCDEF");
    expect(sanitiseLabel(42)).toBe("");
    expect(sanitiseLabel("x".repeat(100), 10)).toHaveLength(10);
  });
  it("separates exact, case, unicode and mismatching symbols", () => {
    expect(compareSymbol("USDT0", "USDT0")).toBe("exact");
    expect(compareSymbol("kBTC", "KBTC")).toBe("case-variant");
    expect(compareSymbol("USDT0", "USD₮0")).toBe("unicode-variant");
    expect(compareSymbol("USDC", "USDC.e")).toBe("mismatch");
    expect(compareSymbol("INKU", "INK")).toBe("mismatch");
    expect(foldSymbol("USD₮0")).toBe("USDT0");
  });
});
