import { type Address, type Hex, keccak256, type PublicClient, type WalletClient } from "viem";
import { ENTROPY_KIND, revealFor } from "@/domain/entropy";
import { inkSpinEntropyAbi, inkSpinMachineAbi } from "@/lib/chain/generated";

export type RevealState = "idle" | "waiting" | "waiting-block" | "revealed" | "finalized" | "reverted" | "expired";

/**
 * Advances a machine's pending draw by exactly one public, deterministic step:
 *  - word not delivered and the block after the request exists → reveal the next hash-chain
 *    value (the reveal also pins that block's hash);
 *  - word delivered → finalize.
 * The caller chooses nothing about the outcome. Shared by /api/reveal and the launch rehearsal.
 */
export async function advanceDraw(opts: { pub: PublicClient; wallet: WalletClient; machine: Address; provider: Address; machineCodeHash?: Hex; secret: Hex }): Promise<{ state: RevealState; drawId?: string; tx?: Hex }> {
  const { pub, wallet, machine, provider, secret } = opts;
  const account = wallet.account;
  if (!account) throw new Error("revealer wallet has no account");
  if (opts.machineCodeHash) {
    const code = await pub.getCode({ address: machine });
    if (!code || keccak256(code).toLowerCase() !== opts.machineCodeHash.toLowerCase()) throw new Error("unexpected machine bytecode");
  }
  const M = { address: machine, abi: inkSpinMachineAbi } as const;
  const E = { address: provider, abi: inkSpinEntropyAbi } as const;
  if ((await pub.readContract({ ...E, functionName: "PROVIDER_KIND" })) !== ENTROPY_KIND) throw new Error("unsupported randomness provider");

  const drawId = await pub.readContract({ ...M, functionName: "pendingDrawId" });
  if (drawId === 0n) return { state: "idle" };
  const draw = await pub.readContract({ ...M, functionName: "getDraw", args: [drawId] });

  const send = async (request: unknown) => {
    const hash = await wallet.writeContract(request as never);
    const rc = await pub.waitForTransactionReceipt({ hash, timeout: 15_000 });
    return { hash, ok: rc.status === "success" };
  };

  if (draw.status === 1) {
    const [, blockNumber, pinned, fulfilled] = await pub.readContract({ ...E, functionName: "getRequest", args: [draw.requestId] });
    if (fulfilled) return { state: "waiting", drawId: drawId.toString() };
    const head = await pub.getBlockNumber({ cacheTime: 0 });
    if (head <= BigInt(blockNumber) + 1n) return { state: "waiting-block", drawId: drawId.toString() };
    // Past the pin window with no pin, the block hash is gone for good: no reveal can succeed.
    const window = (await pub.readContract({ ...E, functionName: "pinWindow" }).catch(() => 256n)) as bigint;
    if (/^0x0+$/.test(pinned) && head > BigInt(blockNumber) + 1n + window) return { state: "expired", drawId: drawId.toString() };
    const length = Number(await pub.readContract({ ...E, functionName: "chainLength" }));
    const { request } = await pub.simulateContract({ ...E, functionName: "reveal", args: [draw.requestId, revealFor(secret, length, Number(draw.requestId))], account });
    const r = await send(request);
    return { state: r.ok ? "revealed" : "reverted", drawId: drawId.toString(), tx: r.hash };
  }
  if (draw.status === 2) {
    const { request } = await pub.simulateContract({ ...M, functionName: "finalize", args: [drawId], account });
    const r = await send(request);
    return { state: r.ok ? "finalized" : "reverted", drawId: drawId.toString(), tx: r.hash };
  }
  return { state: "idle" };
}
