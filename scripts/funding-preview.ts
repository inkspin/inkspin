/**
 * Funding preview for a deployment: required inventory per token (initial count × raw units),
 * live vault balance, shortfall, protected liability, entry revenue and fee budget.
 * Read-only. Optionally prints UNSIGNED fund() calldata for review.
 *   npm run funding:preview -- [--network local|sepolia|ink] [--unsigned]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, encodeFunctionData, http } from "viem";
import { formatUnitsExact } from "../src/domain/units";
import { deploymentSchema } from "../src/lib/chain/deployment";
import { inkSpinMachineAbi } from "../src/lib/chain/generated";

const network = process.argv.includes("--network") ? process.argv[process.argv.indexOf("--network") + 1] : "local";
const unsigned = process.argv.includes("--unsigned");
const RPCS: Record<string, string> = { local: "http://127.0.0.1:8545", sepolia: "https://rpc-gel-sepolia.inkonchain.com", ink: "https://rpc-gel.inkonchain.com" };

async function main() {
  const dep = deploymentSchema.parse(JSON.parse(readFileSync(path.resolve(import.meta.dirname, "..", "deployments", `${network}.json`), "utf8")));
  const client = createPublicClient({ transport: http(dep.rpcUrl ?? RPCS[network]) });
  const chainId = await client.getChainId();
  if (chainId !== dep.chainId) throw new Error(`RPC is chain ${chainId}; manifest is chain ${dep.chainId}. Refusing.`);
  const M = { address: dep.machine, abi: inkSpinMachineAbi } as const;
  const [state, remaining, fee, escrow, revenue] = await Promise.all([
    client.readContract({ ...M, functionName: "state" }),
    client.readContract({ ...M, functionName: "remainingCounts" }),
    client.readContract({ ...M, functionName: "feeBalance" }),
    client.readContract({ ...M, functionName: "escrowedEntries" }),
    client.readContract({ ...M, functionName: "revenueAvailable" }),
  ]);
  console.log(`\n${dep.campaignId} · chain ${chainId} · machine ${dep.machine} · state ${["Draft", "Open", "Closed"][state]}\n`);
  console.log(["token", "left", "per capsule", "required at open", "vault balance", "protected", "shortfall"].join(" | "));
  let short = false;
  for (const [i, t] of dep.tokens.entries()) {
    const required = BigInt(t.initialCount) * BigInt(t.amountPerCapsule);
    const [balance, prot] = await client.readContract({ ...M, functionName: "solvency", args: [t.address] });
    const need = state === 0 ? required : prot;
    const gap = need > balance ? need - balance : 0n;
    if (gap > 0n) short = true;
    const f = (v: bigint) => formatUnitsExact(v, t.decimals);
    console.log([t.symbol, `${remaining[i]}/${t.initialCount}`, f(BigInt(t.amountPerCapsule)), f(required), f(balance), f(prot), gap > 0n ? f(gap) : "funded"].join(" | "));
    if (unsigned && gap > 0n && state === 0) {
      console.log(`  UNSIGNED fund(): to ${dep.machine} data ${encodeFunctionData({ abi: inkSpinMachineAbi, functionName: "fund", args: [t.address, gap] })}`);
    }
  }
  const e = dep.entry;
  console.log(`\nEntry price: ${formatUnitsExact(e.price, e.decimals)} ${e.symbol} per spin`);
  console.log(`Entry fees escrowed (unsettled draws): ${formatUnitsExact(escrow, e.decimals)} ${e.symbol}`);
  console.log(`Revenue withdrawable by treasurer:     ${formatUnitsExact(revenue, e.decimals)} ${e.symbol}`);
  console.log(`Randomness fee budget (separate from reserves): ${formatUnitsExact(fee, 18)} ETH`);
  console.log(short ? "\nSHORTFALL: the edition cannot open / new draws are refused until every token is fully funded." : "\nEvery reward token covers its protected liability.");
  process.exit(short ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
