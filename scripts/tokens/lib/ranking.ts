import type { NormalisedPool, ProviderId } from "./providers";
import { foldSymbol } from "./symbols";

/**
 * Pure ranking maths for `tokens:refresh`. No I/O, no clock: everything is a function of its inputs.
 *
 * Volume attribution: a pool's trailing-24h USD volume is trading volume of BOTH tokens in the pool,
 * so it is attributed in full to the base token and in full to the quote token. A token's figure is
 * the sum over the distinct pools it appears in (either side). Each pool id is counted from exactly
 * one provider.
 */

export interface ReviewFilters {
  minHistoryDays: number;
  minLiquidityUsd: number;
  minVolume24hUsd: number;
  requireProvenance: boolean;
  /** Number of community assets to propose. */
  communitySlots: number;
  /** Heuristic thresholds. They flag; they do not prove anything. */
  washTurnoverRatio: number;
  washTxPerTrader: number;
  thinPoolUsd: number;
  concentrationShare: number;
  /** When true, a token with any suspicious flag is not proposed. Default false (flag only). */
  excludeFlagged: boolean;
  /** Operator-supplied lowercase addresses to leave out, with a reason. */
  excludeAddresses: Record<string, string>;
  /** Operator-supplied provenance references (lowercase address -> URL or note). */
  provenance: Record<string, string>;
}

export const DEFAULT_FILTERS: ReviewFilters = {
  minHistoryDays: 7,
  minLiquidityUsd: 10_000,
  minVolume24hUsd: 5_000,
  requireProvenance: true,
  communitySlots: 10,
  washTurnoverRatio: 25,
  washTxPerTrader: 30,
  thinPoolUsd: 5_000,
  concentrationShare: 0.9,
  excludeFlagged: false,
  excludeAddresses: {},
  provenance: {},
};

export const DEFAULT_PROVIDER_PRIORITY: ProviderId[] = ["geckoterminal", "dexscreener"];

export interface DedupeResult {
  pools: NormalisedPool[];
  /** Pool ids that were reported by more than one provider (or twice by one) and which copy was kept. */
  duplicates: { id: string; kept: ProviderId; dropped: ProviderId }[];
}

/** Keep exactly one record per pool id, preferring providers in `priority` order. */
export function dedupePools(pools: NormalisedPool[], priority: ProviderId[] = DEFAULT_PROVIDER_PRIORITY): DedupeResult {
  const rank = (p: ProviderId) => {
    const i = priority.indexOf(p);
    return i < 0 ? priority.length : i;
  };
  const byId = new Map<string, NormalisedPool>();
  const duplicates: DedupeResult["duplicates"] = [];
  for (const pool of pools) {
    const id = pool.id.toLowerCase();
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, pool);
      continue;
    }
    if (rank(pool.provider) < rank(existing.provider)) {
      duplicates.push({ id, kept: pool.provider, dropped: existing.provider });
      byId.set(id, pool);
    } else {
      duplicates.push({ id, kept: existing.provider, dropped: pool.provider });
    }
  }
  return { pools: [...byId.values()], duplicates };
}

export interface TokenPoolRef {
  id: string;
  provider: ProviderId;
  dex: string;
  side: "base" | "quote";
  pairedWith: string;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  createdAt: string | null;
  ageDays: number | null;
}

export interface TokenAggregate {
  address: string;
  /** Provider-reported labels (untrusted, sanitised). */
  symbol: string;
  name: string;
  symbolsSeen: string[];
  volume24hUsd: number;
  liquidityUsd: number;
  pools: TokenPoolRef[];
  poolsMissingVolume: number;
  poolsMissingLiquidity: number;
  oldestPoolCreatedAt: string | null;
  /** Age of the oldest observed pool in days. A proxy for trading history, not contract age. */
  historyDays: number | null;
  topPoolVolumeShare: number | null;
  provenanceHints: string[];
  maxTxPerTrader: number | null;
}

const DAY_MS = 86_400_000;

function ageDays(createdAt: string | null, nowMs: number): number | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (!Number.isFinite(t) || t > nowMs) return null;
  return (nowMs - t) / DAY_MS;
}

/** Aggregate deduplicated pools per token. `nowMs` is the data timestamp, not necessarily wall-clock. */
export function aggregateTokens(pools: NormalisedPool[], nowMs: number): TokenAggregate[] {
  const map = new Map<string, TokenAggregate & { _symbolVotes: Map<string, number>; _nameVotes: Map<string, number> }>();
  const touch = (addr: string) => {
    let t = map.get(addr);
    if (!t) {
      t = {
        address: addr,
        symbol: "",
        name: "",
        symbolsSeen: [],
        volume24hUsd: 0,
        liquidityUsd: 0,
        pools: [],
        poolsMissingVolume: 0,
        poolsMissingLiquidity: 0,
        oldestPoolCreatedAt: null,
        historyDays: null,
        topPoolVolumeShare: null,
        provenanceHints: [],
        maxTxPerTrader: null,
        _symbolVotes: new Map(),
        _nameVotes: new Map(),
      };
      map.set(addr, t);
    }
    return t;
  };

  for (const pool of pools) {
    if (pool.base.address === pool.quote.address) continue;
    for (const side of ["base", "quote"] as const) {
      const me = pool[side];
      const other = side === "base" ? pool.quote : pool.base;
      const t = touch(me.address);
      const age = ageDays(pool.createdAt, nowMs);
      t.pools.push({
        id: pool.id,
        provider: pool.provider,
        dex: pool.dex,
        side,
        pairedWith: other.address,
        volume24hUsd: pool.volume24hUsd,
        liquidityUsd: pool.liquidityUsd,
        createdAt: pool.createdAt,
        ageDays: age,
      });
      if (pool.volume24hUsd === null) t.poolsMissingVolume++;
      else t.volume24hUsd += pool.volume24hUsd;
      if (pool.liquidityUsd === null) t.poolsMissingLiquidity++;
      else t.liquidityUsd += pool.liquidityUsd;
      if (pool.createdAt && age !== null && (!t.oldestPoolCreatedAt || pool.createdAt < t.oldestPoolCreatedAt)) {
        t.oldestPoolCreatedAt = pool.createdAt;
        t.historyDays = age;
      }
      if (me.symbol) t._symbolVotes.set(me.symbol, (t._symbolVotes.get(me.symbol) ?? 0) + 1);
      if (me.name) t._nameVotes.set(me.name, (t._nameVotes.get(me.name) ?? 0) + 1);
      for (const h of me.provenanceHints) if (!t.provenanceHints.includes(h)) t.provenanceHints.push(h);
      const tx = pool.txns24h;
      if (tx && tx.uniqueTraders !== undefined && tx.uniqueTraders > 0) {
        const r = (tx.buys + tx.sells) / tx.uniqueTraders;
        if (t.maxTxPerTrader === null || r > t.maxTxPerTrader) t.maxTxPerTrader = r;
      }
    }
  }

  const top = (votes: Map<string, number>) =>
    [...votes.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? "";

  return [...map.values()].map(({ _symbolVotes, _nameVotes, ...t }) => {
    const maxPoolVol = Math.max(0, ...t.pools.map((p) => p.volume24hUsd ?? 0));
    return {
      ...t,
      symbol: top(_symbolVotes),
      name: top(_nameVotes),
      symbolsSeen: [..._symbolVotes.keys()].sort(),
      topPoolVolumeShare: t.volume24hUsd > 0 ? maxPoolVol / t.volume24hUsd : null,
      pools: [...t.pools].sort((a, b) => (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0) || (a.id < b.id ? -1 : 1)),
    };
  });
}

/** Volume descending, aggregate liquidity as tiebreaker, then address for a stable order. */
export function compareRank(a: TokenAggregate, b: TokenAggregate): number {
  return b.volume24hUsd - a.volume24hUsd || b.liquidityUsd - a.liquidityUsd || (a.address < b.address ? -1 : a.address > b.address ? 1 : 0);
}

export interface RankContext {
  filters: ReviewFilters;
  /** Lowercase address -> reserved slot label (the four majors). */
  reserved: Record<string, string>;
  /** Lowercase addresses that are not ERC-20 contracts (native ETH placeholders). */
  nonErc20: Set<string>;
}

export interface RankedToken extends TokenAggregate {
  /** Position among ERC-20s in the observed universe (1-based), before review filters. */
  rank: number;
  eligible: boolean;
  /** Reasons the token cannot be proposed as a community asset. Empty when eligible. */
  exclusions: string[];
  /** Heuristic warnings. Informational unless `excludeFlagged` is set. */
  flags: string[];
  checks: {
    history: boolean;
    liquidity: boolean;
    volume: boolean;
    provenance: boolean;
    transferTest: "not-run";
  };
  provenance: string[];
  reservedSlot?: string;
}

export interface RankResult {
  ranked: RankedToken[];
  /** Entries that are never ranked (native ETH placeholders etc.). */
  notRanked: { address: string; symbol: string; reason: string; volume24hUsd: number }[];
}

const RESERVED_FOLDS = ["USDC", "USDT0", "USDT", "WETH", "KBTC"];

export function rankTokens(tokens: TokenAggregate[], ctx: RankContext): RankResult {
  const f = ctx.filters;
  const notRanked: RankResult["notRanked"] = [];
  const erc20: TokenAggregate[] = [];
  for (const t of tokens) {
    if (ctx.nonErc20.has(t.address)) {
      notRanked.push({ address: t.address, symbol: t.symbol, reason: "native-asset placeholder, not an ERC-20 contract", volume24hUsd: t.volume24hUsd });
    } else erc20.push(t);
  }
  erc20.sort(compareRank);

  const foldCount = new Map<string, Set<string>>();
  for (const t of erc20) {
    const k = foldSymbol(t.symbol);
    if (!k) continue;
    if (!foldCount.has(k)) foldCount.set(k, new Set());
    foldCount.get(k)!.add(t.address);
  }

  const ranked = erc20.map((t, i): RankedToken => {
    const exclusions: string[] = [];
    const flags: string[] = [];
    const reservedSlot = ctx.reserved[t.address];
    const fold = foldSymbol(t.symbol);

    const history = t.historyDays !== null && t.historyDays >= f.minHistoryDays;
    const liquidity = t.liquidityUsd >= f.minLiquidityUsd;
    const volume = t.volume24hUsd >= f.minVolume24hUsd;
    const provenance = [...t.provenanceHints];
    if (f.provenance[t.address]) provenance.push(`operator:${f.provenance[t.address]}`);
    const hasProvenance = provenance.length > 0;

    if (reservedSlot) exclusions.push(`reserved major slot (${reservedSlot}) — added separately, never ranked as a community asset`);
    if (f.excludeAddresses[t.address]) exclusions.push(`operator exclusion: ${f.excludeAddresses[t.address]}`);
    if (!reservedSlot && RESERVED_FOLDS.includes(fold)) {
      exclusions.push(`symbol "${t.symbol}" reads like a reserved major but the address is not the reserved candidate (possible impersonation or bridged variant)`);
    }
    if (!history) {
      exclusions.push(
        t.historyDays === null
          ? `no pool creation time available: cannot show ${f.minHistoryDays} days of history`
          : `oldest observed pool is ${t.historyDays.toFixed(1)} days old (< ${f.minHistoryDays})`,
      );
    }
    if (!liquidity) exclusions.push(`aggregate liquidity $${t.liquidityUsd.toFixed(0)} < $${f.minLiquidityUsd}`);
    if (!volume) exclusions.push(`24h volume $${t.volume24hUsd.toFixed(0)} < $${f.minVolume24hUsd}`);
    if (f.requireProvenance && !hasProvenance) exclusions.push("no identifiable provenance (no provider listing metadata and no operator reference)");

    // --- heuristics (flags) ---
    if (t.liquidityUsd > 0 && t.volume24hUsd / t.liquidityUsd > f.washTurnoverRatio) {
      flags.push(`wash-trading heuristic: 24h volume is ${(t.volume24hUsd / t.liquidityUsd).toFixed(1)}x aggregate liquidity (> ${f.washTurnoverRatio}x)`);
    }
    if (t.maxTxPerTrader !== null && t.maxTxPerTrader > f.washTxPerTrader) {
      flags.push(`wash-trading heuristic: ${t.maxTxPerTrader.toFixed(1)} trades per unique trader in one pool (> ${f.washTxPerTrader})`);
    }
    const thinVol = t.pools.filter((p) => (p.liquidityUsd ?? 0) < f.thinPoolUsd).reduce((a, p) => a + (p.volume24hUsd ?? 0), 0);
    if (t.volume24hUsd > 0 && thinVol / t.volume24hUsd >= 0.5) {
      flags.push(`thin liquidity: ${((thinVol / t.volume24hUsd) * 100).toFixed(0)}% of volume comes from pools with < $${f.thinPoolUsd} liquidity`);
    }
    if (t.topPoolVolumeShare !== null && t.pools.length > 1 && t.topPoolVolumeShare >= f.concentrationShare) {
      flags.push(`concentration: one pool carries ${(t.topPoolVolumeShare * 100).toFixed(0)}% of observed volume`);
    }
    if (t.pools.length === 1) flags.push("concentration: only one pool observed for this token");
    const youngVol = t.pools.filter((p) => p.ageDays === null || p.ageDays < f.minHistoryDays).reduce((a, p) => a + (p.volume24hUsd ?? 0), 0);
    if (t.volume24hUsd > 0 && youngVol / t.volume24hUsd >= 0.5 && history) {
      flags.push(`recency: ${((youngVol / t.volume24hUsd) * 100).toFixed(0)}% of volume comes from pools younger than ${f.minHistoryDays} days`);
    }
    if (fold && (foldCount.get(fold)?.size ?? 0) > 1) {
      flags.push(`symbol collision: ${foldCount.get(fold)!.size} distinct contracts in this universe present as "${t.symbol}" — identify by address only`);
    }
    if (t.symbolsSeen.length > 1) flags.push(`providers disagree on symbol: ${t.symbolsSeen.join(" / ")}`);
    if (t.poolsMissingVolume > 0) flags.push(`${t.poolsMissingVolume} pool(s) had no 24h volume figure and contributed 0`);
    if (!reservedSlot && /^(USD|EUR|GBP)|USD$|BTC$|ETH$/i.test(fold)) {
      flags.push("pegged/wrapped-asset heuristic: symbol suggests a stablecoin or wrapped major rather than a community asset — operator decision");
    }
    const suspicious = flags.some((x) => x.startsWith("wash-trading") || x.startsWith("thin liquidity") || x.startsWith("concentration: one pool"));
    if (f.excludeFlagged && suspicious) exclusions.push("flagged by a suspicious-activity heuristic and --exclude-flagged is set");

    return {
      ...t,
      rank: i + 1,
      eligible: exclusions.length === 0,
      exclusions,
      flags,
      checks: { history, liquidity, volume, provenance: hasProvenance, transferTest: "not-run" },
      provenance,
      reservedSlot,
    };
  });
  return { ranked, notRanked };
}

export interface SeedRef {
  symbol: string;
  name: string;
  address: string;
  group: "community" | "major";
  tier: string;
}

export interface ProposalEntry {
  position: number;
  address: string;
  /** Provider-reported symbol (untrusted). */
  symbol: string;
  name: string;
  rank: number;
  volume24hUsd: number;
  liquidityUsd: number;
  historyDays: number | null;
  inSeed: boolean;
  seedSymbol?: string;
  flags: string[];
  poolIds: string[];
}

export interface MajorEntry {
  slot: string;
  address: string;
  observed: boolean;
  rank: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  historyDays: number | null;
  providerSymbol: string | null;
  flags: string[];
}

export interface DiffRow {
  address: string;
  seedSymbol: string | null;
  providerSymbol: string | null;
  group: "community" | "major";
  change: "keep" | "add" | "drop" | "reserved";
  seedPosition: number | null;
  proposedPosition: number | null;
  rank: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  historyDays: number | null;
  eligible: boolean | null;
  reason: string;
}

export interface Proposal {
  /** Always "proposal-only": nothing here changes a manifest or a live run. */
  status: "proposal-only";
  community: ProposalEntry[];
  majors: MajorEntry[];
  requiredCommunity: number;
  shortfall: number;
  shortfallNote: string | null;
  diffVsSeed: DiffRow[];
}

export function buildProposal(result: RankResult, seed: SeedRef[], filters: ReviewFilters): Proposal {
  const byAddr = new Map(result.ranked.map((t) => [t.address, t]));
  const seedByAddr = new Map(seed.map((s) => [s.address, s]));
  const seedCommunity = seed.filter((s) => s.group === "community");

  const community = result.ranked
    .filter((t) => t.eligible)
    .slice(0, filters.communitySlots)
    .map((t, i): ProposalEntry => ({
      position: i + 1,
      address: t.address,
      symbol: t.symbol,
      name: t.name,
      rank: t.rank,
      volume24hUsd: t.volume24hUsd,
      liquidityUsd: t.liquidityUsd,
      historyDays: t.historyDays,
      inSeed: seedByAddr.get(t.address)?.group === "community",
      seedSymbol: seedByAddr.get(t.address)?.symbol,
      flags: t.flags,
      poolIds: t.pools.map((p) => p.id),
    }));

  const majors = seed
    .filter((s) => s.group === "major")
    .map((s): MajorEntry => {
      const t = byAddr.get(s.address);
      return {
        slot: s.symbol,
        address: s.address,
        observed: !!t,
        rank: t?.rank ?? null,
        volume24hUsd: t?.volume24hUsd ?? null,
        liquidityUsd: t?.liquidityUsd ?? null,
        historyDays: t?.historyDays ?? null,
        providerSymbol: t?.symbol ?? null,
        flags: t?.flags ?? ["not observed in this universe — no market data to report"],
      };
    });

  const shortfall = Math.max(0, filters.communitySlots - community.length);
  const proposedPos = new Map(community.map((c) => [c.address, c.position]));
  const diff: DiffRow[] = [];
  const row = (address: string, change: DiffRow["change"], reason: string, group: "community" | "major"): DiffRow => {
    const t = byAddr.get(address);
    const s = seedByAddr.get(address);
    const seedPos = s ? seed.findIndex((x) => x.address === address) + 1 : null;
    return {
      address,
      seedSymbol: s?.symbol ?? null,
      providerSymbol: t?.symbol ?? null,
      group,
      change,
      seedPosition: seedPos,
      proposedPosition: proposedPos.get(address) ?? null,
      rank: t?.rank ?? null,
      volume24hUsd: t?.volume24hUsd ?? null,
      liquidityUsd: t?.liquidityUsd ?? null,
      historyDays: t?.historyDays ?? null,
      eligible: t ? t.eligible : null,
      reason,
    };
  };
  for (const s of seedCommunity) {
    const t = byAddr.get(s.address);
    if (proposedPos.has(s.address)) diff.push(row(s.address, "keep", "in seed and in the proposed top set", "community"));
    else if (!t) diff.push(row(s.address, "drop", "not observed in this universe (no pool data from any source)", "community"));
    else if (!t.eligible) diff.push(row(s.address, "drop", t.exclusions.join("; "), "community"));
    else diff.push(row(s.address, "drop", `eligible but ranked below the top ${filters.communitySlots} eligible assets`, "community"));
  }
  for (const c of community) {
    if (!c.inSeed) diff.push(row(c.address, "add", "ranked in the proposed top set, not in the design seed", "community"));
  }
  for (const m of majors) diff.push(row(m.address, "reserved", "reserved major slot, carried over unchanged", "major"));

  return {
    status: "proposal-only",
    community,
    majors,
    requiredCommunity: filters.communitySlots,
    shortfall,
    shortfallNote:
      shortfall > 0
        ? `Only ${community.length} of ${filters.communitySlots} community assets pass the review filters in this universe. Thresholds were NOT lowered. ${shortfall} slot(s) have no proposal; the demo stays playable from the design seed.`
        : null,
    diffVsSeed: diff,
  };
}
