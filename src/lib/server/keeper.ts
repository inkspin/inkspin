import { type Hex, keccak256, type PublicClient, type WalletClient } from "viem";
import { inkSpinPoolAbi, inkSpinRandomAbi } from "@/lib/chain/generated";
import type { PoolDeployment } from "@/lib/pool/deployment";
import { commitmentFor, seedFor } from "./seeds";

/**
 * One keeper pass over a pool. Every step is public and deterministic; the keeper chooses no
 * outcome. Called by players' pages after each spin, and by a scheduled job as a backstop.
 *   1. keep enough randomness commitments published (the server key is the committer);
 *   2. reveal each pending spin once its anchor block exists;
 *   3. settle each spin whose word is revealed (prizes go straight to the player);
 *   4. refund each spin whose reveal window has closed (price + bond penalty, to withdraw).
 */
export type KeeperAction = { step: "commit" | "reveal" | "settle" | "refund"; spinId?: number; tx: Hex; ok: boolean };

const LOW_WATER = 24;
const BATCH = 48;
const SCAN = 60;
export const SETTLE_GAS = 4_000_000n;

export async function keepPool(opts: { pub: PublicClient; wallet: WalletClient; dep: PoolDeployment; secret: Hex; maxTx?: number; checkCode?: boolean }) {
  const { pub, wallet, dep, secret } = opts;
  const account = wallet.account;
  if (!account) throw new Error("keeper wallet has no account");
  const maxTx = opts.maxTx ?? 6;
  const P = { address: dep.pool, abi: inkSpinPoolAbi } as const;
  const R = { address: dep.random, abi: inkSpinRandomAbi } as const;
  const actions: KeeperAction[] = [];

  if (opts.checkCode !== false) {
    const [pc, rc] = await Promise.all([pub.getCode({ address: dep.pool }), pub.getCode({ address: dep.random })]);
    if (!pc || keccak256(pc).toLowerCase() !== dep.codeHashes.pool.toLowerCase()) throw new Error("unexpected pool bytecode");
    if (!rc || keccak256(rc).toLowerCase() !== dep.codeHashes.random.toLowerCase()) throw new Error("unexpected randomness bytecode");
  }

  const send = async (step: KeeperAction["step"], request: unknown, spinId?: number, gas?: bigint) => {
    const tx = await wallet.writeContract({ ...(request as object), ...(gas ? { gas } : {}) } as never);
    const rc = await pub.waitForTransactionReceipt({ hash: tx, timeout: 20_000 });
    actions.push({ step, spinId, tx, ok: rc.status === "success" });
    return rc.status === "success";
  };

  // 1. commitments
  const [left, count, committer] = await Promise.all([
    pub.readContract({ ...R, functionName: "commitmentsLeft" }) as Promise<bigint>,
    pub.readContract({ ...R, functionName: "commitmentCount" }) as Promise<bigint>,
    pub.readContract({ ...R, functionName: "committer" }) as Promise<string>,
  ]);
  if (left < BigInt(LOW_WATER) && committer.toLowerCase() === account.address.toLowerCase()) {
    const hashes = Array.from({ length: BATCH }, (_, i) => commitmentFor(secret, count + BigInt(i)));
    const { request } = await pub.simulateContract({ ...R, functionName: "appendCommitments", args: [hashes], account });
    await send("commit", request);
  }

  // 2-4. pending spins, oldest first
  const spinCount = Number(await pub.readContract({ ...P, functionName: "spinCount" }));
  const ids: number[] = [];
  for (let id = spinCount; id >= 1 && id > spinCount - SCAN; id--) ids.push(id);
  const spins = await Promise.all(
    ids.map(async (id) => ({ id, s: (await pub.readContract({ ...P, functionName: "spinOf", args: [BigInt(id)] })) as { status: number; requestId: bigint } })),
  );
  const pending = spins.filter((x) => x.s.status === 1).sort((a, b) => a.id - b.id);
  for (const { id, s } of pending) {
    if (actions.length >= maxTx) break;
    const block = await pub.getBlockNumber({ cacheTime: 0 });
    const r = (await pub.readContract({ ...R, functionName: "getRequest", args: [s.requestId] })) as { requestBlock: bigint; index: number; state: number };
    const deadline = (await pub.readContract({ ...R, functionName: "deadlineOf", args: [s.requestId] })) as bigint;
    let state = r.state;
    if (state === 1 && block > deadline) {
      const { request } = await pub.simulateContract({ ...P, functionName: "refund", args: [BigInt(id)], account });
      await send("refund", request, id);
      continue;
    }
    if (state === 1) {
      if (block <= BigInt(r.requestBlock) + 1n) continue; // anchor block not mined yet
      const { request } = await pub.simulateContract({ ...R, functionName: "reveal", args: [s.requestId, seedFor(secret, r.index)], account });
      if (!(await send("reveal", request, id))) continue;
      state = 2;
    }
    if (state === 2) {
      const { request } = await pub.simulateContract({ ...P, functionName: "settle", args: [BigInt(id)], account });
      // Some prize tokens (MIM) reserve gas for a holder tracker and fail with an estimated limit; a
      // failed prize transfer would only be recorded as owed. Settle with room to spare: only gas
      // actually used is charged, a fraction of a cent on Ink.
      await send("settle", request, id, SETTLE_GAS);
    } else if (state === 3) {
      const { request } = await pub.simulateContract({ ...P, functionName: "refund", args: [BigInt(id)], account });
      await send("refund", request, id);
    }
  }
  return { actions, pending: pending.length };
}
