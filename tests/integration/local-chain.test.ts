/**
 * Full local wallet flow against a seeded Anvil chain (31337), no browser:
 * exact $5 approval → paid request with a one-use authorization → asynchronous fulfilment →
 * permissionless finalize → event-only verification → claim with exact balance deltas.
 * Skipped automatically when no seeded local chain is reachable.
 * Run: npm run chain:up (in another terminal), then npm run test:integration
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { anvil } from "viem/chains";
import { beforeAll, describe, expect, it } from "vitest";
import { verifyDrawOnChain } from "@/adapters/chain/replayChain";
import { deploymentSchema, type Deployment } from "@/lib/chain/deployment";
import { verifyEntropyProof } from "@/adapters/chain/replayChain";
import { revealFor } from "@/domain/entropy";
import { inkSpinEntropyAbi, inkSpinMachineAbi, mockErc20Abi } from "@/lib/chain/generated";
import { keccak256, stringToHex } from "viem";
import { ANVIL_KEYS, LOCAL_ENTROPY_LENGTH, LOCAL_ENTROPY_SEED, LOCAL_ROLES } from "@/lib/chain/local-keys";

const manifestPath = path.resolve(import.meta.dirname, "../../deployments/local.json");
let dep: Deployment | null = null;
let reachable = false;
if (existsSync(manifestPath)) {
  dep = deploymentSchema.parse(JSON.parse(readFileSync(manifestPath, "utf8")));
  try {
    const r = await fetch(dep.rpcUrl!, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [dep.machine, "latest"] }) });
    reachable = ((await r.json()).result ?? "0x").length > 2;
  } catch {}
}

describe.skipIf(!reachable)("local chain: paid draw lifecycle", () => {
  const rpc = dep!.rpcUrl!;
  const pub = createPublicClient({ chain: anvil, transport: http(rpc), pollingInterval: 50 });
  const w = (i: number) => createWalletClient({ chain: anvil, transport: http(rpc), account: privateKeyToAccount(ANVIL_KEYS[i]) });
  // Player 7 is reserved for this test so browser tests (players 1–4) do not collide.
  const player = w(7);
  const signer = privateKeyToAccount(ANVIL_KEYS[LOCAL_ROLES.eligibilitySigner]);
  const fulfiller = w(LOCAL_ROLES.fulfiller);
  const M = { address: dep!.machine, abi: inkSpinMachineAbi } as const;
  const price = BigInt(dep!.entry.price);
  const mine = async (hash: Hex) => pub.waitForTransactionReceipt({ hash });
  const E = { address: dep!.provider, abi: inkSpinEntropyAbi } as const;
  const secret = keccak256(stringToHex(LOCAL_ENTROPY_SEED));
  /** Act as the revealer: wait for the block after the request, pin its hash, reveal. Tolerates racing the real bot. */
  async function reveal(requestId: bigint) {
    const [, blockNumber] = await pub.readContract({ ...E, functionName: "getRequest", args: [requestId] });
    while ((await pub.getBlockNumber()) <= BigInt(blockNumber) + 1n) {
      await pub.request({ method: "anvil_mine" as never, params: ["0x1"] as never }).catch(() => {});
      await new Promise((r) => setTimeout(r, 50));
    }
    await mine(await fulfiller.writeContract({ ...E, functionName: "reveal", args: [requestId, revealFor(secret, LOCAL_ENTROPY_LENGTH, Number(requestId))] }));
  }

  async function sign(nonce: bigint, expiry: bigint, by = signer, who = player.account.address) {
    return by.signTypedData({
      domain: { name: "InkSpinMachine", version: "1", chainId: 31337, verifyingContract: dep!.machine },
      types: { DrawAuthorization: [{ name: "player", type: "address" }, { name: "editionId", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
      primaryType: "DrawAuthorization",
      message: { player: who, editionId: dep!.editionId, nonce, expiry },
    });
  }
  async function freeNonce() {
    for (let n = 0n; ; n++) if (!(await pub.readContract({ ...M, functionName: "nonceUsed", args: [player.account.address, n] }))) return n;
  }
  async function waitIdle() {
    for (let i = 0; i < 200; i++) {
      const id = await pub.readContract({ ...M, functionName: "pendingDrawId" });
      if (id === 0n) return;
      // Another test (or the provider bot) owns the pending draw: settle it if we can.
      const d = await pub.readContract({ ...M, functionName: "getDraw", args: [id] });
      try {
        if (d.status === 1) await reveal(d.requestId);
        else if (d.status === 2) await mine(await fulfiller.writeContract({ ...M, functionName: "finalize", args: [id] }));
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  beforeAll(async () => {
    expect(await pub.getChainId()).toBe(31337);
    await waitIdle();
  });

  it("refuses an expired authorization and a wrong signer without taking the fee", async () => {
    await mine(await player.writeContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "approve", args: [dep!.machine, price] }));
    const rev = await pub.readContract({ ...M, functionName: "inventoryRevision" });
    const nonce = await freeNonce();
    const before = await pub.readContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] });
    const past = (await pub.getBlock()).timestamp - 1n;
    await expect(pub.simulateContract({ ...M, functionName: "requestDraw", args: [rev, nonce, past, await sign(nonce, past)], account: player.account })).rejects.toThrow(/AuthorizationExpired/);
    const future = (await pub.getBlock()).timestamp + 600n;
    const forged = await sign(nonce, future, privateKeyToAccount(ANVIL_KEYS[3]));
    await expect(pub.simulateContract({ ...M, functionName: "requestDraw", args: [rev, nonce, future, forged], account: player.account })).rejects.toThrow(/InvalidSignature/);
    // someone else's authorization is not transferable
    const other = await sign(nonce, future, signer, w(6).account.address);
    await expect(pub.simulateContract({ ...M, functionName: "requestDraw", args: [rev, nonce, future, other], account: player.account })).rejects.toThrow(/InvalidSignature/);
    // stale inventory revision (odds changed) is refused
    await expect(pub.simulateContract({ ...M, functionName: "requestDraw", args: [rev + 1n, nonce, future, await sign(nonce, future)], account: player.account })).rejects.toThrow(/StaleRevision/);
    expect(await pub.readContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] })).toBe(before);
    expect(await pub.readContract({ ...M, functionName: "nonceUsed", args: [player.account.address, nonce] })).toBe(false);
  });

  it("pays $5, settles asynchronously, verifies from events and claims the exact prize", async () => {
    await waitIdle();
    const entryBal = () => pub.readContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] });
    await mine(await player.writeContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "approve", args: [dep!.machine, price] }));
    const rev = await pub.readContract({ ...M, functionName: "inventoryRevision" });
    const totalBefore = await pub.readContract({ ...M, functionName: "totalRemaining" });
    const nonce = await freeNonce();
    const expiry = (await pub.getBlock()).timestamp + 600n;
    const paidBefore = await entryBal();
    const escrowBefore = await pub.readContract({ ...M, functionName: "escrowedEntries" });
    await mine(await player.writeContract({ ...M, functionName: "requestDraw", args: [rev, nonce, expiry, await sign(nonce, expiry)] }));
    expect(paidBefore - (await entryBal())).toBe(price);
    expect((await pub.readContract({ ...M, functionName: "escrowedEntries" })) - escrowBefore).toBe(price);
    // exact approval is fully consumed: no standing allowance
    expect(await pub.readContract({ address: dep!.entry.token, abi: mockErc20Abi, functionName: "allowance", args: [player.account.address, dep!.machine] })).toBe(0n);

    const drawId = await pub.readContract({ ...M, functionName: "pendingDrawId" });
    expect(drawId).not.toBe(0n);
    let draw = await pub.readContract({ ...M, functionName: "getDraw", args: [drawId] });
    expect(draw.status).toBe(1);
    expect(draw.player.toLowerCase()).toBe(player.account.address.toLowerCase());

    // not settled yet: verifier must not report a match
    const early = await verifyDrawOnChain(pub, dep!.machine, BigInt(dep!.deploymentBlock), drawId);
    expect(early.found).toBe(true);
    expect(early.settled).toBe(false);
    expect(early.ok).toBe(false);

    // the replay cannot be re-authorized
    await expect(pub.simulateContract({ ...M, functionName: "requestDraw", args: [rev, nonce, expiry, await sign(nonce, expiry)], account: player.account })).rejects.toThrow(/DrawInProgress|NonceAlreadyUsed/);

    // asynchronous fulfilment by the provider, then permissionless finalize (may race with the bot)
    for (let i = 0; i < 100 && draw.status < 3; i++) {
      try {
        if (draw.status === 1) await reveal(draw.requestId);
        else if (draw.status === 2) await mine(await w(5).writeContract({ ...M, functionName: "finalize", args: [drawId] }));
      } catch {}
      draw = await pub.readContract({ ...M, functionName: "getDraw", args: [drawId] });
    }
    expect(draw.status).toBe(3);
    expect(draw.totalBefore).toBe(totalBefore);
    expect(await pub.readContract({ ...M, functionName: "totalRemaining" })).toBe(totalBefore - 1);

    const v = await verifyDrawOnChain(pub, dep!.machine, BigInt(dep!.deploymentBlock), drawId);
    expect(v.settled).toBe(true);
    expect(v.checks.filter((c) => !c.ok)).toEqual([]);
    expect(v.ok).toBe(true);

    // commit-reveal proof: hash-chain link, real block hash, recomputed word
    const proof = await verifyEntropyProof(pub, dep!.provider, dep!.machine, BigInt(dep!.deploymentBlock), v.requestId!, v.word!);
    expect(proof.supported).toBe(true);
    expect(proof.checks.filter((c) => !c.ok)).toEqual([]);
    expect(proof.checks).toHaveLength(5);
    // a wrong secret or an out-of-order reveal is refused by the contract
    await expect(pub.simulateContract({ ...E, functionName: "reveal", args: [v.requestId! + 1n, secret], account: fulfiller.account })).rejects.toThrow();
    // a different delivered word fails the proof
    expect((await verifyEntropyProof(pub, dep!.provider, dep!.machine, BigInt(dep!.deploymentBlock), v.requestId!, v.word! ^ 1n)).ok).toBe(false);

    // claim: anyone may send it, only the winner is paid, exact amount
    const slot = dep!.tokens.find((t) => t.address.toLowerCase() === draw.token.toLowerCase())!;
    expect(draw.amount.toString()).toBe(slot.amountPerCapsule);
    const bal = () => pub.readContract({ address: draw.token, abi: mockErc20Abi, functionName: "balanceOf", args: [player.account.address] });
    const b0 = await bal();
    await mine(await w(6).writeContract({ ...M, functionName: "claim", args: [drawId] }));
    expect((await bal()) - b0).toBe(draw.amount);
    await expect(pub.simulateContract({ ...M, functionName: "claim", args: [drawId], account: player.account })).rejects.toThrow(/InvalidDrawStatus/);
    expect((await pub.readContract({ ...M, functionName: "getDraw", args: [drawId] })).status).toBe(4);
    // every token stays solvent, entry revenue included
    expect(await pub.readContract({ ...M, functionName: "isSolvent" })).toBe(true);
  });

  it("an unknown draw id is reported as not found", async () => {
    const v = await verifyDrawOnChain(pub, dep!.machine, BigInt(dep!.deploymentBlock), 999_999n);
    expect(v.found).toBe(false);
    expect(v.ok).toBe(false);
  });
});

describe.skipIf(reachable)("local chain (not running)", () => {
  it("is skipped: start it with `npm run chain:up`", () => {
    expect(reachable).toBe(false);
  });
});
