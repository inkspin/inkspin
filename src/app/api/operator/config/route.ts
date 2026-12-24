import { NextResponse } from "next/server";
import { createPublicClient, type Hex, http, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainHead } from "@/domain/entropy";
import { ANVIL_KEYS, LOCAL_ENTROPY_LENGTH, LOCAL_ENTROPY_SEED, LOCAL_ROLES } from "@/lib/chain/local-keys";
import { CHAIN_IDS, CHAINS, RPC_URLS } from "@/lib/chain/networks";
import { countryRule, describeRule, noCountriesConfigured } from "@/lib/server/eligibility";
import { ethUsd } from "@/lib/server/kyber";

export const dynamic = "force-dynamic";

/**
 * Public facts the operator dashboard needs about the server side. Returns addresses and the
 * randomness commitment (both public once deployed) and whether each secret is configured.
 * It never returns a key or the secret.
 */
const ENABLED: Record<string, boolean> = {
  local: process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "1",
  sepolia: process.env.NEXT_PUBLIC_ENABLE_SEPOLIA === "1",
  ink: process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1",
};
const USDC_INK = "0x2D270e6886d130D724215A266106e6832161EAEd";

export async function GET(req: Request) {
  const network = new URL(req.url).searchParams.get("network") ?? "";
  if (!(network in CHAIN_IDS) || !ENABLED[network]) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const net = network as keyof typeof CHAIN_IDS;

  let signerKey: Hex | undefined;
  let revealerKey: Hex | undefined;
  let secret: Hex | undefined;
  let length = Number(process.env.INKSPIN_ENTROPY_LENGTH ?? 256);
  if (net === "local") {
    signerKey = ANVIL_KEYS[LOCAL_ROLES.eligibilitySigner];
    revealerKey = ANVIL_KEYS[LOCAL_ROLES.fulfiller];
    secret = keccak256(stringToHex(LOCAL_ENTROPY_SEED));
    length = LOCAL_ENTROPY_LENGTH;
  } else {
    signerKey = process.env.INKSPIN_ELIGIBILITY_SIGNER_KEY as Hex | undefined;
    revealerKey = (process.env.INKSPIN_REVEALER_KEY ?? signerKey) as Hex | undefined;
    secret = process.env.INKSPIN_ENTROPY_SECRET as Hex | undefined;
  }
  const signer = signerKey ? privateKeyToAccount(signerKey).address : null;
  const revealer = revealerKey ? privateKeyToAccount(revealerKey).address : null;

  let revealerBalance: string | null = null;
  try {
    if (revealer) {
      const pub = createPublicClient({ chain: CHAINS[net], transport: http(net === "local" ? (process.env.INKSPIN_LOCAL_RPC ?? RPC_URLS.local[0]) : RPC_URLS[net][0], { timeout: 6000 }) });
      revealerBalance = (await pub.getBalance({ address: revealer })).toString();
    }
  } catch {}

  const rule = countryRule();
  return NextResponse.json(
    {
      network: net,
      chainId: CHAIN_IDS[net],
      signer,
      revealer,
      revealerBalance,
      entropy: secret ? { head: chainHead(secret, length), length } : null,
      eligibility: { mode: process.env.INKSPIN_ELIGIBILITY_MODE === "any" ? "any" : "list", countries: net === "local" ? ["ANY"] : noCountriesConfigured(rule) ? [] : rule.all ? ["ALL"] : rule.allowed, blocked: net === "local" ? [] : rule.blocked, description: net === "local" ? "test accounts" : describeRule(rule) },
      ethUsd: net === "ink" ? await ethUsd(USDC_INK) : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
