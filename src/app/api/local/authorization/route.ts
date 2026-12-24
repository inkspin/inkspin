import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createPublicClient, http, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { deploymentSchema } from "@/lib/chain/deployment";
import { inkSpinMachineAbi } from "@/lib/chain/generated";
import { ANVIL_KEYS, LOCAL_CHAIN_ID, LOCAL_ROLES } from "@/lib/chain/local-keys";

export const dynamic = "force-dynamic";

/**
 * LOCAL CHAIN ONLY. Issues a short-lived, one-use, wallet-bound draw authorization for the
 * deterministic eligible test accounts. It refuses to run unless local mode is enabled and
 * the manifest is chain 31337. The authorization carries no prize or winner input.
 * A real campaign needs a separately operated signer with an explicit eligibility policy.
 */
export async function GET(req: Request) {
  if (process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN !== "1") return NextResponse.json({ error: "disabled" }, { status: 404 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "bad origin" }, { status: 403 });

  const player = new URL(req.url).searchParams.get("player") ?? "";
  if (!isAddress(player)) return NextResponse.json({ error: "bad address" }, { status: 400 });

  let dep;
  try {
    dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", "local.json"), "utf8")));
  } catch {
    return NextResponse.json({ error: "no local deployment; run npm run chain:seed" }, { status: 404 });
  }
  if (dep.chainId !== LOCAL_CHAIN_ID) return NextResponse.json({ error: "not a local deployment" }, { status: 409 });

  const eligible = LOCAL_ROLES.players.map((i) => privateKeyToAccount(ANVIL_KEYS[i]).address.toLowerCase());
  if (!eligible.includes(player.toLowerCase())) {
    return NextResponse.json({ eligible: false, reason: "This wallet is not on the local eligibility list." }, { status: 200 });
  }

  const client = createPublicClient({ transport: http(dep.rpcUrl ?? "http://127.0.0.1:8545", { timeout: 5000 }) });
  if ((await client.getChainId()) !== LOCAL_CHAIN_ID) return NextResponse.json({ error: "RPC is not chain 31337" }, { status: 409 });

  // Next unused nonce for this player (bounded scan; nonces are consumed only by successful requests).
  let nonce = 0n;
  for (; nonce < 64n; nonce++) {
    const used = await client.readContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: "nonceUsed", args: [player, nonce] });
    if (!used) break;
  }
  const block = await client.getBlock();
  const expiry = block.timestamp + 600n;
  const signer = privateKeyToAccount(ANVIL_KEYS[LOCAL_ROLES.eligibilitySigner]);
  const signature = await signer.signTypedData({
    domain: { name: "InkSpinMachine", version: "1", chainId: LOCAL_CHAIN_ID, verifyingContract: dep.machine },
    types: { DrawAuthorization: [{ name: "player", type: "address" }, { name: "editionId", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
    primaryType: "DrawAuthorization",
    message: { player, editionId: dep.editionId, nonce, expiry },
  });
  return NextResponse.json({ eligible: true, nonce: nonce.toString(), expiry: expiry.toString(), signature }, { headers: { "Cache-Control": "no-store" } });
}
