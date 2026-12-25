/**
 * Prize pool lifecycle on a seeded local chain (31337), no browser:
 * signed permission → one-transaction ETH spin of 3 → keeper reveals and settles → the prizes the
 * player received equal what pickPrize computes from the revealed word; then a missed reveal is
 * refunded with the bond penalty. Skipped when no local pool is reachable.
 * Run: npm run chain:up (another terminal), then npx vitest run tests/integration/pool-local.test.ts
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, http, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { anvil } from "viem/chains";
import { describe, expect, it } from "vitest";
import { inkSpinPoolAbi, inkSpinRandomAbi, mockErc20Abi } from "@/lib/chain/generated";
import { ANVIL_KEYS, LOCAL_ROLES } from "@/lib/chain/local-keys";
import { poolDeploymentSchema, type PoolDeployment } from "@/lib/pool/deployment";
import { pickPrize } from "@/lib/pool/outcome";
import { readPlayer, readPool } from "@/lib/pool/read";
import { keepPool } from "@/lib/server/keeper";
import { LOCAL_POOL_SECRET } from "@/lib/server/pool";

const file = path.resolve(import.meta.dirname, "../../deployments/local-pool.json");
let dep: PoolDeployment | null = null;
let reachable = false;
if (existsSync(file)) {
  dep = poolDeploymentSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  try {
    const r = await fetch(dep.rpcUrl!, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [dep.pool, "latest"] }) });
    reachable = ((await r.json()).result ?? "0x").length > 2;
  } catch {}
}

describe.skipIf(!reachable)("local pool: spin, reveal, settle, refund", () => {
  const rpc = dep!.rpcUrl!;
  const pub = createPublicClient({ chain: anvil, transport: http(rpc), pollingInterval: 50 }) as PublicClient;
  const w = (i: number) => createWalletClient({ chain: anvil, transport: http(rpc), account: privateKeyToAccount(ANVIL_KEYS[i]) });
  const player = w(6); // players 1-4 are for browser tests
  const server = w(LOCAL_ROLES.eligibilitySigner);
  const signerAcct = privateKeyToAccount(ANVIL_KEYS[LOCAL_ROLES.eligibilitySigner]);
  const P = { address: dep!.pool, abi: inkSpinPoolAbi } as const;

  async function permission() {
    const block = await pub.getBlock();
    const nonce = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));
    const expiry = block.timestamp + 300n;
    const signature = await signerAcct.signTypedData({
      domain: { name: "InkSpinPool", version: "1", chainId: dep!.chainId, verifyingContract: dep!.pool },
      types: { SpinAuthorization: [{ name: "player", type: "address" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
      primaryType: "SpinAuthorization",
      message: { player: player.account.address, nonce, expiry },
    });
    return { nonce, expiry, signature };
  }

  async function spin(count: number) {
    const state = await readPool(pub, dep!);
    const a = await permission();
    const hash = await player.writeContract({ ...P, functionName: "spin", args: [count, state.version, a.nonce, a.expiry, a.signature], value: state.price * BigInt(count) });
    await pub.waitForTransactionReceipt({ hash });
    return Number(await pub.readContract({ ...P, functionName: "spinCount" }));
  }

  it("one ETH transaction buys 3 pulls, and the keeper pays exactly the computed prizes", async () => {
    const before = await Promise.all(dep!.tokens.map((t) => pub.readContract({ address: t.address, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] }) as Promise<bigint>));
    const id = await spin(3);
    let settled = false;
    for (let i = 0; i < 20 && !settled; i++) {
      await keepPool({ pub, wallet: server, dep: dep!, secret: LOCAL_POOL_SECRET });
      const s = (await pub.readContract({ ...P, functionName: "spinOf", args: [BigInt(id)] })) as { status: number };
      settled = s.status === 2;
      if (!settled) await new Promise((r) => setTimeout(r, 600));
    }
    expect(settled).toBe(true);

    const state = await readPool(pub, dep!);
    const me = await readPlayer(pub, dep!, player.account.address, state.blockNumber);
    const view = me.spins.find((s) => s.id === id)!;
    expect(view.state).toBe("settled");
    expect(view.pulls).toHaveLength(3);
    const weights = state.prizes.map((p) => p.weight);
    const expected = new Map<string, bigint>();
    for (let i = 0; i < 3; i++) {
      const p = state.prizes[pickPrize(view.word!, i, weights)];
      expected.set(p.token.toLowerCase(), (expected.get(p.token.toLowerCase()) ?? 0n) + p.amount);
      expect(view.pulls[i].prize.index).toBe(p.index);
    }
    const after = await Promise.all(dep!.tokens.map((t) => pub.readContract({ address: t.address, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] }) as Promise<bigint>));
    dep!.tokens.forEach((t, i) => expect(after[i] - before[i]).toBe(expected.get(t.address.toLowerCase()) ?? 0n));
  }, 60_000);

  it("a spin nobody reveals is refunded in full plus the bond penalty", async () => {
    const id = await spin(1);
    const s = (await pub.readContract({ ...P, functionName: "spinOf", args: [BigInt(id)] })) as { requestId: bigint; paid: bigint };
    const deadline = (await pub.readContract({ address: dep!.random, abi: inkSpinRandomAbi, functionName: "deadlineOf", args: [s.requestId] })) as bigint;
    const penalty = (await pub.readContract({ address: dep!.random, abi: inkSpinRandomAbi, functionName: "missPenalty" })) as bigint;
    const refundBefore = (await pub.readContract({ ...P, functionName: "refundable", args: [player.account.address] })) as bigint;
    // Skip past the reveal window without revealing (test chain only).
    await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "anvil_mine", params: [`0x${(deadline - (await pub.getBlockNumber()) + 2n).toString(16)}`] }) });
    const r = await keepPool({ pub, wallet: server, dep: dep!, secret: LOCAL_POOL_SECRET });
    expect(r.actions.some((a) => a.step === "refund" && a.spinId === id && a.ok)).toBe(true);
    const refundAfter = (await pub.readContract({ ...P, functionName: "refundable", args: [player.account.address] })) as bigint;
    expect(refundAfter - refundBefore).toBe(s.paid + penalty);
  }, 60_000);
});
