/**
 * Full mainnet launch rehearsal on a LOCAL anvil fork of Ink (no public transaction is sent):
 *   anvil --fork-url https://rpc-gel.inkonchain.com --port 8548     (in another terminal)
 *   npx tsx scripts/rehearse-launch.ts [--fork http://127.0.0.1:8548]
 * Uses the same code as the site: live KyberSwap quotes + eth_simulateV1 checks for each prize,
 * a wallet-style deploy of the edition with a fresh server signer, exact funding, open, a paid
 * spin by a player, the site's reveal step, claim, and the public verifier.
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { type Address, bytesToHex, createPublicClient, createTestClient, createWalletClient, type Hex, http, keccak256, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ink as inkChain } from "viem/chains";

// Ink's real tip is ~0.001 gwei; anvil suggests 1 gwei. Use Ink's value so costs and the budget check are realistic.
const ink = { ...inkChain, fees: { maxPriorityFeePerGas: 1_000_000n } };
import { verifyDrawOnChain, verifyEntropyProof } from "../src/adapters/chain/replayChain";
import { chainHead } from "../src/domain/entropy";
import { formatUnitsExact } from "../src/domain/units";
import { deploymentSchema } from "../src/lib/chain/deployment";
import { inkSpinEntropyAbi, inkSpinEntropyBytecode, inkSpinMachineAbi, inkSpinMachineBytecode, mockErc20Abi } from "../src/lib/chain/generated";
import { buildPurchase, ethUsd, planSlots, purchaseGasLimit, simulatePurchase } from "../src/lib/server/kyber";
import { advanceDraw } from "../src/lib/server/reveal";

const FORK = process.argv.includes("--fork") ? process.argv[process.argv.indexOf("--fork") + 1] : "http://127.0.0.1:8548";
const ROOT = path.resolve(import.meta.dirname, "..");
const dep = deploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.json"), "utf8")));
const ledger = JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.ledger.json"), "utf8"));
const OPERATOR = ledger.wallet as Address;
const USDC = dep.entry.token;

const pub = createPublicClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), pollingInterval: 100 }) as PublicClient;
const test = createTestClient({ chain: ink, mode: "anvil", transport: http(FORK, { timeout: 90_000 }) });
const asOperator = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), account: OPERATOR });
const serverKey = bytesToHex(randomBytes(32));
const server = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), account: privateKeyToAccount(serverKey) });
const player = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), account: privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d") });
const secret = bytesToHex(randomBytes(32));
const bal = (t: Address, a: Address) => pub.readContract({ address: t, abi: mockErc20Abi, functionName: "balanceOf", args: [a] });
let failures = 0;
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};
/** Gas used is exact on a fork; gas PRICE is not (anvil charges ~1 gwei, Ink ~0.0015). Price costs at Ink's real rate. */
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
  await test.impersonateAccount({ address: OPERATOR });
  const startEth = (await pub.getBalance({ address: OPERATOR })) + 30_000_000_000_000_000n;
  await test.setBalance({ address: OPERATOR, value: startEth }); // what the operator would top up to
  const price = await ethUsd(USDC);
  const inkGasPrice = await createPublicClient({ chain: inkChain, transport: http("https://rpc-gel.inkonchain.com") }).getGasPrice();
  console.log(`Ink gas price now: ${inkGasPrice} wei (${Number(inkGasPrice) / 1e9} gwei)`);
  console.log(`ETH ≈ $${price?.toFixed(0)} · operator ${OPERATOR} · fork ${FORK}`);
  // 0. size the new edition at live executable prices (~$4 per capsule), as the dashboard does
  const plan = await planSlots(dep.tokens.map((t) => ({ address: t.address, symbol: t.symbol, decimals: t.decimals, count: t.initialCount })), 4, price!);
  const stock = plan.reduce((a, s) => a + s.usdPerCapsule * s.count, 0);
  for (const s of plan) console.log(`  ${s.symbol.padEnd(8)} ${s.count} × ${formatUnitsExact(BigInt(s.amountPerCapsule), s.decimals)}  ≈ $${s.usdPerCapsule.toFixed(2)} per capsule`);
  check(plan.every((s) => s.usdPerCapsule < 5), `every capsule costs less than the $5 entry (stock ≈ $${stock.toFixed(2)})`);
  const slots = plan.map((s) => ({ token: s.token, amountPerCapsule: BigInt(s.amountPerCapsule), initialCount: s.count, symbol: s.symbol, decimals: s.decimals }));

  // 1. procure every prize exactly as the dashboard does
  for (const t of slots) {
    const need = t.amountPerCapsule * BigInt(t.initialCount);
    const have = await bal(t.token, OPERATOR);
    if (have >= need) continue;
    const p = await buildPurchase(t.token, OPERATOR, (need - have).toString());
    const sim = await simulatePurchase(FORK, p, 120_000);
    check(sim.ok, `${t.symbol}: simulation (pay ${formatUnitsExact(BigInt(p.amountIn), 18)} ETH ≈ $${p.usdIn.toFixed(2)}, via ${p.via.join("+")}) ${sim.issues.join(" ")}`);
    await mine(await asOperator.sendTransaction({ to: p.tx.to, data: p.tx.data, value: BigInt(p.tx.value), gas: purchaseGasLimit(p, sim) }));
    const got = (await bal(t.token, OPERATOR)) - have;
    check(got >= BigInt(p.minOut) && have + got >= need, `${t.symbol}: received ${formatUnitsExact(got, t.decimals)} (needed ${formatUnitsExact(need - have, t.decimals)})`);
  }

  // 2. deploy the new edition from the operator wallet, signer = server key
  const eHash = await asOperator.deployContract({ abi: inkSpinEntropyAbi, bytecode: inkSpinEntropyBytecode as Hex, args: [chainHead(secret, 256), 256n, 0n, OPERATOR] });
  const provider = (await mine(eHash)).contractAddress!;
  const now = (await pub.getBlock()).timestamp;
  const mHash = await asOperator.deployContract({
    abi: inkSpinMachineAbi,
    bytecode: inkSpinMachineBytecode as Hex,
    args: [
      { editionId: `0x${"0".repeat(63)}3`, provider, eligibilitySigner: server.account.address, perWalletLimit: dep.perWalletLimit, closesAt: now + 21n * 86400n, requestTimeout: BigInt(dep.requestTimeout), configurator: OPERATOR, pauser: OPERATOR, treasurer: OPERATOR, entryToken: USDC, entryPrice: BigInt(dep.entry.price) },
      slots.map((t) => ({ token: t.token, amountPerCapsule: t.amountPerCapsule, initialCount: t.initialCount })),
    ],
  });
  const machine = (await mine(mHash)).contractAddress!;
  await mine(await asOperator.writeContract({ address: provider, abi: inkSpinEntropyAbi, functionName: "bindConsumer", args: [machine] }));
  check((await pub.readContract({ address: provider, abi: inkSpinEntropyAbi, functionName: "consumer" })).toLowerCase() === machine.toLowerCase(), "edition deployed and randomness linked");

  // 3. fund exactly, top up revealer gas, open
  for (const t of slots) {
    const need = t.amountPerCapsule * BigInt(t.initialCount);
    await mine(await asOperator.writeContract({ address: t.token, abi: mockErc20Abi, functionName: "approve", args: [machine, need] }));
    await mine(await asOperator.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "fund", args: [t.token, need] }));
  }
  await mine(await asOperator.sendTransaction({ to: server.account.address, value: 300_000_000_000_000n }));
  // anvil checks balance against a 30M-gas worst case when estimating; Ink does not. Extra TEST ETH for the
  // fork only; the real reveal cost is measured from receipts below and compared with the 0.0003 ETH top-up.
  await test.setBalance({ address: server.account.address, value: 50_000_000_000_000_000n });
  await mine(await asOperator.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "open" }));
  check((await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "state" })) === 1, "machine is Open after funding");

  // 4. a player gets 5 USDC, approves exactly 5, spins with a server-signed permission
  const pu = await buildPurchase(USDC, player.account.address, dep.entry.price);
  await mine(await player.sendTransaction({ to: pu.tx.to, data: pu.tx.data, value: BigInt(pu.tx.value), gas: purchaseGasLimit(pu) }));
  await mine(await player.writeContract({ address: USDC, abi: mockErc20Abi, functionName: "approve", args: [machine, BigInt(dep.entry.price)] }));
  const expiry = (await pub.getBlock()).timestamp + 300n;
  const signature = await server.account.signTypedData({
    domain: { name: "InkSpinMachine", version: "1", chainId: 57073, verifyingContract: machine },
    types: { DrawAuthorization: [{ name: "player", type: "address" }, { name: "editionId", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
    primaryType: "DrawAuthorization",
    message: { player: player.account.address, editionId: `0x${"0".repeat(63)}3`, nonce: 0n, expiry },
  });
  const usdcBefore = await bal(USDC, player.account.address);
  await mine(await player.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "requestDraw", args: [0n, 0n, expiry, signature] }));
  check(usdcBefore - (await bal(USDC, player.account.address)) === BigInt(dep.entry.price), "player paid exactly 5 USDC");

  // 5. the site's reveal step (same code as /api/reveal) until settled
  const code = await pub.getCode({ address: machine });
  const states: string[] = [];
  let revealCost = 0n;
  for (let i = 0; i < 6; i++) {
    const r = await advanceDraw({ pub, wallet: server, machine, provider, machineCodeHash: keccak256(code!), secret });
    states.push(r.state);
    if (r.tx) revealCost += (await pub.getTransactionReceipt({ hash: r.tx })).gasUsed * inkGasPrice * 3n;
    if (r.state === "finalized") break;
    if (r.state === "waiting-block") await test.mine({ blocks: 1 });
  }
  check(states.includes("revealed") && states.at(-1) === "finalized", `draw settled by the reveal step (${states.join(" → ")})`);
  check(revealCost * 20n < 300_000_000_000_000n, `reveal + finalize ≈ ${revealCost} wei at Ink gas prices (×3 margin for L1 fees); the 0.0003 ETH top-up covers about ${revealCost ? (300_000_000_000_000n / revealCost).toString() : "many"} spins`);

  // 6. claim and verify
  const draw = await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "getDraw", args: [1n] });
  const prizeBefore = await bal(draw.token, player.account.address);
  await mine(await player.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "claim", args: [1n] }));
  const sym = slots.find((t) => t.token.toLowerCase() === draw.token.toLowerCase())?.symbol ?? draw.token;
  check((await bal(draw.token, player.account.address)) - prizeBefore === draw.amount, `player claimed exactly one ${sym} capsule`);
  const from = BigInt((await pub.getTransactionReceipt({ hash: eHash })).blockNumber);
  const v = await verifyDrawOnChain(pub, machine, from, 1n);
  const proof = await verifyEntropyProof(pub, provider, machine, from, v.requestId!, v.word!);
  check(v.ok && proof.ok, "public verifier reproduces the selection and checks the randomness proof");
  check((await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "revenueAvailable" })) === BigInt(dep.entry.price), "5 USDC is recognised as withdrawable revenue");

  // 7. budget
  const mineOp = used.filter((u) => u.from === OPERATOR.toLowerCase());
  const spent = mineOp.reduce((a, u) => a + u.value + u.gas * inkGasPrice * 3n, 0n);
  console.log(`  operator: ${mineOp.length} transactions, ${mineOp.reduce((a, u) => a + u.gas, 0n)} gas, ${formatUnitsExact(mineOp.reduce((a, u) => a + u.value, 0n), 18)} ETH in swaps + reveal top-up`);
  const seed = ledger.entries.reduce((a: bigint, e: { feeWei: string }) => a + BigInt(e.feeWei), 0n);
  const total = price ? (Number(spent + seed) / 1e18) * price : NaN;
  check(total <= 50, `operator total incl. earlier deployments (gas at Ink prices ×3): ${formatUnitsExact(spent + seed, 18).slice(0, 10)} ETH ≈ $${total.toFixed(2)} (cap $50)`);
  console.log(failures ? `\n${failures} check(s) failed.` : "\nREHEARSAL PASSED on a fork of Ink mainnet. Nothing was sent to the real network.");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("REHEARSAL ERROR:", e instanceof Error ? e.message.split("\n").filter((l) => /from:|to:|value:|gas|Request Arguments|Details|balance/i.test(l) || l === e.message.split("\n")[0]).slice(0, 12).join("\n  ") : e);
  process.exit(1);
});
