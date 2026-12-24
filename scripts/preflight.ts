/**
 * Deployment preflight. Prints every reason a network must NOT be activated.
 *   npm run preflight -- --network ink        (always blocked until the founder supplies evidence)
 *   npm run preflight -- --network local
 * Reads deployments/<network>.json, the latest reports/tokens-verify-*.json and an optional
 * deployments/<network>.activation.json holding the operator's attestations. Read-only.
 * Exit code 0 only when nothing blocks. Passing is necessary, never sufficient.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, http, keccak256 } from "viem";
import { type ActivationInput, mainnetActivationBlockers } from "../src/lib/chain/activation";
import { type Deployment, deploymentSchema } from "../src/lib/chain/deployment";
import { mockRandomnessProviderAbi } from "../src/lib/chain/generated";

const ROOT = path.resolve(import.meta.dirname, "..");
const network = process.argv.includes("--network") ? process.argv[process.argv.indexOf("--network") + 1] : "ink";
const RPCS: Record<string, string> = { local: "http://127.0.0.1:8545", sepolia: "https://rpc-gel-sepolia.inkonchain.com", ink: "https://rpc-gel.inkonchain.com" };
const IDS: Record<string, number> = { local: 31337, sepolia: 763373, ink: 57073 };

const readJson = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);

async function main() {
  if (!(network in IDS)) throw new Error("--network must be local, sepolia or ink");
  const raw = readJson(path.join(ROOT, "deployments", `${network}.json`));
  let dep: Deployment | null = null;
  const blockers: string[] = [];
  if (raw) {
    const parsed = deploymentSchema.safeParse(raw);
    if (parsed.success) dep = parsed.data;
    else blockers.push("Deployment manifest is invalid: " + parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
  }
  let rpcChainId: number | null = null;
  let codeHash: string | null = null;
  let isMock: boolean | null = null;
  try {
    const client = createPublicClient({ transport: http(dep?.rpcUrl ?? RPCS[network], { timeout: 8000 }) });
    rpcChainId = await client.getChainId();
    if (dep) {
      const code = await client.getCode({ address: dep.machine });
      codeHash = code ? keccak256(code) : null;
      isMock = await client.readContract({ address: dep.provider, abi: mockRandomnessProviderAbi, functionName: "IS_MOCK" }).then(Boolean, () => false);
    }
  } catch {
    blockers.push("RPC unreachable: chain ID and bytecode could not be confirmed.");
  }

  if (network !== "ink") {
    if (!dep) blockers.push(`No deployments/${network}.json.`);
    if (rpcChainId !== null && rpcChainId !== IDS[network]) blockers.push(`Wrong network: RPC is chain ${rpcChainId}, expected ${IDS[network]}.`);
    if (dep && dep.chainId !== IDS[network]) blockers.push("Manifest chain ID does not match the network (contract maps are never reused across networks).");
    if (dep && codeHash && codeHash.toLowerCase() !== dep.bytecodeHashes.machine.toLowerCase()) blockers.push("Unexpected machine bytecode.");
    if (dep && dep.tokens.some((t) => !t.mock)) blockers.push("Test networks must use test assets only; the manifest contains a non-mock token.");
    console.log(dep?.providerIsMock ? "NOTE: test-only mock randomness provider (allowed here, never on mainnet)." : "");
  } else {
    const att = readJson(path.join(ROOT, "deployments", "ink.activation.json")) ?? {};
    const reports = existsSync(path.join(ROOT, "reports")) ? readdirSync(path.join(ROOT, "reports")).filter((f) => /^tokens-verify-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort() : [];
    const rep = reports.length ? readJson(path.join(ROOT, "reports", reports.at(-1)!)) : null;
    const rows: { status?: string; approval?: string; address?: string }[] = rep ? (rep.rows ?? rep.tokens ?? rep.results ?? []) : [];
    const input: ActivationInput = {
      flagEnabled: process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1",
      rpcChainId,
      deployment: dep,
      onchainMachineCodeHash: codeHash,
      providerReportsMock: isMock,
      providerVerifiedForInk: att.providerVerifiedForInk === true,
      tokenReport: rep ? { generatedAt: rep.generatedAt ?? rep.timestamp ?? "1970-01-01T00:00:00Z", allVerified: rows.length > 0 && rows.every((r) => r.status === "verified"), allApproved: rows.length > 0 && rows.every((r) => r.approval === "approved"), distinctEntries: new Set(rows.map((r) => r.address?.toLowerCase())).size } : null,
      legal: att.legal ?? null,
      eligibility: att.eligibility ?? null,
      independentReviewReference: att.independentReviewReference,
      entryPriceRaw: dep?.entry.price ?? "5000000",
      paidEntry: att.paidEntry ?? null,
      economics: att.economics ?? null,
    };
    blockers.push(...mainnetActivationBlockers(input));
  }

  if (blockers.length === 0) {
    console.log(`PREFLIGHT ${network}: no blockers found. This is necessary, not sufficient: activation still needs the founder's explicit approval and signatures.`);
    process.exit(0);
  }
  console.log(`PREFLIGHT ${network}: ACTIVATION REFUSED (${blockers.length} blocker${blockers.length === 1 ? "" : "s"})`);
  for (const b of blockers) console.log(` ✗ ${b}`);
  process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
