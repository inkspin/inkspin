import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Read-only HTTP access for the token pipelines.
 *
 * - Every request has a timeout, a per-host minimum interval and a response size cap.
 * - A small on-disk cache answers repeat requests; when the network fails and a cached copy
 *   exists it is returned with `origin: "stale-cache"` so reports can label it.
 * - `FixtureFetcher` serves saved responses only and never touches the network.
 * - Bodies are returned as text. Callers must validate them (zod) — nothing here is trusted.
 */

export type FetchOrigin = "network" | "cache" | "stale-cache" | "fixture";

export interface FetchResult {
  url: string;
  ok: boolean;
  /** Raw response text when ok. */
  text?: string;
  /** ISO timestamp of when the body was actually obtained from the provider. */
  fetchedAt?: string;
  origin?: FetchOrigin;
  /** True when the body is older than the cache TTL (served because the network failed). */
  stale: boolean;
  httpStatus?: number;
  error?: string;
}

export interface Fetcher {
  readonly mode: "online" | "offline";
  get(url: string): Promise<FetchResult>;
}

export interface NetworkFetcherOptions {
  cacheDir?: string;
  /** Fresh-cache lifetime. Default 15 minutes. */
  cacheTtlMs?: number;
  timeoutMs?: number;
  /** Minimum spacing between requests per host. `default` applies to unknown hosts. */
  minIntervalMsByHost?: Record<string, number>;
  maxBytes?: number;
  userAgent?: string;
  now?: () => number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

interface CacheEntry {
  url: string;
  fetchedAt: string;
  text: string;
}

const DEFAULT_INTERVALS: Record<string, number> = {
  // Conservative: stays under 10 calls/minute for the keyless GeckoTerminal endpoint.
  "api.geckoterminal.com": 6500,
  // DEX Screener documents 60 rpm on its slowest endpoints; one request per 1.1 s stays below that.
  "api.dexscreener.com": 1100,
  default: 1500,
};

export class NetworkFetcher implements Fetcher {
  readonly mode = "online" as const;
  /** Every successful body seen in this run, for `--save-fixtures`. */
  readonly captured = new Map<string, { text: string; fetchedAt: string }>();
  private readonly lastCall = new Map<string, number>();
  private readonly opts: Required<Omit<NetworkFetcherOptions, "cacheDir">> & { cacheDir?: string };

  constructor(options: NetworkFetcherOptions = {}) {
    this.opts = {
      cacheDir: options.cacheDir,
      cacheTtlMs: options.cacheTtlMs ?? 15 * 60_000,
      timeoutMs: options.timeoutMs ?? 15_000,
      minIntervalMsByHost: { ...DEFAULT_INTERVALS, ...(options.minIntervalMsByHost ?? {}) },
      maxBytes: options.maxBytes ?? 4_000_000,
      userAgent: options.userAgent ?? "inkspin-token-pipeline/1 (read-only operator report)",
      now: options.now ?? Date.now,
      fetchImpl: options.fetchImpl ?? fetch,
      sleep: options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
    };
  }

  private cachePath(url: string): string | undefined {
    if (!this.opts.cacheDir) return undefined;
    const h = createHash("sha256").update(url).digest("hex").slice(0, 32);
    return join(this.opts.cacheDir, `${h}.json`);
  }

  private readCache(url: string): CacheEntry | undefined {
    const p = this.cachePath(url);
    if (!p || !existsSync(p)) return undefined;
    try {
      const e = JSON.parse(readFileSync(p, "utf8")) as CacheEntry;
      if (e.url !== url || typeof e.text !== "string" || Number.isNaN(Date.parse(e.fetchedAt))) return undefined;
      return e;
    } catch {
      return undefined;
    }
  }

  private writeCache(entry: CacheEntry): void {
    const p = this.cachePath(entry.url);
    if (!p) return;
    try {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, JSON.stringify(entry));
    } catch {
      /* cache is best effort */
    }
  }

  private async throttle(host: string): Promise<void> {
    const gap = this.opts.minIntervalMsByHost[host] ?? this.opts.minIntervalMsByHost.default ?? 0;
    const last = this.lastCall.get(host);
    if (last !== undefined) {
      const wait = last + gap - this.opts.now();
      if (wait > 0) await this.opts.sleep(wait);
    }
    this.lastCall.set(host, this.opts.now());
  }

  async get(url: string): Promise<FetchResult> {
    const u = new URL(url);
    if (u.protocol !== "https:") return { url, ok: false, stale: false, error: "refusing non-https URL" };
    const cached = this.readCache(url);
    if (cached && this.opts.now() - Date.parse(cached.fetchedAt) < this.opts.cacheTtlMs) {
      this.captured.set(url, { text: cached.text, fetchedAt: cached.fetchedAt });
      return { url, ok: true, text: cached.text, fetchedAt: cached.fetchedAt, origin: "cache", stale: false };
    }

    let error = "unknown error";
    let httpStatus: number | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      await this.throttle(u.host);
      try {
        const res = await this.opts.fetchImpl(url, {
          method: "GET",
          headers: { accept: "application/json, text/plain;q=0.9, */*;q=0.5", "user-agent": this.opts.userAgent },
          signal: AbortSignal.timeout(this.opts.timeoutMs),
          redirect: "error",
        });
        httpStatus = res.status;
        if (res.status === 429) {
          error = "HTTP 429 (rate limited)";
          if (attempt === 2) break;
          const ra = Number(res.headers.get("retry-after"));
          await this.opts.sleep(Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 30_000 * (attempt + 1), 65_000));
          continue;
        }
        if (!res.ok) {
          error = `HTTP ${res.status}`;
          break;
        }
        const text = await res.text();
        if (text.length > this.opts.maxBytes) {
          error = `response larger than ${this.opts.maxBytes} bytes`;
          break;
        }
        const fetchedAt = new Date(this.opts.now()).toISOString();
        this.writeCache({ url, fetchedAt, text });
        this.captured.set(url, { text, fetchedAt });
        return { url, ok: true, text, fetchedAt, origin: "network", stale: false, httpStatus };
      } catch (e) {
        error = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
        break;
      }
    }
    if (cached) {
      return { url, ok: true, text: cached.text, fetchedAt: cached.fetchedAt, origin: "stale-cache", stale: true, httpStatus, error };
    }
    return { url, ok: false, stale: false, httpStatus, error };
  }
}

/** Index file format for saved HTTP fixtures. */
export interface HttpFixtureIndex {
  /** True when the bodies were written by hand instead of captured from the provider. */
  synthetic: boolean;
  capturedAt: string;
  note: string;
  entries: Record<string, { file: string; fetchedAt: string }>;
}

export class FixtureFetcher implements Fetcher {
  readonly mode = "offline" as const;
  readonly index: HttpFixtureIndex;
  constructor(private readonly dir: string) {
    const p = join(dir, "index.json");
    if (!existsSync(p)) throw new Error(`no HTTP fixture index at ${p}`);
    this.index = JSON.parse(readFileSync(p, "utf8")) as HttpFixtureIndex;
  }
  async get(url: string): Promise<FetchResult> {
    const e = this.index.entries[url];
    if (!e) return { url, ok: false, stale: false, error: "no saved fixture for this URL (offline)" };
    try {
      const text = readFileSync(join(this.dir, e.file), "utf8");
      return { url, ok: true, text, fetchedAt: e.fetchedAt, origin: "fixture", stale: true };
    } catch (err) {
      return { url, ok: false, stale: false, error: `fixture unreadable: ${String(err)}` };
    }
  }
}

/** Write captured bodies as fixtures. `trim` may shrink a body; it must not change values. */
export function saveHttpFixtures(
  dir: string,
  captured: Map<string, { text: string; fetchedAt: string }>,
  trim: (url: string, text: string) => string,
  note: string,
  merge = true,
): HttpFixtureIndex {
  mkdirSync(dir, { recursive: true });
  const indexPath = join(dir, "index.json");
  let index: HttpFixtureIndex = { synthetic: false, capturedAt: new Date().toISOString(), note, entries: {} };
  if (merge && existsSync(indexPath)) {
    const prev = JSON.parse(readFileSync(indexPath, "utf8")) as HttpFixtureIndex;
    index = { ...prev, entries: { ...prev.entries } };
  }
  let latest = 0;
  for (const [url, body] of captured) {
    const u = new URL(url);
    const ext = url.includes(".md") || !u.host.startsWith("api.") ? "txt" : "json";
    const file = `${u.host}-${createHash("sha256").update(url).digest("hex").slice(0, 12)}.${ext}`;
    writeFileSync(join(dir, file), trim(url, body.text));
    index.entries[url] = { file, fetchedAt: body.fetchedAt };
  }
  for (const e of Object.values(index.entries)) latest = Math.max(latest, Date.parse(e.fetchedAt));
  if (latest > 0) index.capturedAt = new Date(latest).toISOString();
  index.note = note;
  writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n");
  return index;
}

export function safeJson(text: string | undefined): unknown {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
