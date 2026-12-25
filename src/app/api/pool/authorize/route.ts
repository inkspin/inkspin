import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { countryDecision, countryRule, noCountriesConfigured } from "@/lib/server/eligibility";
import { guard, loadPool, poolClients, poolNetwork, poolSecrets } from "@/lib/server/pool";

export const dynamic = "force-dynamic";

const deny = (status: number, reason: string) => NextResponse.json({ eligible: false, reason }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * A five-minute, one-use, wallet-bound permission to spin, signed by the server key after the
 * country check. It carries no prize or outcome input.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const network = poolNetwork(url.searchParams.get("network"));
  const player = url.searchParams.get("player") ?? "";
  if (!network) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const g = guard(req, 20);
  if (g) return deny(g === "bad origin" ? 403 : 429, g === "bad origin" ? "Bad origin." : "Too many requests. Wait a minute and try again.");
  if (!isAddress(player)) return deny(400, "Bad wallet address.");

  if (network === "ink") {
    const rule = countryRule();
    if (noCountriesConfigured(rule)) return deny(503, "No permitted countries are configured, so nobody can spin yet.");
    const decision = countryDecision(rule, req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"));
    if (!decision.ok) return deny(200, decision.reason!);
  }

  const dep = await loadPool(network);
  if (!dep) return deny(503, "The prize pool is not published yet.");
  const secrets = poolSecrets(network);
  if (!secrets) return deny(503, "The spin service is not configured.");
  const signer = privateKeyToAccount(secrets.key);
  if (signer.address.toLowerCase() !== dep.signer.toLowerCase()) return deny(503, "The server key is not this pool's signer.");

  const { pub } = poolClients(dep, secrets.key);
  const block = await pub.getBlock();
  const expiry = block.timestamp + 300n;
  const nonce = BigInt(`0x${Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("hex")}`);
  const signature = await signer.signTypedData({
    domain: { name: "InkSpinPool", version: "1", chainId: dep.chainId, verifyingContract: dep.pool },
    types: { SpinAuthorization: [{ name: "player", type: "address" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
    primaryType: "SpinAuthorization",
    message: { player, nonce, expiry },
  });
  return NextResponse.json({ eligible: true, nonce: nonce.toString(), expiry: expiry.toString(), signature }, { headers: { "Cache-Control": "no-store" } });
}
