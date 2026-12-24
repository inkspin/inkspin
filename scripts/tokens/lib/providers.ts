import { z } from "zod";

/**
 * Provider response schemas and normalisers.
 *
 * External responses are untrusted: each body is parsed with zod (unknown keys are dropped),
 * individual malformed pools are skipped and counted, and all free-text fields are sanitised
 * before they reach a report.
 */

export type ProviderId = "geckoterminal" | "dexscreener";

export const PROVIDER_DOCS: Record<ProviderId, { name: string; docs: string; base: string }> = {
  geckoterminal: {
    name: "GeckoTerminal public API (v2)",
    docs: "https://docs.coingecko.com/ (GeckoTerminal API guide now redirects here)",
    base: "https://api.geckoterminal.com/api/v2",
  },
  dexscreener: {
    name: "DEX Screener API",
    docs: "https://docs.dexscreener.com/api/reference",
    base: "https://api.dexscreener.com",
  },
};

export const GT_NETWORK = "ink";
export const DS_CHAIN = "ink";
/** Keyless GeckoTerminal access rejects page > 10 (observed HTTP 401 with an explicit message). */
export const GT_MAX_PAGE = 10;
export const GT_PAGE_SIZE = 20;

export function gtPoolsUrl(page: number): string {
  return `https://api.geckoterminal.com/api/v2/networks/${GT_NETWORK}/pools?page=${page}&include=base_token%2Cquote_token%2Cdex&sort=h24_volume_usd_desc`;
}
export function gtPoolUrl(poolId: string): string {
  return `https://api.geckoterminal.com/api/v2/networks/${GT_NETWORK}/pools/${poolId}?include=base_token%2Cquote_token`;
}
export function gtTokensMultiUrl(addresses: string[]): string {
  return `https://api.geckoterminal.com/api/v2/networks/${GT_NETWORK}/tokens/multi/${addresses.join("%2C")}`;
}
export function dsTokenPairsUrl(address: string): string {
  return `https://api.dexscreener.com/token-pairs/v1/${DS_CHAIN}/${address}`;
}
export function dsTokensUrl(addresses: string[]): string {
  return `https://api.dexscreener.com/tokens/v1/${DS_CHAIN}/${addresses.join(",")}`;
}

export interface TokenRef {
  /** Lowercase 0x address (20 bytes). */
  address: string;
  /** Sanitised provider-reported symbol. Untrusted. */
  symbol: string;
  name: string;
  decimals?: number;
  /** Provider listing metadata that hints at provenance. A hint, not proof. */
  provenanceHints: string[];
}

export interface NormalisedPool {
  /** Lowercase pool address or (Uniswap v4) 32-byte pool id. Never a token address. */
  id: string;
  provider: ProviderId;
  dex: string;
  base: TokenRef;
  quote: TokenRef;
  volume24hUsd: number | null;
  /** Total USD value of both sides of the pool as reported by the provider. */
  liquidityUsd: number | null;
  createdAt: string | null;
  txns24h: { buys: number; sells: number; uniqueTraders?: number } | null;
  fetchedAt: string;
  stale: boolean;
}

export interface ParseOutcome {
  pools: NormalisedPool[];
  /** Raw item count in the response (before skipping malformed ones). */
  items: number;
  skipped: string[];
}

const ADDRESS_RE = /^0x[0-9a-f]{40}$/;
const POOL_ID_RE = /^0x([0-9a-f]{40}|[0-9a-f]{64})$/;

/** Strip control characters, bidi overrides and markup-ish characters from untrusted labels. */
export function sanitiseLabel(input: unknown, max = 48): string {
  if (typeof input !== "string") return "";
  const cleaned = input
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .replace(/[<>`|\\]/g, "")
    .trim();
  return [...cleaned].slice(0, max).join("");
}

function usd(input: unknown): number | null {
  if (input === null || input === undefined || input === "") return null;
  const n = typeof input === "number" ? input : typeof input === "string" ? Number(input) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function lowerAddress(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const a = input.toLowerCase();
  return ADDRESS_RE.test(a) ? a : null;
}

// ---------------------------------------------------------------- GeckoTerminal

const gtNumeric = z.union([z.string(), z.number()]).nullable().optional();

const gtPoolSchema = z.object({
  id: z.string(),
  type: z.literal("pool"),
  attributes: z.object({
    address: z.string(),
    name: z.string().optional(),
    pool_created_at: z.string().nullable().optional(),
    volume_usd: z.object({ h24: gtNumeric }).optional(),
    reserve_in_usd: gtNumeric,
    transactions: z
      .object({
        h24: z
          .object({
            buys: z.number().optional(),
            sells: z.number().optional(),
            unique_traders: z.number().optional(),
          })
          .optional(),
      })
      .optional(),
  }),
  relationships: z.object({
    base_token: z.object({ data: z.object({ id: z.string() }) }),
    quote_token: z.object({ data: z.object({ id: z.string() }) }),
    dex: z.object({ data: z.object({ id: z.string() }) }).optional(),
  }),
});

const gtTokenSchema = z.object({
  id: z.string(),
  type: z.literal("token"),
  attributes: z.object({
    address: z.string(),
    name: z.string().nullable().optional(),
    symbol: z.string().nullable().optional(),
    decimals: z.number().int().nullable().optional(),
    coingecko_coin_id: z.string().nullable().optional(),
  }),
});

const gtIncludedSchema = z.array(z.object({ id: z.string(), type: z.string() }).loose());

export const gtPoolsResponseSchema = z.object({
  data: z.array(z.unknown()),
  included: gtIncludedSchema.optional(),
});
export const gtPoolResponseSchema = z.object({
  data: z.unknown(),
  included: gtIncludedSchema.optional(),
});

export const gtTokensMultiSchema = z.object({ data: z.array(z.unknown()) });

export interface GtTokenInfo {
  address: string;
  symbol: string;
  name: string;
  decimals: number | null;
  coingeckoCoinId: string | null;
}

function gtTokenMap(included: unknown[] | undefined): Map<string, GtTokenInfo> {
  const map = new Map<string, GtTokenInfo>();
  for (const raw of included ?? []) {
    const t = gtTokenSchema.safeParse(raw);
    if (!t.success) continue;
    const address = lowerAddress(t.data.attributes.address);
    if (!address) continue;
    map.set(t.data.id, {
      address,
      symbol: sanitiseLabel(t.data.attributes.symbol, 24),
      name: sanitiseLabel(t.data.attributes.name),
      decimals: t.data.attributes.decimals ?? null,
      coingeckoCoinId: t.data.attributes.coingecko_coin_id ? sanitiseLabel(t.data.attributes.coingecko_coin_id, 64) : null,
    });
  }
  return map;
}

function gtTokenRef(id: string, tokens: Map<string, GtTokenInfo>): TokenRef | null {
  const prefix = `${GT_NETWORK}_`;
  if (!id.startsWith(prefix)) return null;
  const address = lowerAddress(id.slice(prefix.length));
  if (!address) return null;
  const info = tokens.get(id);
  const hints: string[] = [];
  if (info?.coingeckoCoinId) hints.push(`geckoterminal:coingecko_coin_id=${info.coingeckoCoinId}`);
  return {
    address,
    symbol: info?.symbol ?? "",
    name: info?.name ?? "",
    decimals: info?.decimals ?? undefined,
    provenanceHints: hints,
  };
}

function gtPool(raw: unknown, tokens: Map<string, GtTokenInfo>, fetchedAt: string, stale: boolean): NormalisedPool | string {
  const p = gtPoolSchema.safeParse(raw);
  if (!p.success) return `geckoterminal: malformed pool (${p.error.issues[0]?.path.join(".") ?? "?"})`;
  const a = p.data.attributes;
  const id = a.address.toLowerCase();
  if (!POOL_ID_RE.test(id)) return `geckoterminal: unexpected pool id "${sanitiseLabel(a.address, 80)}"`;
  if (p.data.id !== `${GT_NETWORK}_${id}`) return `geckoterminal: pool ${id} is not on network "${GT_NETWORK}"`;
  const base = gtTokenRef(p.data.relationships.base_token.data.id, tokens);
  const quote = gtTokenRef(p.data.relationships.quote_token.data.id, tokens);
  if (!base || !quote) return `geckoterminal: pool ${id} has a token outside network "${GT_NETWORK}"`;
  if (base.address === quote.address) return `geckoterminal: pool ${id} has identical base and quote`;
  const created = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN;
  const tx = a.transactions?.h24;
  return {
    id,
    provider: "geckoterminal",
    dex: sanitiseLabel(p.data.relationships.dex?.data.id ?? "", 40),
    base,
    quote,
    volume24hUsd: usd(a.volume_usd?.h24),
    liquidityUsd: usd(a.reserve_in_usd),
    createdAt: Number.isFinite(created) ? new Date(created).toISOString() : null,
    txns24h: tx ? { buys: tx.buys ?? 0, sells: tx.sells ?? 0, uniqueTraders: tx.unique_traders } : null,
    fetchedAt,
    stale,
  };
}

export function parseGtPools(body: unknown, fetchedAt: string, stale: boolean): ParseOutcome {
  const res = gtPoolsResponseSchema.safeParse(body);
  if (!res.success) throw new Error(`geckoterminal: response did not match the documented shape (${res.error.issues[0]?.message})`);
  const tokens = gtTokenMap(res.data.included);
  const pools: NormalisedPool[] = [];
  const skipped: string[] = [];
  for (const raw of res.data.data) {
    const p = gtPool(raw, tokens, fetchedAt, stale);
    if (typeof p === "string") skipped.push(p);
    else pools.push(p);
  }
  return { pools, items: res.data.data.length, skipped };
}

export function parseGtPool(body: unknown, fetchedAt: string, stale: boolean): NormalisedPool {
  const res = gtPoolResponseSchema.safeParse(body);
  if (!res.success) throw new Error("geckoterminal: pool response did not match the documented shape");
  const p = gtPool(res.data.data, gtTokenMap(res.data.included), fetchedAt, stale);
  if (typeof p === "string") throw new Error(p);
  return p;
}

export function parseGtTokensMulti(body: unknown): GtTokenInfo[] {
  const res = gtTokensMultiSchema.safeParse(body);
  if (!res.success) throw new Error("geckoterminal: tokens response did not match the documented shape");
  return [...gtTokenMap(res.data.data).values()];
}

// ---------------------------------------------------------------- DEX Screener

const dsPairSchema = z.object({
  chainId: z.string(),
  dexId: z.string().optional(),
  pairAddress: z.string(),
  baseToken: z.object({ address: z.string(), name: z.string().nullable().optional(), symbol: z.string().nullable().optional() }),
  quoteToken: z.object({
    address: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    symbol: z.string().nullable().optional(),
  }),
  txns: z.record(z.string(), z.object({ buys: z.number().optional(), sells: z.number().optional() })).optional(),
  volume: z.record(z.string(), z.number()).optional(),
  liquidity: z.object({ usd: z.number().nullable().optional() }).nullable().optional(),
  pairCreatedAt: z.number().nullable().optional(),
  info: z
    .object({
      websites: z.array(z.object({ url: z.string() })).nullable().optional(),
      socials: z.array(z.object({}).loose()).nullable().optional(),
    })
    .optional(),
});

export const dsPairsResponseSchema = z.array(z.unknown());

function safeHttpsHost(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.host.toLowerCase().slice(0, 80) : null;
  } catch {
    return null;
  }
}

export function parseDsPairs(body: unknown, fetchedAt: string, stale: boolean): ParseOutcome {
  const res = dsPairsResponseSchema.safeParse(body);
  if (!res.success) throw new Error("dexscreener: response did not match the documented shape (expected an array of pairs)");
  const pools: NormalisedPool[] = [];
  const skipped: string[] = [];
  for (const raw of res.data) {
    const p = dsPairSchema.safeParse(raw);
    if (!p.success) {
      skipped.push(`dexscreener: malformed pair (${p.error.issues[0]?.path.join(".") ?? "?"})`);
      continue;
    }
    const d = p.data;
    if (d.chainId !== DS_CHAIN) {
      skipped.push(`dexscreener: pair on chain "${sanitiseLabel(d.chainId, 20)}" ignored`);
      continue;
    }
    const id = d.pairAddress.toLowerCase();
    const baseAddr = lowerAddress(d.baseToken.address);
    const quoteAddr = lowerAddress(d.quoteToken.address);
    if (!POOL_ID_RE.test(id) || !baseAddr || !quoteAddr || baseAddr === quoteAddr) {
      skipped.push(`dexscreener: pair "${sanitiseLabel(d.pairAddress, 80)}" has an unusable id or token address`);
      continue;
    }
    // DEX Screener attaches `info` (project links) to the pair's BASE token only.
    const hints: string[] = [];
    const site = d.info?.websites?.map((w) => safeHttpsHost(w.url)).find((h) => h);
    if (site) hints.push(`dexscreener:website=${site}`);
    if ((d.info?.socials?.length ?? 0) > 0) hints.push("dexscreener:socials-listed");
    const tx = d.txns?.h24;
    pools.push({
      id,
      provider: "dexscreener",
      dex: sanitiseLabel(d.dexId ?? "", 40),
      base: { address: baseAddr, symbol: sanitiseLabel(d.baseToken.symbol, 24), name: sanitiseLabel(d.baseToken.name), provenanceHints: hints },
      quote: { address: quoteAddr, symbol: sanitiseLabel(d.quoteToken.symbol, 24), name: sanitiseLabel(d.quoteToken.name), provenanceHints: [] },
      volume24hUsd: usd(d.volume?.h24),
      liquidityUsd: usd(d.liquidity?.usd),
      createdAt: typeof d.pairCreatedAt === "number" && d.pairCreatedAt > 0 ? new Date(d.pairCreatedAt).toISOString() : null,
      txns24h: tx ? { buys: tx.buys ?? 0, sells: tx.sells ?? 0 } : null,
      fetchedAt,
      stale,
    });
  }
  return { pools, items: res.data.length, skipped };
}

/**
 * Shrink a captured body to the fields these parsers read, for saved fixtures.
 * Values are copied verbatim; only unread keys are dropped.
 */
export function trimProviderBody(url: string, text: string): string {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return text;
  }
  const u = new URL(url);
  if (u.host === "api.geckoterminal.com") {
    const b = body as { data?: unknown; included?: unknown[] };
    const trimOne = (raw: unknown): unknown => {
      const pool = gtPoolSchema.safeParse(raw);
      if (pool.success) return pool.data;
      const tok = gtTokenSchema.safeParse(raw);
      if (tok.success) return tok.data;
      const any = z.object({ id: z.string(), type: z.string() }).safeParse(raw);
      return any.success ? any.data : raw;
    };
    const data = Array.isArray(b.data) ? b.data.map(trimOne) : trimOne(b.data);
    const included = Array.isArray(b.included) ? b.included.map(trimOne).filter((x) => (x as { type?: string }).type === "token") : undefined;
    return JSON.stringify(included ? { data, included } : { data });
  }
  if (u.host === "api.dexscreener.com" && Array.isArray(body)) {
    return JSON.stringify(
      body.map((raw) => {
        const p = dsPairSchema.safeParse(raw);
        if (!p.success) return raw;
        const d = p.data;
        const pick = (o: Record<string, unknown> | undefined) => (o && "h24" in o ? { h24: o.h24 } : undefined);
        return { ...d, txns: pick(d.txns), volume: pick(d.volume) };
      }),
    );
  }
  return text;
}
