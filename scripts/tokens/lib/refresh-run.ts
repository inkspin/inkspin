import type { Fetcher, FetchResult } from "./http";
import { safeJson } from "./http";
import {
  GT_MAX_PAGE,
  GT_PAGE_SIZE,
  PROVIDER_DOCS,
  dsTokenPairsUrl,
  gtPoolsUrl,
  parseDsPairs,
  parseGtPools,
  type NormalisedPool,
  type ProviderId,
} from "./providers";
import {
  DEFAULT_FILTERS,
  DEFAULT_PROVIDER_PRIORITY,
  aggregateTokens,
  buildProposal,
  dedupePools,
  rankTokens,
  type Proposal,
  type RankedToken,
  type ReviewFilters,
} from "./ranking";
import { NATIVE_ETH_PLACEHOLDERS, SEED_EDITION_ID, SEED_ROWS, INK_CHAIN_ID, explorerTokenUrl, codexAddressUrl } from "./seed";

export interface RefreshOptions {
  fetcher: Fetcher;
  filters?: Partial<ReviewFilters>;
  /** Wall-clock time of the run. */
  now?: Date;
  /** GeckoTerminal top-pool pages to read (1..10). */
  gtPages?: number;
  /** How many of the highest-volume non-seed tokens get a per-token DEX Screener pool lookup. */
  enrichTop?: number;
  providerPriority?: ProviderId[];
  /** Offline fixture metadata, shown in the report header. */
  fixtures?: { synthetic: boolean; capturedAt: string; note: string };
  log?: (msg: string) => void;
}

export interface RequestLog {
  provider: ProviderId;
  url: string;
  purpose: string;
  ok: boolean;
  origin: FetchResult["origin"] | null;
  fetchedAt: string | null;
  stale: boolean;
  items: number;
  usablePools: number;
  skipped: string[];
  error: string | null;
}

export interface RefreshReport {
  kind: "inkspin.tokens-refresh";
  version: 1;
  generatedAt: string;
  /** Latest provider timestamp among the data used. Ages are measured against this. */
  dataAsOf: string | null;
  mode: "online" | "offline";
  fixtures: RefreshOptions["fixtures"] | null;
  chainId: number;
  seedEdition: string;
  automaticRotation: false;
  universe: { label: "sampled universe" | "full provider feed" | "no data"; reasons: string[] };
  stale: boolean;
  sources: { provider: ProviderId; name: string; docs: string; requests: number; failed: number; pools: number }[];
  requests: RequestLog[];
  filters: ReviewFilters;
  method: string[];
  pools: { total: number; byProvider: Record<string, number>; duplicatesDropped: { id: string; kept: ProviderId; dropped: ProviderId }[] };
  ranking: RankedToken[];
  notRanked: { address: string; symbol: string; reason: string; volume24hUsd: number }[];
  proposal: Proposal;
  disclaimers: string[];
}

export async function runRefresh(opts: RefreshOptions): Promise<RefreshReport> {
  const log = opts.log ?? (() => {});
  const now = opts.now ?? new Date();
  const filters: ReviewFilters = { ...DEFAULT_FILTERS, ...(opts.filters ?? {}) };
  const gtPages = Math.max(1, Math.min(GT_MAX_PAGE, Math.floor(opts.gtPages ?? GT_MAX_PAGE)));
  const enrichTop = Math.max(0, Math.floor(opts.enrichTop ?? 20));
  const requests: RequestLog[] = [];
  const reasons: string[] = [];
  const allPools: NormalisedPool[] = [];

  const record = (provider: ProviderId, purpose: string, res: FetchResult, parse: (body: unknown, at: string, stale: boolean) => { pools: NormalisedPool[]; items: number; skipped: string[] }) => {
    const entry: RequestLog = {
      provider, url: res.url, purpose, ok: false, origin: res.origin ?? null, fetchedAt: res.fetchedAt ?? null,
      stale: res.origin === "stale-cache", items: 0, usablePools: 0, skipped: [], error: res.error ?? null,
    };
    requests.push(entry);
    if (!res.ok || res.fetchedAt === undefined) return entry;
    const body = safeJson(res.text);
    if (body === undefined) {
      entry.error = "response was not JSON";
      return entry;
    }
    try {
      const out = parse(body, res.fetchedAt, entry.stale);
      entry.ok = true;
      entry.items = out.items;
      entry.usablePools = out.pools.length;
      entry.skipped = out.skipped;
      allPools.push(...out.pools);
    } catch (e) {
      entry.error = e instanceof Error ? e.message : String(e);
    }
    return entry;
  };

  // 1. GeckoTerminal: Ink pools by trailing-24h volume, page by page.
  let gtExhausted = false;
  for (let page = 1; page <= gtPages; page++) {
    log(`geckoterminal: top pools page ${page}/${gtPages}`);
    const entry = record("geckoterminal", `Ink pools sorted by 24h volume, page ${page}`, await opts.fetcher.get(gtPoolsUrl(page)), parseGtPools);
    if (!entry.ok) {
      reasons.push(`GeckoTerminal page ${page} failed (${entry.error}); later pages were not requested`);
      break;
    }
    if (entry.items < GT_PAGE_SIZE) {
      gtExhausted = true;
      break;
    }
  }
  if (!gtExhausted && !reasons.length) {
    reasons.push(
      gtPages >= GT_MAX_PAGE
        ? `GeckoTerminal keyless access is capped at ${GT_MAX_PAGE} pages x ${GT_PAGE_SIZE} pools; pools below that cut are not observed`
        : `only ${gtPages} GeckoTerminal page(s) were requested`,
    );
  }

  // 2. DEX Screener: every pool of the seed tokens and of the highest-volume other candidates.
  const firstPass = rankTokens(aggregateTokens(dedupePools(allPools, opts.providerPriority).pools, now.getTime()), {
    filters, reserved: {}, nonErc20: NATIVE_ETH_PLACEHOLDERS,
  }).ranked;
  const seedAddrs = SEED_ROWS.map((r) => r.address);
  const enrich = [...seedAddrs];
  for (const t of firstPass) {
    if (enrich.length >= seedAddrs.length + enrichTop) break;
    if (!enrich.includes(t.address)) enrich.push(t.address);
  }
  let dsFailed = 0;
  for (const [i, address] of enrich.entries()) {
    log(`dexscreener: pools of ${address} (${i + 1}/${enrich.length})`);
    const entry = record("dexscreener", `all Ink pools of token ${address}`, await opts.fetcher.get(dsTokenPairsUrl(address)), parseDsPairs);
    if (!entry.ok) dsFailed++;
  }
  if (dsFailed > 0) reasons.push(`${dsFailed} of ${enrich.length} DEX Screener per-token lookups failed; those tokens may be missing pools`);
  if (firstPass.length > enrichTop) {
    reasons.push(`per-token pool lookups cover the ${seedAddrs.length} seed rows and the top ${enrichTop} other tokens only; lower-ranked tokens are represented solely by pools in the GeckoTerminal sample`);
  }
  const stale = requests.some((r) => r.stale);
  if (stale) reasons.push("at least one response was served from a stale cache because the provider could not be reached");

  // 3. One provider per pool id, then aggregate and rank.
  const deduped = dedupePools(allPools, opts.providerPriority ?? DEFAULT_PROVIDER_PRIORITY);
  const okTimes = requests.filter((r) => r.ok && r.fetchedAt).map((r) => Date.parse(r.fetchedAt!));
  const dataAsOfMs = okTimes.length ? Math.max(...okTimes) : null;
  const reserved = Object.fromEntries(SEED_ROWS.filter((r) => r.group === "major").map((r) => [r.address, r.symbol]));
  const result = rankTokens(aggregateTokens(deduped.pools, dataAsOfMs ?? now.getTime()), { filters, reserved, nonErc20: NATIVE_ETH_PLACEHOLDERS });
  const proposal = buildProposal(result, SEED_ROWS.map((r) => ({ symbol: r.symbol, name: r.name, address: r.address, group: r.group, tier: r.tier })), filters);

  const byProvider: Record<string, number> = {};
  for (const p of deduped.pools) byProvider[p.provider] = (byProvider[p.provider] ?? 0) + 1;
  const sources = (["geckoterminal", "dexscreener"] as ProviderId[]).map((provider) => {
    const rs = requests.filter((r) => r.provider === provider);
    return { provider, name: PROVIDER_DOCS[provider].name, docs: PROVIDER_DOCS[provider].docs, requests: rs.length, failed: rs.filter((r) => !r.ok).length, pools: byProvider[provider] ?? 0 };
  });

  return {
    kind: "inkspin.tokens-refresh",
    version: 1,
    generatedAt: now.toISOString(),
    dataAsOf: dataAsOfMs ? new Date(dataAsOfMs).toISOString() : null,
    mode: opts.fetcher.mode,
    fixtures: opts.fixtures ?? null,
    chainId: INK_CHAIN_ID,
    seedEdition: SEED_EDITION_ID,
    automaticRotation: false,
    universe: {
      label: deduped.pools.length === 0 ? "no data" : reasons.length ? "sampled universe" : "full provider feed",
      reasons,
    },
    stale,
    sources,
    requests,
    filters,
    method: [
      "Rank = trailing-24h USD DEX volume on Ink, summed over the distinct pools a token appears in, as base OR quote (a pool's volume counts in full for each of its two tokens).",
      "Tiebreaker = aggregate USD liquidity of those pools (provider-reported total pool value, both sides), then address.",
      "Each pool id is taken from exactly one provider (priority: GeckoTerminal, then DEX Screener). Provider token-level totals are never added to pool sums.",
      "History = age of the oldest observed pool. It is a proxy for trading history, not contract age.",
      "Provenance = provider listing metadata (CoinGecko coin id, project website/socials) or an operator-supplied reference. It is a hint that a project is identifiable, not proof of who controls the contract.",
      "Transfer tests are NOT part of this report. Run tokens:verify --fork for every proposed address.",
    ],
    pools: { total: deduped.pools.length, byProvider, duplicatesDropped: deduped.duplicates },
    ranking: result.ranked,
    notRanked: result.notRanked,
    proposal,
    disclaimers: [
      "This report is a proposal for operator review. Nothing is rotated, substituted or reweighted automatically.",
      "The review filters do not establish that any token is safe, legitimate or endorsed.",
      "Rankings describe one observation window of a sampled set of pools, not a permanent top ten.",
      "All market figures are copied from the named providers; none are estimated or invented.",
    ],
  };
}

// ------------------------------------------------------------------ markdown

const usdFmt = (n: number | null | undefined) =>
  n === null || n === undefined ? "n/a" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const days = (n: number | null | undefined) => (n === null || n === undefined ? "n/a" : n >= 10 ? `${n.toFixed(0)} d` : `${n.toFixed(1)} d`);
const cell = (s: string) => s.replace(/\|/g, "/").replace(/\n/g, " ");
const short = (id: string) => (id.length > 42 ? `${id.slice(0, 10)}…${id.slice(-6)}` : id);

export function renderRefreshMarkdown(r: RefreshReport): string {
  const L: string[] = [];
  L.push(`# InkSpin token refresh — ${r.generatedAt.slice(0, 10)}`, "");
  L.push("> **Proposal only.** Read-only report for operator review. Nothing is rotated automatically. These filters do not establish safety.", "");
  if (r.mode === "offline") {
    L.push(`> **OFFLINE RUN** from saved fixtures${r.fixtures ? ` (${r.fixtures.synthetic ? "SYNTHETIC, hand-made" : "real captured responses, trimmed"}; captured ${r.fixtures.capturedAt})` : ""}. Figures are not current.`, "");
  }
  if (r.stale) L.push("> **STALE DATA**: at least one provider response came from a stale cache.", "");
  L.push(`- Generated: ${r.generatedAt}`, `- Data as of: ${r.dataAsOf ?? "no data"}`, `- Chain: Ink (${r.chainId}) · seed edition \`${r.seedEdition}\``);
  L.push(`- Universe: **${r.universe.label}**`);
  for (const reason of r.universe.reasons) L.push(`  - ${reason}`);
  L.push(`- Pools used: ${r.pools.total} (${Object.entries(r.pools.byProvider).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}); duplicate pool reports dropped: ${r.pools.duplicatesDropped.length}`);
  L.push(`- Tokens ranked: ${r.ranking.length}; eligible as community assets: ${r.ranking.filter((t) => t.eligible).length}`, "");

  L.push("## Sources", "", "| Provider | Docs | Requests | Failed | Pools kept |", "| --- | --- | ---: | ---: | ---: |");
  for (const s of r.sources) L.push(`| ${s.name} | ${s.docs} | ${s.requests} | ${s.failed} | ${s.pools} |`);
  L.push("");

  const f = r.filters;
  L.push("## Review filters", "", `- History ≥ ${f.minHistoryDays} days · aggregate liquidity ≥ ${usdFmt(f.minLiquidityUsd)} · 24h volume ≥ ${usdFmt(f.minVolume24hUsd)} · provenance required: ${f.requireProvenance ? "yes" : "no"}`);
  L.push(`- Heuristic flags: turnover > ${f.washTurnoverRatio}x liquidity, > ${f.washTxPerTrader} trades per trader, ≥ 50% of volume in pools under ${usdFmt(f.thinPoolUsd)}, one pool ≥ ${(f.concentrationShare * 100).toFixed(0)}% of volume. Flags ${f.excludeFlagged ? "EXCLUDE" : "do not exclude"} a token.`, "");
  for (const m of r.method) L.push(`- ${m}`);
  L.push("");

  const p = r.proposal;
  L.push(`## Proposed community assets (${p.community.length} of ${p.requiredCommunity})`, "");
  if (p.shortfallNote) L.push(`> **SHORTFALL: ${p.shortfall}.** ${p.shortfallNote}`, "");
  if (p.community.length) {
    L.push("| # | Symbol (provider) | Address | Rank | 24h volume | Liquidity | History | In seed | Flags |", "| ---: | --- | --- | ---: | ---: | ---: | ---: | --- | --- |");
    for (const c of p.community) {
      L.push(`| ${c.position} | ${cell(c.symbol)} | \`${c.address}\` | ${c.rank} | ${usdFmt(c.volume24hUsd)} | ${usdFmt(c.liquidityUsd)} | ${days(c.historyDays)} | ${c.inSeed ? `yes (${c.seedSymbol})` : "no"} | ${cell(c.flags.join("; ")) || "—"} |`);
    }
    L.push("");
  }

  L.push("## Reserved majors (added to every proposal)", "", "| Slot | Address | Observed | 24h volume | Liquidity | Provider symbol | Notes |", "| --- | --- | --- | ---: | ---: | --- | --- |");
  for (const m of p.majors) L.push(`| ${m.slot} | \`${m.address}\` | ${m.observed ? "yes" : "no"} | ${usdFmt(m.volume24hUsd)} | ${usdFmt(m.liquidityUsd)} | ${cell(m.providerSymbol ?? "n/a")} | ${cell(m.flags.join("; ")) || "—"} |`);
  L.push("");

  L.push("## Differences from the design seed", "", "| Change | Seed symbol | Provider symbol | Address | Seed # | Proposed # | Rank | 24h volume | Liquidity | History | Eligible | Reason |", "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |");
  for (const d of p.diffVsSeed) {
    L.push(`| ${d.change.toUpperCase()} | ${d.seedSymbol ?? "—"} | ${cell(d.providerSymbol ?? "—")} | \`${d.address}\` | ${d.seedPosition ?? "—"} | ${d.proposedPosition ?? "—"} | ${d.rank ?? "—"} | ${usdFmt(d.volume24hUsd)} | ${usdFmt(d.liquidityUsd)} | ${days(d.historyDays)} | ${d.eligible === null ? "n/a" : d.eligible ? "yes" : "no"} | ${cell(d.reason)} |`);
  }
  L.push("");

  L.push("## Ranking (top 40 ERC-20s in this universe)", "", "| Rank | Symbol | Address | 24h volume | Liquidity | History | Pools | Eligible | Exclusions / flags |", "| ---: | --- | --- | ---: | ---: | ---: | ---: | --- | --- |");
  for (const t of r.ranking.slice(0, 40)) {
    const notes = [...t.exclusions.map((x) => `EXCLUDED: ${x}`), ...t.flags];
    L.push(`| ${t.rank} | ${cell(t.symbol)} | \`${t.address}\` | ${usdFmt(t.volume24hUsd)} | ${usdFmt(t.liquidityUsd)} | ${days(t.historyDays)} | ${t.pools.length} | ${t.eligible ? "yes" : "no"} | ${cell(notes.join("; ")) || "—"} |`);
  }
  L.push("", `Full ranking (${r.ranking.length} tokens) with per-pool detail is in the JSON report.`, "");

  if (r.notRanked.length) {
    L.push("## Not ranked", "");
    for (const n of r.notRanked) L.push(`- \`${n.address}\` (${cell(n.symbol) || "?"}): ${n.reason}; pool volume touching it ${usdFmt(n.volume24hUsd)}`);
    L.push("");
  }

  L.push("## Pools behind the proposal", "");
  const shown = new Set([...p.community.map((c) => c.address), ...p.majors.map((m) => m.address), ...p.diffVsSeed.map((d) => d.address)]);
  for (const t of r.ranking.filter((x) => shown.has(x.address))) {
    L.push(`**${cell(t.symbol) || "?"}** \`${t.address}\` — [explorer](${explorerTokenUrl(t.address)}) · [codex](${codexAddressUrl(t.address)})`);
    for (const pool of t.pools.slice(0, 6)) {
      L.push(`- \`${short(pool.id)}\` ${pool.dex || "?"} · ${pool.side} · ${pool.provider} · vol ${usdFmt(pool.volume24hUsd)} · liq ${usdFmt(pool.liquidityUsd)} · age ${days(pool.ageDays)}`);
    }
    if (t.pools.length > 6) L.push(`- … ${t.pools.length - 6} more in JSON`);
    L.push("");
  }

  const failed = r.requests.filter((x) => !x.ok);
  if (failed.length) {
    L.push("## Failed requests", "");
    for (const x of failed) L.push(`- ${x.provider}: ${x.url} — ${cell(x.error ?? "unknown")}`);
    L.push("");
  }
  L.push("## Disclaimers", "");
  for (const d of r.disclaimers) L.push(`- ${d}`);
  L.push("");
  return L.join("\n");
}
