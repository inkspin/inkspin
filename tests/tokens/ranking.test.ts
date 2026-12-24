import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, aggregateTokens, buildProposal, compareRank, dedupePools, rankTokens, type RankContext, type SeedRef } from "../../scripts/tokens/lib/ranking";
import { NOW, addr, forbidNetwork, pool } from "./helpers";

beforeAll(forbidNetwork);

const WETH = addr(0xeeee);
const ctx = (over: Partial<RankContext> = {}): RankContext => ({ filters: DEFAULT_FILTERS, reserved: { [WETH]: "WETH" }, nonErc20: new Set([addr(0)]), ...over });
const byAddr = <T extends { address: string }>(xs: T[], n: number | string) => xs.find((x) => x.address === (typeof n === "number" ? addr(n) : n))!;

describe("volume attribution", () => {
  it("credits a pool's volume to the token whether it is base or quote", () => {
    const tokens = aggregateTokens(
      [
        pool({ id: "0xp1", base: 1, quote: WETH, vol: 1000, liq: 50_000 }), // token 1 as BASE
        pool({ id: "0xp2", base: WETH, quote: 1, vol: 300, liq: 20_000 }), // token 1 as QUOTE
        pool({ id: "0xp3", base: 2, quote: 1, vol: 70, liq: 5_000 }), // two community tokens
      ],
      NOW,
    );
    const t1 = byAddr(tokens, 1);
    expect(t1.volume24hUsd).toBe(1370);
    expect(t1.liquidityUsd).toBe(75_000);
    expect(t1.pools.map((p) => p.side).sort()).toEqual(["base", "quote", "quote"]);
    expect(byAddr(tokens, 2).volume24hUsd).toBe(70);
    expect(byAddr(tokens, WETH).volume24hUsd).toBe(1300);
  });

  it("treats missing volume as missing, not as an invented number", () => {
    const t = byAddr(aggregateTokens([pool({ id: "0xp1", base: 1, quote: WETH, vol: null, liq: null }), pool({ id: "0xp2", base: 1, quote: WETH, vol: 5, liq: 9 })], NOW), 1);
    expect(t.volume24hUsd).toBe(5);
    expect(t.poolsMissingVolume).toBe(1);
    expect(t.poolsMissingLiquidity).toBe(1);
  });

  it("uses the oldest observed pool for history and ignores future timestamps", () => {
    const t = byAddr(aggregateTokens([pool({ id: "0xa", base: 1, quote: WETH, vol: 1, liq: 1, ageDays: 3 }), pool({ id: "0xb", base: 1, quote: WETH, vol: 1, liq: 1, ageDays: 40 }), pool({ id: "0xc", base: 1, quote: WETH, vol: 1, liq: 1, ageDays: -5 })], NOW), 1);
    expect(t.historyDays).toBeCloseTo(40, 5);
  });
});

describe("dedupe across providers", () => {
  it("never sums the same pool id from two providers and records which one was kept", () => {
    const gt = pool({ id: "0xAAA", base: 1, quote: WETH, vol: 1000, liq: 10_000, provider: "geckoterminal" });
    const ds = pool({ id: "0xaaa", base: 1, quote: WETH, vol: 990, liq: 9_900, provider: "dexscreener" });
    const other = pool({ id: "0xbbb", base: 1, quote: WETH, vol: 10, liq: 100, provider: "dexscreener" });
    const res = dedupePools([ds, gt, other]);
    expect(res.pools).toHaveLength(2);
    expect(res.duplicates).toEqual([{ id: "0xaaa", kept: "geckoterminal", dropped: "dexscreener" }]);
    expect(byAddr(aggregateTokens(res.pools, NOW), 1).volume24hUsd).toBe(1010);
    // priority is configurable
    expect(dedupePools([gt, ds], ["dexscreener", "geckoterminal"]).pools[0].provider).toBe("dexscreener");
  });

  it("drops a pool repeated by the same provider", () => {
    const p = pool({ id: "0x1", base: 1, quote: WETH, vol: 5, liq: 5 });
    expect(dedupePools([p, { ...p }]).pools).toHaveLength(1);
  });
});

describe("ranking order", () => {
  it("sorts by 24h volume, then aggregate liquidity, then address", () => {
    const tokens = aggregateTokens(
      [
        pool({ id: "0x1", base: 1, quote: 100, vol: 500, liq: 10_000 }),
        pool({ id: "0x2", base: 2, quote: 101, vol: 500, liq: 90_000 }),
        pool({ id: "0x3", base: 3, quote: 102, vol: 900, liq: 1 }),
        pool({ id: "0x4", base: 4, quote: 103, vol: 500, liq: 90_000 }),
      ],
      NOW,
    ).filter((t) => [1, 2, 3, 4].map(addr).includes(t.address));
    expect(tokens.sort(compareRank).map((t) => t.address)).toEqual([3, 2, 4, 1].map(addr));
  });

  it("never ranks the native-asset placeholder and never proposes a reserved major", () => {
    const res = rankTokens(aggregateTokens([pool({ id: "0x1", base: 1, quote: 0, vol: 9_000, liq: 50_000 }), pool({ id: "0x2", base: WETH, quote: 1, vol: 20_000, liq: 50_000 })], NOW), ctx());
    expect(res.notRanked.map((n) => n.address)).toEqual([addr(0)]);
    expect(res.ranked.map((t) => t.address)).not.toContain(addr(0));
    const weth = byAddr(res.ranked, WETH);
    expect(weth.eligible).toBe(false);
    expect(weth.exclusions[0]).toMatch(/reserved major slot/);
    expect(byAddr(res.ranked, 1).eligible).toBe(true);
  });
});

describe("review filters", () => {
  const one = (p: Parameters<typeof pool>[0], filters = DEFAULT_FILTERS) => byAddr(rankTokens(aggregateTokens([pool(p)], NOW), ctx({ filters })).ranked, 1);
  const ok = { id: "0x1", base: 1, quote: WETH, vol: 5_000, liq: 10_000, ageDays: 7 };

  it("accepts a token exactly on every default threshold", () => {
    expect(one(ok).eligible).toBe(true);
  });
  it("rejects under 7 days of history", () => {
    const t = one({ ...ok, ageDays: 6.9 });
    expect(t.eligible).toBe(false);
    expect(t.checks.history).toBe(false);
    expect(t.exclusions.join()).toMatch(/6\.9 days old/);
  });
  it("rejects unknown pool age rather than assuming history", () => {
    expect(one({ ...ok, ageDays: null }).exclusions.join()).toMatch(/no pool creation time/);
  });
  it("rejects under $10k aggregate liquidity", () => {
    expect(one({ ...ok, liq: 9_999 }).exclusions.join()).toMatch(/aggregate liquidity/);
  });
  it("rejects under $5k trailing-day volume", () => {
    expect(one({ ...ok, vol: 4_999 }).exclusions.join()).toMatch(/24h volume/);
  });
  it("rejects a token with no identifiable provenance, unless the operator supplies a reference", () => {
    expect(one({ ...ok, hints: [] }).exclusions.join()).toMatch(/provenance/);
    expect(one({ ...ok, hints: [] }, { ...DEFAULT_FILTERS, provenance: { [addr(1)]: "https://project.example" } }).eligible).toBe(true);
  });
  it("thresholds are configurable", () => {
    expect(one({ ...ok, vol: 100, liq: 100, ageDays: 1 }, { ...DEFAULT_FILTERS, minVolume24hUsd: 50, minLiquidityUsd: 50, minHistoryDays: 0.5 }).eligible).toBe(true);
  });
  it("honours operator exclusions", () => {
    expect(one(ok, { ...DEFAULT_FILTERS, excludeAddresses: { [addr(1)]: "issuer asked" } }).exclusions.join()).toMatch(/operator exclusion: issuer asked/);
  });
  it("excludes a reserved-major look-alike at a different address", () => {
    expect(one({ ...ok, baseSymbol: "USD₮0" }).exclusions.join()).toMatch(/reads like a reserved major/);
  });
  it("always records that the transfer test was not run here", () => {
    expect(one(ok).checks.transferTest).toBe("not-run");
  });
});

describe("heuristic flags", () => {
  const flagsOf = (pools: Parameters<typeof pool>[0][], filters = DEFAULT_FILTERS) => byAddr(rankTokens(aggregateTokens(pools.map(pool), NOW), ctx({ filters })).ranked, 1);

  it("flags extreme turnover and trades-per-trader as wash-trading heuristics", () => {
    const t = flagsOf([{ id: "0x1", base: 1, quote: WETH, vol: 900_000, liq: 12_000, txns: 5_000, traders: 10 }]);
    expect(t.flags.filter((f) => f.startsWith("wash-trading"))).toHaveLength(2);
    expect(t.eligible).toBe(true); // flags inform; they do not exclude by default
    expect(flagsOf([{ id: "0x1", base: 1, quote: WETH, vol: 900_000, liq: 12_000 }], { ...DEFAULT_FILTERS, excludeFlagged: true }).eligible).toBe(false);
  });
  it("flags volume that comes from thin pools", () => {
    const t = flagsOf([{ id: "0x1", base: 1, quote: WETH, vol: 8_000, liq: 90 }, { id: "0x2", base: 1, quote: WETH, vol: 100, liq: 40_000 }]);
    expect(t.flags.join()).toMatch(/thin liquidity: 99%/);
  });
  it("flags single-pool concentration", () => {
    expect(flagsOf([{ id: "0x1", base: 1, quote: WETH, vol: 9_500, liq: 40_000 }, { id: "0x2", base: 1, quote: WETH, vol: 500, liq: 40_000 }]).flags.join()).toMatch(/one pool carries 95%/);
    expect(flagsOf([{ id: "0x1", base: 1, quote: WETH, vol: 9_500, liq: 40_000 }]).flags.join()).toMatch(/only one pool observed/);
  });
  it("flags two contracts sharing a ticker and never merges them", () => {
    const res = rankTokens(aggregateTokens([pool({ id: "0x1", base: 1, quote: WETH, vol: 9_000, liq: 40_000, baseSymbol: "INKU" }), pool({ id: "0x2", base: 2, quote: WETH, vol: 8_000, liq: 40_000, baseSymbol: "inku" })], NOW), ctx());
    expect(byAddr(res.ranked, 1).flags.join()).toMatch(/symbol collision: 2 distinct contracts/);
    expect(byAddr(res.ranked, 2).volume24hUsd).toBe(8_000);
    expect(byAddr(res.ranked, 1).volume24hUsd).toBe(9_000);
  });
});

describe("proposal and diff", () => {
  const seed: SeedRef[] = [
    { symbol: "AAA", name: "A", address: addr(1), group: "community", tier: "common" },
    { symbol: "BBB", name: "B", address: addr(2), group: "community", tier: "common" },
    { symbol: "GONE", name: "G", address: addr(3), group: "community", tier: "rare" },
    { symbol: "WETH", name: "Wrapped Ether", address: WETH, group: "major", tier: "epic" },
  ];
  const pools = [
    pool({ id: "0x1", base: 1, quote: WETH, vol: 50_000, liq: 80_000 }),
    pool({ id: "0x2", base: 2, quote: WETH, vol: 60_000, liq: 80_000, ageDays: 2 }), // too young
    pool({ id: "0x9", base: 9, quote: WETH, vol: 70_000, liq: 80_000 }), // newcomer
  ];
  const run = (slots: number) => {
    const filters = { ...DEFAULT_FILTERS, communitySlots: slots };
    return buildProposal(rankTokens(aggregateTokens(pools, NOW), ctx({ filters })), seed, filters);
  };

  it("proposes the highest-ranked eligible assets and reports a comparable diff", () => {
    const p = run(2);
    expect(p.status).toBe("proposal-only");
    expect(p.community.map((c) => c.address)).toEqual([addr(9), addr(1)]);
    expect(p.shortfall).toBe(0);
    const change = (n: number | string) => byAddr(p.diffVsSeed, n);
    expect(change(1).change).toBe("keep");
    expect(change(2).change).toBe("drop");
    expect(change(2).reason).toMatch(/2\.0 days old/);
    expect(change(3).change).toBe("drop");
    expect(change(3).reason).toMatch(/not observed/);
    expect(change(9).change).toBe("add");
    expect(change(WETH).change).toBe("reserved");
    expect(p.majors).toHaveLength(1);
    expect(p.majors[0].observed).toBe(true);
  });

  it("reports a shortfall instead of lowering thresholds", () => {
    const p = run(10);
    expect(p.community).toHaveLength(2);
    expect(p.shortfall).toBe(8);
    expect(p.shortfallNote).toMatch(/Thresholds were NOT lowered/);
    expect(p.community.every((c) => c.address !== addr(2))).toBe(true);
  });
});
