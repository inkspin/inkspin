import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Minimal JSON-RPC client abstraction so verification can be replayed from saved fixtures. */
export interface RpcClient {
  readonly label: string;
  request(method: string, params: unknown[]): Promise<unknown>;
}

export class RpcError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
    this.name = "RpcError";
  }
}

const WRITE_METHODS = /^(eth_send|eth_sign|personal_|anvil_|hardhat_|evm_|debug_set|miner_)/;

/** Read-only HTTP JSON-RPC. Refuses any state-changing method so a public endpoint can never receive a transaction. */
export function httpRpc(url: string, opts: { timeoutMs?: number; label?: string; allowWrites?: boolean } = {}): RpcClient {
  let id = 0;
  return {
    label: opts.label ?? url,
    async request(method, params) {
      if (!opts.allowWrites && WRITE_METHODS.test(method)) throw new RpcError(`refusing state-changing method ${method} on ${url}`);
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      });
      if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${url}`);
      const body = (await res.json()) as { result?: unknown; error?: { code?: number; message?: string } };
      if (body.error) throw new RpcError(String(body.error.message ?? "rpc error").slice(0, 300), body.error.code);
      return body.result;
    },
  };
}

export type RpcFixture = Record<string, { result?: unknown; error?: string }>;

const key = (method: string, params: unknown[]) => `${method}:${JSON.stringify(params)}`;

/** Wrap a client and remember every exchange (for `--save-fixtures`). Large code blobs are kept verbatim. */
export function recordingRpc(inner: RpcClient, store: RpcFixture): RpcClient {
  return {
    label: inner.label,
    async request(method, params) {
      try {
        const result = await inner.request(method, params);
        store[key(method, params)] = { result };
        return result;
      } catch (e) {
        store[key(method, params)] = { error: e instanceof Error ? e.message : String(e) };
        throw e;
      }
    },
  };
}

export function fixtureRpc(store: RpcFixture, label = "fixture"): RpcClient {
  return {
    label,
    async request(method, params) {
      const hit = store[key(method, params)];
      if (!hit) throw new RpcError(`no saved fixture for ${method} (offline)`);
      if (hit.error !== undefined) throw new RpcError(hit.error);
      return hit.result;
    },
  };
}

export function loadRpcFixture(path: string): RpcFixture {
  if (!existsSync(path)) throw new Error(`no RPC fixture at ${path}`);
  return JSON.parse(readFileSync(path, "utf8")) as RpcFixture;
}

export function saveRpcFixture(path: string, store: RpcFixture): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(store) + "\n");
}

/** Run tasks with bounded concurrency (public RPCs deserve restraint). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return out;
}
