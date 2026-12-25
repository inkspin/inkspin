import { NextResponse } from "next/server";
import { createPublicClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { CHAINS, RPC_URLS } from "@/lib/chain/networks";
import { countryRule, describeRule, noCountriesConfigured } from "@/lib/server/eligibility";
import { poolNetwork, poolSecrets } from "@/lib/server/pool";

export const dynamic = "force-dynamic";

/**
 * Public facts about the server key the pool relies on: its address (spin signer, commitment
 * publisher, keeper), its gas balance, and the country rule. No secret is ever returned.
 */
export async function GET(req: Request) {
  const network = poolNetwork(new URL(req.url).searchParams.get("network"));
  if (!network) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const secrets = poolSecrets(network);
  const address = secrets ? privateKeyToAccount(secrets.key).address : null;
  let balance: string | null = null;
  if (address) {
    try {
      const rpc = network === "local" ? (process.env.INKSPIN_LOCAL_RPC ?? RPC_URLS.local[0]) : RPC_URLS.ink[0];
      const pub = createPublicClient({ chain: CHAINS[network], transport: http(rpc, { timeout: 6000 }) });
      balance = (await pub.getBalance({ address })).toString();
    } catch {}
  }
  const rule = countryRule();
  return NextResponse.json(
    {
      network,
      configured: Boolean(secrets),
      address,
      balance,
      countries: network === "local" ? "test accounts" : noCountriesConfigured(rule) ? "none configured" : describeRule(rule),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
