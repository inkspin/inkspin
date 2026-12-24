import type { Engine } from "../types";
import type { ChainEngine } from "./engine";
import { verifyDrawOnChain, verifyEntropyProof } from "./replayChain";

/** /verify for chain modes: rebuild from events, recompute, and say plainly what was not proven. */
export async function verifyChainDraw(engine: Engine, id: string) {
  const chain = engine as unknown as ChainEngine;
  const dep = chain.getDeployment?.();
  const client = chain.getClient?.();
  if (!dep || !client) {
    return { kind: "unsupported" as const, headline: "No deployment is loaded for this mode", detail: "There is nothing to verify against.", proof: "Nothing was checked." };
  }
  const parts = id.split(":");
  const raw = parts.at(-1) ?? "";
  if (!/^\d+$/.test(raw)) return { kind: "missing" as const, headline: "That is not a draw identifier", detail: "Use chainId:machine:drawId, or just the draw number.", proof: "Nothing was checked." };
  if (parts.length === 3 && (Number(parts[0]) !== dep.chainId || parts[1].toLowerCase() !== dep.machine.toLowerCase())) {
    return { kind: "unsupported" as const, headline: "This draw belongs to a different deployment", detail: `It names chain ${parts[0]} and machine ${parts[1]}; the loaded manifest is chain ${dep.chainId}, ${dep.machine}.`, proof: "Nothing was checked." };
  }
  const v = await verifyDrawOnChain(client, dep.machine, BigInt(dep.deploymentBlock), BigInt(raw));
  const explorer = engine.getSnapshot().deployment?.explorer;
  const links = explorer ? Object.entries(v.txs).filter(([, h]) => h).map(([k, h]) => ({ label: `${k} transaction`, href: `${explorer}/tx/${h}` })) : [];
  let proof: string;
  let proofChecks: typeof v.checks = [];
  let proofOk = true;
  if (dep.providerIsMock) {
    proof = "NOT VERIFIED. This deployment uses a test-only mock randomness provider that produces no proof. The selection was reproduced from the delivered word, but nothing shows the word itself was fair.";
  } else if (v.settled && v.provider && v.word !== undefined && v.requestId !== undefined) {
    const pr = await verifyEntropyProof(client, v.provider, dep.machine, BigInt(dep.deploymentBlock), v.requestId, v.word);
    if (!pr.supported) {
      proof = "NOT VERIFIED HERE. " + (pr.message ?? "") + " Verify the provider's own proof with its tooling.";
    } else {
      proofChecks = pr.checks;
      proofOk = pr.ok;
      proof = pr.ok
        ? "Commit-reveal proof checked: the revealed value hashes to the operator's earlier commitment and the word mixes in the hash of the block after the request, so the operator could not choose or change this outcome. Limits: the operator could withhold a reveal (which halts the machine), and an operator colluding with the block producer could bias results. This contract has not been independently reviewed."
        : "PROOF MISMATCH. " + (pr.message ?? "The commit-reveal checks below did not all pass.");
    }
  } else {
    proof = "Nothing was checked.";
  }
  if (!v.found) return { kind: "missing" as const, headline: "Draw not found", detail: v.message ?? "", proof: "Nothing was checked." };
  if (!v.settled) return { kind: "unsupported" as const, headline: "Not settled yet", detail: v.message ?? "", proof: "Nothing was checked.", links };
  return {
    kind: v.ok && proofOk ? ("match" as const) : ("mismatch" as const),
    headline: v.ok && proofOk ? "Selection reproduced from contract events" : "The on-chain result does not match the recomputation",
    detail: `Read the Configured event and every DrawSettled event from block ${dep.deploymentBlock}, rebuilt the counts before draw ${raw}, converted the delivered word to an index and walked the slots.` + (v.txs.request ? ` Request ${v.txs.request}. Settlement ${v.txs.settle}.` : ""),
    step: { id, serial: 0, countsBefore: v.countsBefore, expectedSlot: 0, checks: [...v.checks, ...proofChecks], ok: v.ok && proofOk },
    proof,
    links,
  };
}
