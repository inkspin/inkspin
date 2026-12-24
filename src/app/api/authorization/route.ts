import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createPublicClient, type Hex, http, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { deploymentSchema } from "@/lib/chain/deployment";
import { inkSpinMachineAbi } from "@/lib/chain/generated";
import { CHAIN_IDS, RPC_URLS } from "@/lib/chain/networks";
import { countryDecision, countryRule, noCountriesConfigured } from "@/lib/server/eligibility";

export const dynamic = "force-dynamic";

/**
 * Eligibility signer for Ink Sepolia / Ink mainnet. Issues a short-lived, one-use, wallet-bound
 * draw authorization (no prize or winner input) to wallets that pass the configured policy.
 *
 * Server-only configuration (never NEXT_PUBLIC, never committed):
 *   INKSPIN_ELIGIBILITY_SIGNER_KEY   key whose address equals the edition's eligibilitySigner
 *   INKSPIN_ALLOWED_COUNTRIES        "*" or comma-separated ISO codes; REQUIRED on mainnet (no default)
 *   INKSPIN_BLOCKED_COUNTRIES        ISO codes always refused, e.g. "PK"
 *   INKSPIN_ELIGIBILITY_MODE         "any" = any wallet in a permitted country (the contract still caps spins per wallet); default "list"
 * Files: deployments/<network>.json and deployments/<network>.eligible.json
 *        ({ "addresses": ["0x…"] } — the finite pre-authorised wallet list).
 *
 * This enforces only what it is configured with. Age and identity checks must happen before a
 * wallet is added to the list; a country header is a coarse signal, not KYC.
 */
const ENABLED: Record<string, boolean> = {
  sepolia: process.env.NEXT_PUBLIC_ENABLE_SEPOLIA === "1",
  ink: process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1",
};

const hits = new Map<string, { n: number; t: number }>();
function limited(key: string): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > 60_000) {
    hits.set(key, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 10;
}

const deny = (status: number, reason: string) => NextResponse.json({ eligible: false, reason }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const url = new URL(req.url);
  const network = url.searchParams.get("network") ?? "";
  const player = url.searchParams.get("player") ?? "";
  if ((network !== "sepolia" && network !== "ink") || !ENABLED[network]) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  if (!isAddress(player)) return NextResponse.json({ error: "bad address" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (limited(`${ip}:${player.toLowerCase()}`)) return deny(429, "Too many requests. Wait a minute and try again.");

  const key = process.env.INKSPIN_ELIGIBILITY_SIGNER_KEY as Hex | undefined;
  if (!key) return deny(503, "The eligibility service is not configured.");

  const rule = countryRule();
  if (network === "ink" && noCountriesConfigured(rule)) return deny(503, "No permitted countries are configured, so nobody is eligible.");
  if (!noCountriesConfigured(rule)) {
    const decision = countryDecision(rule, req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"));
    if (!decision.ok) return deny(200, decision.reason!);
  }

  let dep;
  let list: string[];
  try {
    dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", `${network}.json`), "utf8")));
    if (process.env.INKSPIN_ELIGIBILITY_MODE === "any") {
      list = [];
    } else {
      const raw = JSON.parse(await readFile(path.join(process.cwd(), "deployments", `${network}.eligible.json`), "utf8"));
      list = (raw.addresses as string[]).map((a) => a.toLowerCase());
    }
  } catch {
    return deny(503, "No deployment or eligibility list is published for this network.");
  }
  if (dep.chainId !== CHAIN_IDS[network] || dep.network !== network) return deny(409, "Deployment manifest does not match this network.");
  const signer = privateKeyToAccount(key);
  if (signer.address.toLowerCase() !== dep.eligibilitySigner.toLowerCase()) return deny(503, "The configured signer is not this edition's eligibility signer.");
  if (process.env.INKSPIN_ELIGIBILITY_MODE !== "any" && !list.includes(player.toLowerCase())) return deny(200, "This wallet is not on the eligibility list for this edition.");

  const client = createPublicClient({ transport: http(RPC_URLS[network][0], { timeout: 8000 }) });
  if ((await client.getChainId()) !== dep.chainId) return deny(409, "RPC is on the wrong network.");
  let nonce = 0n;
  for (; nonce < 256n; nonce++) {
    if (!(await client.readContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: "nonceUsed", args: [player, nonce] }))) break;
  }
  const expiry = (await client.getBlock()).timestamp + 300n;
  const signature = await signer.signTypedData({
    domain: { name: "InkSpinMachine", version: "1", chainId: dep.chainId, verifyingContract: dep.machine },
    types: { DrawAuthorization: [{ name: "player", type: "address" }, { name: "editionId", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
    primaryType: "DrawAuthorization",
    message: { player, editionId: dep.editionId, nonce, expiry },
  });
  return NextResponse.json({ eligible: true, nonce: nonce.toString(), expiry: expiry.toString(), signature }, { headers: { "Cache-Control": "no-store" } });
}
