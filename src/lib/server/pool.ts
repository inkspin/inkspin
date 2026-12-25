import { readFile } from "node:fs/promises";
import path from "node:path";
import { createPublicClient, createWalletClient, type Hex, http, keccak256, type PublicClient, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ANVIL_KEYS, LOCAL_ROLES } from "@/lib/chain/local-keys";
import { CHAIN_IDS, CHAINS, RPC_URLS } from "@/lib/chain/networks";
import { POOL_FILE, type PoolDeployment, poolDeploymentSchema, type PoolNetwork } from "@/lib/pool/deployment";

/** Public seed for the LOCAL test pool only (chain 31337). */
export const LOCAL_POOL_SECRET = keccak256(stringToHex("inkspin-local-pool-secret"));

export function poolNetwork(value: string | null): PoolNetwork | null {
  if (value === "ink" && process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1") return "ink";
  if (value === "local" && process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "1") return "local";
  return null;
}

/** The published pool record for `network`, validated, or null when none is published. */
export async function loadPool(network: PoolNetwork): Promise<PoolDeployment | null> {
  try {
    const raw = await readFile(path.join(process.cwd(), "deployments", POOL_FILE(network)), "utf8");
    const dep = poolDeploymentSchema.parse(JSON.parse(raw));
    if (dep.network !== network || dep.chainId !== CHAIN_IDS[network]) return null;
    return dep;
  } catch {
    return null;
  }
}

export function poolClients(dep: PoolDeployment, key: Hex) {
  const rpc = dep.network === "local" ? (dep.rpcUrl ?? RPC_URLS.local[0]) : RPC_URLS.ink[0];
  const chain = CHAINS[dep.network];
  const pub = createPublicClient({ chain, transport: http(rpc, { timeout: 10_000 }), pollingInterval: dep.network === "local" ? 200 : 500 }) as PublicClient;
  const wallet = createWalletClient({ chain, transport: http(rpc, { timeout: 10_000 }), account: privateKeyToAccount(key) });
  return { pub, wallet };
}

/** Server key (signer, committer, keeper gas) and randomness master secret for `network`. */
export function poolSecrets(network: PoolNetwork): { key: Hex; secret: Hex } | null {
  if (network === "local") return { key: ANVIL_KEYS[LOCAL_ROLES.eligibilitySigner], secret: LOCAL_POOL_SECRET };
  const key = (process.env.INKSPIN_REVEALER_KEY ?? process.env.INKSPIN_ELIGIBILITY_SIGNER_KEY) as Hex | undefined;
  const secret = process.env.INKSPIN_ENTROPY_SECRET as Hex | undefined;
  return key && secret ? { key, secret } : null;
}

/** Same-origin check and a small per-IP rate limit for the public routes. */
const hits = new Map<string, { n: number; t: number }>();
export function guard(req: Request, perMinute: number): string | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return "bad origin";
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const key = `${new URL(req.url).pathname}:${ip}`;
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > 60_000) {
    hits.set(key, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return null;
  }
  h.n += 1;
  return h.n > perMinute ? "too many requests" : null;
}
