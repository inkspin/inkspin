import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { anvil } from "viem/chains";
import { deploymentSchema } from "../../src/lib/chain/deployment";
import { ANVIL_KEYS, LOCAL_CHAIN_ID } from "../../src/lib/chain/local-keys";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const RPC = process.env.INKSPIN_LOCAL_RPC ?? "http://127.0.0.1:8545";
export const LOCAL_MANIFEST = path.join(ROOT, "deployments", "local.json");

export const publicClient = createPublicClient({ chain: anvil, transport: http(RPC), pollingInterval: 100 });

export function wallet(index: number) {
  return createWalletClient({ chain: anvil, transport: http(RPC), account: privateKeyToAccount(ANVIL_KEYS[index]) });
}

/** Local test keys are scoped to chain 31337. Refuse anything else before signing. */
export async function assertLocalChain() {
  let id: number;
  try {
    id = await publicClient.getChainId();
  } catch {
    throw new Error(`No RPC at ${RPC}. Start the local chain first: npm run chain:start`);
  }
  if (id !== LOCAL_CHAIN_ID) throw new Error(`Refusing to run: ${RPC} is chain ${id}, not ${LOCAL_CHAIN_ID}. Local test keys are never used on another chain.`);
}

export function loadLocalDeployment() {
  return deploymentSchema.parse(JSON.parse(readFileSync(LOCAL_MANIFEST, "utf8")));
}
