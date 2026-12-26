/**
 * Prize pool launch rehearsal on a LOCAL anvil fork of Ink mainnet. Nothing is sent to the real
 * network.
 *   anvil --fork-url https://rpc-gel.inkonchain.com --port 8548      (another terminal)
 *   npx tsx scripts/pool/rehearse.ts [--fork http://127.0.0.1:8548] [--stock 5] [--price-usd 1]
 * Same code as the site and console: live KyberSwap quotes checked with eth_simulateV1, the
 * operator's wallet deploys and links the contracts, posts the bond, publishes a table priced from
 * live quotes, stocks it; the real server key (from .secrets/) signs a player's permission and the
 * keeper reveals, settles, and later refunds a missed reveal. Costs are priced at Ink's real gas.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { type Address, createPublicClient, createTestClient, createWalletClient, formatEther, type Hex, http, keccak256, type PublicClient } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { ink as inkChain } from "viem/chains";
import { formatUnitsExact } from "../../src/domain/units";
import { deploymentSchema } from "../../src/lib/chain/deployment";
import { inkSpinPoolAbi, inkSpinPoolBytecode, inkSpinRandomAbi, inkSpinRandomBytecode, mockErc20Abi } from "../../src/lib/chain/generated";
import type { PoolDeployment } from "../../src/lib/pool/deployment";
import { pickPrize } from "../../src/lib/pool/outcome";
import { readPool } from "../../src/lib/pool/read";
import { keepPool } from "../../src/lib/server/keeper";
import { buildPurchase, ethUsd, purchaseGasLimit, simulatePurchase } from "../../src/lib/server/kyber";
import { planPool } from "../../src/lib/server/poolPlan";

const arg = (name: string, d: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : d);
const FORK = arg("--fork", "http://127.0.0.1:8548");
const STOCK = BigInt(arg("--stock", "5"));
const PRICE_USD = Number(arg("--price-usd", "1"));
const ROOT = path.resolve(import.meta.dirname, "../..");
const ink = { ...inkChain, fees: { maxPriorityFeePerGas: 1_000_000n } }; // Ink's real tip, not anvil's 1 gwei
const edition = deploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.json"), "utf8")));
const ledger = JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.ledger.json"), "utf8"));
const secrets = JSON.parse(readFileSync(path.join(ROOT, ".secrets/server-ink.json"), "utf8")) as { serverKey: Hex; entropySecret: Hex };
const OPERATOR = ledger.wallet as Address;
// Token list from the prize pool record: edition 3's tokens plus MIM.
const POOL_TOKENS = (JSON.parse(readFileSync(path.join(ROOT, "deployments/ink-pool.json"), "utf8")) as { tokens: { address: Address; symbol: string; name: string; slug: string; decimals: number }[] }).tokens;
const USDC = edition.entry.token;

const pub = createPublicClient({ chain: ink, transport: http(FORK, { timeout: 120_000 }), pollingInterval: 100 }) as PublicClient;
const test = createTestClient({ chain: ink, mode: "anvil", transport: http(FORK, { timeout: 120_000 }) });
const op = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 120_000 }), account: OPERATOR });
const server = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 120_000 }), account: privateKeyToAccount(secrets.serverKey) });
// A fresh key: well-known test accounts are real, swept addresses on Ink.
const player = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 120_000 }), account: privateKeyToAccount(generatePrivateKey()) });
const bal = (t: Address, a: Address) => pub.readContract({ address: t, abi: mockErc20Abi, functionName: "balanceOf", args: [a] }) as Promise<bigint>;

let failures = 0;
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};
const used: { from: string; gas: bigint; value: bigint }[] = [];
const mine = async (hash: Hex) => {
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error(`reverted: ${hash}`);
  const tx = await pub.getTransaction({ hash });
  used.push({ from: rc.from.toLowerCase(), gas: rc.gasUsed, value: tx.value });
  return rc;
};

async function main() {
  check((await pub.getChainId()) === 57073, "fork is Ink mainnet state (chain 57073)");
  const inkGas = await createPublicClient({ chain: inkChain, transport: http("https://rpc-gel.inkonchain.com") }).getGasPrice();
  const eth = (await ethUsd(USDC))!;
  console.log(`ETH ≈ $${eth.toFixed(0)} · Ink gas ${Number(inkGas) / 1e9} gwei · operator ${OPERATOR} · server ${server.account.address}`);
  await test.impersonateAccount({ address: OPERATOR });
  const opStart = await pub.getBalance({ address: OPERATOR });
  console.log(`Operator wallet on Ink now: ${formatEther(opStart)} ETH (≈ $${(Number(formatEther(opStart)) * eth).toFixed(2)})`);
  await test.setBalance({ address: OPERATOR, value: opStart + 50_000_000_000_000_000n }); // fork only: room to measure costs
  await test.setBalance({ address: server.account.address, value: 50_000_000_000_000_000n }); // anvil estimates against a 30M-gas worst case

  // 1. price the table from live quotes, exactly as the console does
  const plan = await planPool(POOL_TOKENS, PRICE_USD, eth);
  for (const r of plan.rows) console.log(`  ${r.symbol.padEnd(8)} ${formatUnitsExact(BigInt(r.amount), r.decimals).padStart(14)}  ≈ $${r.usd.toFixed(2)}  weight ${r.weight}`);
  check(plan.returnToPlayer < 0.9, `players get back ≈ ${(plan.returnToPlayer * 100).toFixed(0)}% on average: the pool keeps a margin`);
  console.log(`  price ${formatEther(plan.priceWei)} ETH (≈ $${PRICE_USD}) · stock for ${STOCK} spins at once ≈ $${((plan.stockUsdFor5 / 5) * Number(STOCK)).toFixed(2)}`);

  // 2. buy what the operator doesn't already hold
  for (const r of plan.rows) {
    const need = BigInt(r.amount) * STOCK;
    const have = await bal(r.token, OPERATOR);
    if (have >= need) {
      console.log(`  ${r.symbol}: already held (${formatUnitsExact(have, r.decimals)})`);
      continue;
    }
    const p = await buildPurchase(r.token, OPERATOR, (need - have).toString());
    const sim = await simulatePurchase(FORK, p, 120_000);
    check(sim.ok, `${r.symbol}: buy simulated (${formatEther(BigInt(p.amountIn))} ETH ≈ $${p.usdIn.toFixed(2)} via ${p.via.join("+")}) ${sim.issues.join(" ")}`);
    await mine(await op.sendTransaction({ to: p.tx.to, data: p.tx.data, value: BigInt(p.tx.value), gas: purchaseGasLimit(p, sim) }));
    check((await bal(r.token, OPERATOR)) >= need, `${r.symbol}: now hold enough for ${STOCK} spins`);
  }

  // 3. deploy and link, as the console does
  const random = (await mine(await op.deployContract({ abi: inkSpinRandomAbi, bytecode: inkSpinRandomBytecode as Hex, args: [OPERATOR, server.account.address, 7200n, 300_000_000_000_000n] }))).contractAddress!;
  const pool = (await mine(await op.deployContract({ abi: inkSpinPoolAbi, bytecode: inkSpinPoolBytecode as Hex, args: [random, OPERATOR, server.account.address] }))).contractAddress!;
  await mine(await op.writeContract({ address: random, abi: inkSpinRandomAbi, functionName: "bindConsumer", args: [pool] }));
  await mine(await op.writeContract({ address: random, abi: inkSpinRandomAbi, functionName: "depositBond", value: 1_500_000_000_000_000n }));
  check(((await pub.readContract({ address: random, abi: inkSpinRandomAbi, functionName: "consumer" })) as string).toLowerCase() === pool.toLowerCase(), "randomness contract is linked to the pool");
  const [pc, rc] = await Promise.all([pub.getCode({ address: pool }), pub.getCode({ address: random })]);
  const dep: PoolDeployment = {
    kind: "inkspin-pool",
    network: "ink",
    chainId: 57073,
    pool,
    random,
    deploymentBlock: Number(await pub.getBlockNumber()),
    owner: OPERATOR,
    signer: server.account.address,
    committer: server.account.address,
    codeHashes: { pool: keccak256(pc!), random: keccak256(rc!) },
    tokens: POOL_TOKENS,
  };

  // 4. publish and stock
  const table = plan.rows.map((r) => ({ token: r.token, weight: BigInt(r.weight), rarity: r.rarity, amount: BigInt(r.amount) }));
  await mine(await op.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "publish", args: [table, plan.priceWei] }));
  for (const r of plan.rows) await mine(await op.writeContract({ address: r.token, abi: mockErc20Abi, functionName: "transfer", args: [pool, BigInt(r.amount) * STOCK] }));
  const state = await readPool(pub, dep);
  check(state.pullsAvailable === Number(STOCK), `pool accepts ${state.pullsAvailable} spins at once (wanted ${STOCK})`);

  // 5. the keeper publishes commitments with the real server key
  const k0 = await keepPool({ pub, wallet: server, dep, secret: secrets.entropySecret });
  check(k0.actions.some((a) => a.step === "commit" && a.ok), "keeper published randomness commitments");

  // 6. a player spins 3 in one ETH transaction with a server-signed permission
  await test.setBalance({ address: player.account.address, value: 1_000_000_000_000_000_000n }); // fork only: anvil checks a 30M-gas worst case
  const sign = async () => {
    const expiry = (await pub.getBlock()).timestamp + 300n;
    const nonce = BigInt(Date.now());
    const signature = await server.account.signTypedData({
      domain: { name: "InkSpinPool", version: "1", chainId: 57073, verifyingContract: pool },
      types: { SpinAuthorization: [{ name: "player", type: "address" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
      primaryType: "SpinAuthorization",
      message: { player: player.account.address, nonce, expiry },
    });
    return { nonce, expiry, signature };
  };
  const before = await Promise.all(plan.rows.map((r) => bal(r.token, player.account.address)));
  let a = await sign();
  await mine(await player.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spin", args: [3, 1, a.nonce, a.expiry, a.signature], value: plan.priceWei * 3n }));
  let spinId = 1n;
  let settled = false;
  let keeperGas = 0n;
  for (let i = 0; i < 10 && !settled; i++) {
    await test.mine({ blocks: 1 });
    const r = await keepPool({ pub, wallet: server, dep, secret: secrets.entropySecret });
    for (const x of r.actions) keeperGas += (await pub.getTransactionReceipt({ hash: x.tx })).gasUsed;
    settled = ((await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spinOf", args: [spinId] })) as { status: number }).status === 2;
  }
  check(settled, "keeper revealed and settled the 3-spin");
  const req = (await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spinOf", args: [spinId] })) as { requestId: bigint };
  const word = (await pub.readContract({ address: random, abi: inkSpinRandomAbi, functionName: "wordOf", args: [req.requestId] })) as bigint;
  const weights = plan.rows.map((r) => BigInt(r.weight));
  const expected = new Map<string, bigint>();
  const names: string[] = [];
  for (let i = 0; i < 3; i++) {
    const r = plan.rows[pickPrize(word, i, weights)];
    names.push(`${formatUnitsExact(BigInt(r.amount), r.decimals)} ${r.symbol}`);
    expected.set(r.token, (expected.get(r.token) ?? 0n) + BigInt(r.amount));
  }
  const after = await Promise.all(plan.rows.map((r) => bal(r.token, player.account.address)));
  check(plan.rows.every((r, i) => after[i] - before[i] === (expected.get(r.token) ?? 0n)), `player received exactly the computed prizes: ${names.join(", ")}`);
  check(((await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "revenue" })) as bigint) === plan.priceWei * 3n, "3 spins' price is recognised as revenue");
  console.log(`  keeper gas for commit+reveal+settle ≈ ${keeperGas} gas ≈ ${formatEther(keeperGas * inkGas * 3n)} ETH at Ink prices ×3`);

  // 7. a spin nobody reveals is refunded with the bond penalty
  a = await sign();
  await mine(await player.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spin", args: [1, 1, a.nonce, a.expiry, a.signature], value: plan.priceWei }));
  spinId = 2n;
  await test.mine({ blocks: 7300 });
  const kr = await keepPool({ pub, wallet: server, dep, secret: secrets.entropySecret });
  check(kr.actions.some((x) => x.step === "refund" && x.spinId === 2 && x.ok), "keeper refunded the spin whose reveal window closed");
  const owed = (await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "refundable", args: [player.account.address] })) as bigint;
  check(owed === plan.priceWei + 300_000_000_000_000n, `player is owed price + penalty (${formatEther(owed)} ETH)`);
  const poolEthBefore = await pub.getBalance({ address: pool });
  await mine(await player.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "withdrawRefund" }));
  const left = (await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "refundable", args: [player.account.address] })) as bigint;
  check(left === 0n && poolEthBefore - (await pub.getBalance({ address: pool })) === owed, `player withdrew the refund (${formatEther(owed)} ETH left the pool to them)`);

  // 8. later spins still work, and the operator withdraws revenue
  a = await sign();
  await mine(await player.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spin", args: [1, 1, a.nonce, a.expiry, a.signature], value: plan.priceWei }));
  for (let i = 0; i < 6; i++) {
    await test.mine({ blocks: 1 });
    await keepPool({ pub, wallet: server, dep, secret: secrets.entropySecret });
  }
  check(((await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "spinOf", args: [3n] })) as { status: number }).status === 2, "a spin after the missed one settles normally");
  const rev = (await pub.readContract({ address: pool, abi: inkSpinPoolAbi, functionName: "revenue" })) as bigint;
  await mine(await op.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "withdrawRevenue", args: [OPERATOR, rev] }));
  check(rev === plan.priceWei * 4n, `operator withdrew ${formatEther(rev)} ETH of revenue`);

  const spent = used.filter((u) => u.from === OPERATOR.toLowerCase()).reduce((a, u) => a + u.value + u.gas * inkGas * 3n, 0n);
  const net = spent - rev;
  console.log(`\nOperator: ${used.filter((u) => u.from === OPERATOR.toLowerCase()).length} transactions, ${formatEther(spent)} ETH spent (≈ $${(Number(formatEther(spent)) * eth).toFixed(2)}), incl. ${formatEther(1_500_000_000_000_000n)} ETH bond that stays recoverable.`);
  console.log(`Net after revenue withdrawn: ≈ $${(Number(formatEther(net)) * eth).toFixed(2)}. Operator wallet before: ≈ $${(Number(formatEther(opStart)) * eth).toFixed(2)}.`);
  check(opStart >= spent - rev, "the operator wallet as it is today could pay for this launch");
  console.log(failures ? `\n${failures} check(s) failed.` : "\nPOOL REHEARSAL PASSED on a fork of Ink mainnet. Nothing was sent to the real network.");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
