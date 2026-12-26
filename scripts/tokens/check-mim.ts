/**
 * Fork-only check of MIM (0xbFCf…a248) before stocking it in the pool. Nothing is sent to Ink.
 *   anvil --fork-url https://rpc-gel.inkonchain.com --port 8548     (another terminal)
 *   npx tsx scripts/tokens/check-mim.ts
 * Buys MIM through KyberSwap's real route (simulated on Ink first), then moves it wallet → pool
 * contract → fresh player → onward, and again after 24 h, with exact balance deltas each hop.
 */
import { createPublicClient, createTestClient, createWalletClient, encodeFunctionData, erc20Abi, formatEther, formatUnits, http } from "viem";
import { ink } from "viem/chains";
import { buildPurchase, purchaseGasLimit, simulatePurchase } from "../../src/lib/server/kyber";

const F = process.argv[2] ?? "http://127.0.0.1:8548";
const MIM = "0xbFCfDEfe74B88546bC488EE186C46da52932a248" as const;
const OP = "0x40D4A0C9526e50E5FcA7E1AFc91BC7A44bdEBd4A" as const;
const POOL = "0xF24b68b619f7Ef59dB73aDE90e06C4478e4AE3B1" as const;
const FRESH = "0x000000000000000000000000000000000000bEEF" as const;
const DEAD = "0x000000000000000000000000000000000000dEaD" as const;
const UNIT = 10n ** 18n;
const PRIZE = 26_500n * UNIT; // ≈ $0.50 at $0.0000188

const pub = createPublicClient({ chain: ink, transport: http(F) });
const test = createTestClient({ chain: ink, mode: "anvil", transport: http(F) });
const bal = (a: `0x${string}`) => pub.readContract({ address: MIM, abi: erc20Abi, functionName: "balanceOf", args: [a] });
let fails = 0;
const check = (ok: boolean, l: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${l}`);
  if (!ok) fails++;
};

async function send(from: `0x${string}`, to: `0x${string}`, amount: bigint, label: string, gas?: bigint) {
  await test.impersonateAccount({ address: from });
  await test.setBalance({ address: from, value: UNIT });
  const [f0, t0] = await Promise.all([bal(from), bal(to)]);
  const hash = await test.request({ method: "eth_sendTransaction" as never, params: [{ from, to: MIM, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, amount] }), ...(gas ? { gas: `0x${gas.toString(16)}` } : {}) }] as never });
  const r = await pub.waitForTransactionReceipt({ hash: hash as `0x${string}` });
  const [f1, t1] = await Promise.all([bal(from), bal(to)]);
  const ok = r.status === "success" && f0 - f1 === amount && t1 - t0 === amount;
  check(ok, `${label}: ${r.status}, sender −${formatUnits(f0 - f1, 18)}, recipient +${formatUnits(t1 - t0, 18)} (sent ${formatUnits(amount, 18)}), gas ${r.gasUsed}`);
}

async function main() {
  await test.impersonateAccount({ address: OP });
  await test.setBalance({ address: OP, value: UNIT });
  const p = await buildPurchase(MIM, OP, (3n * PRIZE).toString());
  const sim = await simulatePurchase("https://rpc-gel.inkonchain.com", p);
  check(sim.ok, `buy simulated on Ink: ${formatEther(BigInt(p.amountIn))} ETH ≈ $${p.usdIn.toFixed(2)} via ${p.via.join("+")} ${sim.issues.join(" ")}`);
  const op = createWalletClient({ chain: ink, transport: http(F), account: OP });
  const b0 = await bal(OP);
  const rc = await pub.waitForTransactionReceipt({ hash: await op.sendTransaction({ to: p.tx.to, data: p.tx.data, value: BigInt(p.tx.value), gas: purchaseGasLimit(p, sim) }) });
  const got = (await bal(OP)) - b0;
  check(rc.status === "success" && got >= BigInt(p.minOut), `bought ${formatUnits(got, 18)} MIM (minimum ${formatUnits(BigInt(p.minOut), 18)})`);
  // Why would a transfer right after buying fail? Read the revert reason with an estimated gas limit.
  try {
    await pub.estimateContractGas({ address: MIM, abi: erc20Abi, functionName: "transfer", args: [POOL, PRIZE], account: OP });
    console.log("  info  gas estimate for wallet → pool succeeded");
  } catch (e) {
    console.log(`  info  gas estimate for wallet → pool fails: ${String(e instanceof Error ? (e as { shortMessage?: string }).shortMessage ?? e.message : e).split("\n")[0].slice(0, 200)}`);
  }
  await send(OP, POOL, PRIZE, "wallet → pool contract, 2M gas", 2_000_000n);
  await send(POOL, FRESH, PRIZE, "pool contract → fresh player (like a payout), 2M gas", 2_000_000n);
  await send(FRESH, DEAD, 1_000n * UNIT, "player → onward, 2M gas", 2_000_000n);
  await send(OP, POOL, PRIZE, "wallet → pool contract, estimated gas");
  await test.increaseTime({ seconds: 86_400 });
  await test.mine({ blocks: 1 });
  await send(OP, POOL, PRIZE, "wallet → pool again, 24 h later");
  console.log(fails ? `\n${fails} check(s) failed.` : "\nMIM TRANSFER CHECKS PASSED (fork only, nothing sent).");
  process.exit(fails ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
