import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createPublicClient, createWalletClient, type Hex, http, keccak256, type PublicClient, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { deploymentSchema } from "@/lib/chain/deployment";
import { ANVIL_KEYS, LOCAL_CHAIN_ID, LOCAL_ENTROPY_SEED, LOCAL_ROLES } from "@/lib/chain/local-keys";
import { CHAIN_IDS, CHAINS, RPC_URLS } from "@/lib/chain/networks";
import { advanceDraw } from "@/lib/server/reveal";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Advances the machine's pending draw by one public step: reveal the next hash-chain value once
 * the block after the request exists (the reveal also pins that block's hash), or finalize a
 * delivered word. Every step is permissionless and deterministic; the caller chooses nothing.
 * Players' browsers call this while a draw is pending, so no separate revealer must stay online.
 *
 * Server-only configuration for Ink (never NEXT_PUBLIC, never committed):
 *   INKSPIN_ENTROPY_SECRET   the hash-chain secret from `npm run randomness:commit`
 *   INKSPIN_REVEALER_KEY     key that pays gas (falls back to INKSPIN_ELIGIBILITY_SIGNER_KEY)
 */
const ENABLED: Record<string, boolean> = {
  local: process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "1",
  sepolia: process.env.NEXT_PUBLIC_ENABLE_SEPOLIA === "1",
  ink: process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1",
};

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 60;
}

const reply = (state: string, extra: Record<string, unknown> = {}, status = 200) => NextResponse.json({ state, ...extra }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const network = new URL(req.url).searchParams.get("network") ?? "";
  if (!(network in CHAIN_IDS) || !ENABLED[network]) return reply("disabled", {}, 404);
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return reply("bad-origin", {}, 403);
  if (limited((req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim())) return reply("busy", {}, 429);

  let dep;
  try {
    dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", `${network}.json`), "utf8")));
  } catch {
    return reply("no-deployment", {}, 404);
  }
  const net = network as keyof typeof CHAIN_IDS;
  if (dep.chainId !== CHAIN_IDS[net] || dep.network !== net) return reply("manifest-mismatch", {}, 409);

  let secret: Hex | undefined;
  let key: Hex | undefined;
  if (net === "local") {
    secret = keccak256(stringToHex(LOCAL_ENTROPY_SEED));
    key = ANVIL_KEYS[LOCAL_ROLES.fulfiller];
  } else {
    secret = process.env.INKSPIN_ENTROPY_SECRET as Hex | undefined;
    key = (process.env.INKSPIN_REVEALER_KEY ?? process.env.INKSPIN_ELIGIBILITY_SIGNER_KEY) as Hex | undefined;
  }
  if (!secret || !key) return reply("not-configured", {}, 503);

  const rpc = net === "local" ? (dep.rpcUrl ?? RPC_URLS.local[0]) : RPC_URLS[net][0];
  const chain = CHAINS[net];
  const pub = createPublicClient({ chain, transport: http(rpc, { timeout: 8000 }), pollingInterval: 400 }) as PublicClient;
  const wallet = createWalletClient({ chain, transport: http(rpc, { timeout: 8000 }), account: privateKeyToAccount(key) });
  try {
    if ((await pub.getChainId()) !== dep.chainId) return reply("wrong-chain", {}, 409);
    if (net === "local" && dep.chainId !== LOCAL_CHAIN_ID) return reply("wrong-chain", {}, 409);
    const r = await advanceDraw({ pub, wallet, machine: dep.machine, provider: dep.provider, machineCodeHash: dep.bytecodeHashes.machine, secret });
    return reply(r.state, { drawId: r.drawId, tx: r.tx });
  } catch (e) {
    // Usually another caller completed this step first. The next call sees the new state.
    return reply("retry", { message: (e instanceof Error ? e.message : String(e)).split("\n")[0].slice(0, 160) });
  }
}
