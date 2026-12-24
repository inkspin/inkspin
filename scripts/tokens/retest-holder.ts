/**
 * Re-test a token's transfer behaviour on a LOCAL anvil fork of Ink using a REAL holder's
 * balance (impersonated on the fork only; no public transaction is ever sent).
 *   tsx scripts/tokens/retest-holder.ts <SYMBOL> <token> <holder> <wholeUnits> [forkRpc]
 * Path tested: holder → vault (an address WITH code, like the machine) → fresh wallet → onward,
 * with exact balance deltas at every hop, then again after 24 h of fork time.
 */
import { createPublicClient, createTestClient, erc20Abi, http, parseUnits } from "viem";

const [symbol, token, holder, units, rpc = "http://127.0.0.1:8547"] = process.argv.slice(2) as [string, `0x${string}`, `0x${string}`, string, string?];
const pub = createPublicClient({ transport: http(rpc) });
const test = createTestClient({ mode: "anvil", transport: http(rpc) });
const VAULT = "0x00000000000000000000000000000000000fa017" as const;
const A = "0x00000000000000000000000000000000000a11ce" as const;
const B = "0x0000000000000000000000000000000000000b0b" as const;
const bal = (a: `0x${string}`) => pub.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [a] });

async function move(label: string, from: `0x${string}`, to: `0x${string}`, amount: bigint): Promise<boolean> {
  await test.impersonateAccount({ address: from });
  await test.setBalance({ address: from, value: 10n ** 18n });
  const [f0, t0] = await Promise.all([bal(from), bal(to)]);
  try {
    const hash = await test.request({ method: "eth_sendTransaction" as never, params: [{ from, to: token, data: (await import("viem")).encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, amount] }) }] as never });
    const rc = await pub.waitForTransactionReceipt({ hash: hash as `0x${string}`, pollingInterval: 100 });
    if (rc.status !== "success") {
      console.log(`  FAIL  ${label}: transaction reverted`);
      return false;
    }
  } catch (e) {
    console.log(`  FAIL  ${label}: ${String(e instanceof Error ? e.message : e).split("\n")[0].slice(0, 160)}`);
    return false;
  }
  const [f1, t1] = await Promise.all([bal(from), bal(to)]);
  const ok = f0 - f1 === amount && t1 - t0 === amount;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}: sent ${amount}, sender −${f0 - f1}, recipient +${t1 - t0}`);
  return ok;
}

const decimals = await pub.readContract({ address: token, abi: erc20Abi, functionName: "decimals" });
const amount = parseUnits(units, decimals);
console.log(`${symbol} ${token} · fork chain ${await pub.getChainId()} block ${await pub.getBlockNumber()} · holder ${holder} holds ${await bal(holder)} · testing ${units}`);
await test.setCode({ address: VAULT, bytecode: "0x00" }); // the vault is a contract, like the machine
let ok = await move("holder → vault (contract)", holder, VAULT, amount);
ok = ok && (await move("vault → fresh wallet (a claim)", VAULT, A, amount / 2n));
ok = ok && (await move("fresh wallet → onward", A, B, amount / 4n));
await test.increaseTime({ seconds: 86400 });
await test.mine({ blocks: 1 });
const before = await bal(VAULT);
ok = ok && (await move("vault → fresh wallet after 24 h", VAULT, A, amount / 4n));
console.log(`  vault balance unchanged while idle: ${before === amount - amount / 2n ? "yes" : "NO (rebasing?)"}`);
console.log(ok ? `RESULT ${symbol}: PASSED with a real holder at this size` : `RESULT ${symbol}: FAILED`);
process.exit(ok ? 0 : 1);
