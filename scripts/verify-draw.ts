/**
 * Offline-capable CLI verifier: works with only an RPC endpoint, even if the web app is down.
 *   npm run verify:draw -- --draw 12                       (uses deployments/local.json)
 *   npm run verify:draw -- --network sepolia --draw 12
 *   npm run verify:draw -- --rpc URL --machine 0x… --from-block N --draw 12
 * It replays contract events and recomputes the selection. It does NOT check a provider's
 * randomness proof and says so.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, http } from "viem";
import { verifyDrawOnChain, verifyEntropyProof } from "../src/adapters/chain/replayChain";
import { deploymentSchema } from "../src/lib/chain/deployment";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const draw = arg("draw");
  if (!draw || !/^\d+$/.test(draw)) throw new Error("Usage: verify-draw --draw <id> [--network local|sepolia|ink] [--rpc URL --machine 0x… --from-block N]");
  let rpc = arg("rpc");
  let machine = arg("machine") as `0x${string}` | undefined;
  let from = arg("from-block");
  let mock: boolean | null = null;
  if (!machine) {
    const network = arg("network") ?? "local";
    const dep = deploymentSchema.parse(JSON.parse(readFileSync(path.resolve(import.meta.dirname, "..", "deployments", `${network}.json`), "utf8")));
    machine = dep.machine;
    from = dep.deploymentBlock;
    rpc ??= dep.rpcUrl ?? (network === "ink" ? "https://rpc-gel.inkonchain.com" : network === "sepolia" ? "https://rpc-gel-sepolia.inkonchain.com" : "http://127.0.0.1:8545");
    mock = dep.providerIsMock;
  }
  if (!rpc || !from) throw new Error("--rpc and --from-block are required with --machine");
  const client = createPublicClient({ transport: http(rpc) });
  console.log(`chain ${await client.getChainId()} · machine ${machine} · draw ${draw}`);
  const v = await verifyDrawOnChain(client, machine, BigInt(from), BigInt(draw));
  if (!v.found || !v.settled) {
    console.log(`NOT VERIFIED: ${v.message}`);
    process.exit(2);
  }
  console.log(`counts before draw: [${v.countsBefore.join(", ")}]`);
  for (const c of v.checks) console.log(`${c.ok ? "MATCH   " : "MISMATCH"}  ${c.label}: recomputed ${c.expected} · on chain ${c.actual}`);
  console.log(`request tx ${v.txs.request}\nword tx    ${v.txs.word}\nsettle tx  ${v.txs.settle}`);
  console.log(v.ok ? "\nSELECTION REPRODUCED." : "\nSELECTION DOES NOT MATCH.");
  let proofOk = true;
  if (mock === true) {
    console.log("Randomness proof: NOT VERIFIED (test-only mock provider, no proof exists).");
  } else {
    const pr = await verifyEntropyProof(client, v.provider!, machine, BigInt(from), v.requestId!, v.word!);
    if (!pr.supported) console.log("Randomness proof: NOT VERIFIED by this tool. " + pr.message);
    else {
      for (const c of pr.checks) console.log(`${c.ok ? "MATCH   " : "MISMATCH"}  ${c.label}`);
      proofOk = pr.ok;
      console.log(pr.ok ? "COMMIT-REVEAL PROOF CHECKED. Limits: the operator can withhold a reveal; operator + block producer collusion could bias; contract unaudited." : `PROOF MISMATCH. ${pr.message ?? ""}`);
    }
  }
  process.exit(v.ok && proofOk ? 0 : 1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(3);
});
