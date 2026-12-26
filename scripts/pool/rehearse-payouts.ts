/**
 * Fork-only: spins the live pool's current table with the real server key until every prize token
 * has been won at least once (or a spin limit), and checks each prize was DELIVERED to the player,
 * not recorded as owed. Run after publishing a table on the fork (scripts/pool/update-table.sh with
 * FORK_RPC). Nothing is sent to Ink.
 *   npx tsx scripts/pool/rehearse-payouts.ts [forkRpc] [maxSpins]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createTestClient, createWalletClient, erc20Abi, type Hex, http, keccak256, type PublicClient } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { ink as inkChain } from "viem/chains";
import { inkSpinPoolAbi } from "../../src/lib/chain/generated";
import { poolDeploymentSchema } from "../../src/lib/pool/deployment";
import { readPlayer, readPool } from "../../src/lib/pool/read";
import { keepPool } from "../../src/lib/server/keeper";
import { buildPurchase, purchaseGasLimit, simulatePurchase } from "../../src/lib/server/kyber";

const FORK = process.argv[2] ?? "http://127.0.0.1:8548";
const MAX = Number(process.argv[3] ?? "14");
const ROOT = path.resolve(import.meta.dirname, "../..");
const ink = { ...inkChain, fees: { maxPriorityFeePerGas: 1_000_000n } };
const secrets = JSON.parse(readFileSync(path.join(ROOT, ".secrets/server-ink.json"), "utf8")) as { serverKey: Hex; entropySecret: Hex };
const dep0 = poolDeploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments/ink-pool.json"), "utf8")));
const pub = createPublicClient({ chain: ink, transport: http(FORK, { timeout: 120_000 }), pollingInterval: 100 }) as PublicClient;
const test = createTestClient({ chain: ink, mode: "anvil", transport: http(FORK) });
const server = createWalletClient({ chain: ink, transport: http(FORK), account: privateKeyToAccount(secrets.serverKey) });
const player = createWalletClient({ chain: ink, transport: http(FORK), account: privateKeyToAccount(generatePrivateKey()) });

let fails = 0;
const check = (ok: boolean, l: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${l}`);
  if (!ok) fails++;
};

/** Fork only: buy each prize token through KyberSwap as the operator and top the pool up to 3 prizes. */
async function restock(pool: `0x${string}`, prizes: { token: `0x${string}`; symbol: string; amount: bigint }[]) {
  const OP = dep0.owner;
  await test.impersonateAccount({ address: OP });
  await test.setBalance({ address: OP, value: 10n ** 18n });
  const op = createWalletClient({ chain: ink, transport: http(FORK), account: OP });
  for (const p of prizes) {
    const have = (await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "stockOf", args: [p.token] })) as bigint;
    const need = p.amount * 3n - have;
    if (need <= 0n) continue;
    const q = await buildPurchase(p.token, OP, need.toString());
    const sim = await simulatePurchase(FORK, q, 120_000);
    if (!sim.ok) throw new Error(`fork restock of ${p.symbol} failed its simulation: ${sim.issues.join(" ")}`);
    await pub.waitForTransactionReceipt({ hash: await op.sendTransaction({ to: q.tx.to, data: q.tx.data, value: BigInt(q.tx.value), gas: purchaseGasLimit(q, sim) }) });
    await pub.waitForTransactionReceipt({ hash: await op.writeContract({ address: p.token, abi: erc20Abi, functionName: "transfer", args: [pool, need], gas: 1_500_000n }) });
    console.log(`  (fork) restocked ${p.symbol}`);
  }
}

async function main() {
  // The fork's code hashes are the live ones; reuse the published record.
  const [pc, rc] = await Promise.all([pub.getCode({ address: dep0.pool }), pub.getCode({ address: dep0.random })]);
  const dep = { ...dep0, codeHashes: { pool: keccak256(pc!), random: keccak256(rc!) } };
  await test.setBalance({ address: player.account.address, value: 10n ** 18n });
  await test.setBalance({ address: server.account.address, value: 10n ** 17n });
  const state = await readPool(pub, dep);
  console.log(`table v${state.version}: ${state.prizes.map((p) => `${p.symbol} ${(p.odds * 100).toFixed(0)}%`).join(", ")}`);
  const seen = new Set<string>();
  for (let n = 0; n < MAX && seen.size < state.prizes.length; n++) {
    const now = await readPool(pub, dep);
    if (now.pullsAvailable < 3) await restock(dep.pool, now.prizes);
    const count = Math.min(3, (await readPool(pub, dep)).pullsAvailable);
    if (count === 0) {
      console.log("  pool out of capacity, stopping");
      break;
    }
    const expiry = (await pub.getBlock()).timestamp + 300n;
    const nonce = BigInt(Date.now()) * 1000n + BigInt(n);
    const signature = await server.account.signTypedData({
      domain: { name: "InkSpinPool", version: "1", chainId: 57073, verifyingContract: dep.pool },
      types: { SpinAuthorization: [{ name: "player", type: "address" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
      primaryType: "SpinAuthorization",
      message: { player: player.account.address, nonce, expiry },
    });
    const before = await Promise.all(now.prizes.map((p) => pub.readContract({ address: p.token, abi: erc20Abi, functionName: "balanceOf", args: [player.account.address] })));
    await pub.waitForTransactionReceipt({ hash: await player.writeContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "spin", args: [count, now.version, nonce, expiry, signature], value: now.price * BigInt(count) }) });
    const id = Number(await pub.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "spinCount" }));
    for (let i = 0; i < 8; i++) {
      await test.mine({ blocks: 1 });
      await keepPool({ pub, wallet: server, dep, secret: secrets.entropySecret });
      if (((await pub.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "spinOf", args: [BigInt(id)] })) as { status: number }).status === 2) break;
    }
    const me = await readPlayer(pub, dep, player.account.address, await pub.getBlockNumber());
    const sp = me.spins.find((s) => s.id === id)!;
    const after = await Promise.all(now.prizes.map((p) => pub.readContract({ address: p.token, abi: erc20Abi, functionName: "balanceOf", args: [player.account.address] })));
    const owed = await Promise.all(now.prizes.map((p) => pub.readContract({ address: dep.pool, abi: inkSpinPoolAbi, functionName: "owed", args: [player.account.address, p.token] }) as Promise<bigint>));
    const expect = now.prizes.map((p) => sp.pulls.filter((x) => x.prize.token === p.token).reduce((a, x) => a + x.prize.amount, 0n));
    const delivered = now.prizes.every((_, i) => after[i] - before[i] === expect[i]) && owed.every((o) => o === 0n);
    sp.pulls.forEach((x) => seen.add(x.prize.symbol));
    check(sp.state === "settled" && delivered, `spin #${id} (${count}): ${sp.pulls.map((x) => x.prize.symbol).join(", ")} delivered in full, nothing owed`);
  }
  check(seen.has("MIM"), `MIM was won and paid out at least once (seen: ${[...seen].join(", ")})`);
  console.log(fails ? `\n${fails} check(s) failed.` : "\nPAYOUT REHEARSAL PASSED (fork only, nothing sent).");
  process.exit(fails ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
