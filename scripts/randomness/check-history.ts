/**
 * Proves, on the REAL Ink network and without sending anything, that the randomness contract in
 * this repo can still pin and reveal a request whose block is far older than 256 blocks, by
 * reading Ink's EIP-2935 block-hash history contract.
 *
 *   npx tsx scripts/randomness/check-history.ts
 *
 * How: one read-only `eth_simulateV1` call runs the compiled contract code at a scratch address
 * with its storage set to "request 1 was made N blocks ago", then calls reveal() and reads the
 * request back. Ink's own node executes it, so the history contract is the real one. Local forks
 * cannot test this: anvil does not maintain the EIP-2935 history for blocks it mines.
 */
import { createPublicClient, decodeFunctionResult, encodeAbiParameters, encodeFunctionData, type Hex, http, keccak256, numberToHex, pad, toHex } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { readFileSync } from "node:fs";
import { inkSpinEntropyAbi } from "../../src/lib/chain/generated";
import { CHAINS, RPC_URLS } from "../../src/lib/chain/networks";

const ENTROPY = "0x00000000000000000000000000000000c0ffee01" as const; // scratch address, simulation only
const CONSUMER = "0x00000000000000000000000000000000c0ffee02" as const; // code 0x00: accepts the callback
const CALLER = "0x00000000000000000000000000000000c0ffee03" as const;
const LIVE_EDITION3_ENTROPY = "0x25c4C3Ff780f023993B9b5B33FE50a6C6b7eEe70" as const; // 256-block version

const pub = createPublicClient({ chain: CHAINS.ink, transport: http(RPC_URLS.ink[0], { timeout: 20_000 }) });

const slot = (n: bigint) => pad(toHex(n), { size: 32 });
const requestSlot = (id: bigint, field: bigint) => toHex(BigInt(keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [id, 4n]))) + field, { size: 32 });

type CallResult = { status: string; returnData: Hex; error?: { message?: string } };

async function scenario(code: Hex, blocksAgo: bigint) {
  const head = await pub.getBlockNumber({ cacheTime: 0 });
  const reqBlock = head - blocksAgo;
  const secret = generatePrivateKey();
  const commitment = keccak256(encodeAbiParameters([{ type: "bytes32" }], [secret]));
  // Request struct: slot0 = consumer (low 160 bits) | blockNumber (next 64 bits); slot1 pinnedHash; slot2 fulfilled
  const packed = pad(toHex((reqBlock << 160n) | BigInt(CONSUMER)), { size: 32 });
  const state: Record<Hex, Hex> = {
    [slot(0n)]: commitment,
    [slot(1n)]: pad(CONSUMER, { size: 32 }),
    [slot(2n)]: slot(0n),
    [slot(3n)]: slot(2n),
    [requestSlot(1n, 0n)]: packed,
  };
  const calls = [
    { from: CALLER, to: ENTROPY, data: encodeFunctionData({ abi: inkSpinEntropyAbi, functionName: "reveal", args: [1n, secret] }) },
    { from: CALLER, to: ENTROPY, data: encodeFunctionData({ abi: inkSpinEntropyAbi, functionName: "getRequest", args: [1n] }) },
  ];
  const res = (await pub.request({
    method: "eth_simulateV1" as never,
    params: [{ blockStateCalls: [{ stateOverrides: { [ENTROPY]: { code, state }, [CONSUMER]: { code: "0x00" } }, calls }], validation: false }, numberToHex(head)] as never,
  })) as { calls: CallResult[] }[];
  const [reveal, read] = res[0].calls;
  const realHash = (await pub.getBlock({ blockNumber: reqBlock + 1n })).hash;
  let pinned: Hex | undefined;
  let fulfilled = false;
  if (read.status === "0x1") {
    const out = decodeFunctionResult({ abi: inkSpinEntropyAbi, functionName: "getRequest", data: read.returnData }) as readonly [Hex, bigint, Hex, boolean];
    pinned = out[2];
    fulfilled = out[3];
  }
  return { reqBlock, revealOk: reveal.status === "0x1", fulfilled, pinned, realHash };
}

let failures = 0;
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? "✓" : "✗"} ${label}`);
  if (!ok) failures++;
};

// Runtime code as compiled in this repo (immutables read as zero; reveal() does not use them).
const code = JSON.parse(readFileSync(new URL("../../contracts/out/InkSpinEntropy.sol/InkSpinEntropy.json", import.meta.url), "utf8")).deployedBytecode.object as Hex;
const window = decodeFunctionResult({
  abi: inkSpinEntropyAbi,
  functionName: "pinWindow",
  data: (
    (await pub.request({ method: "eth_simulateV1" as never, params: [{ blockStateCalls: [{ stateOverrides: { [ENTROPY]: { code } }, calls: [{ from: CALLER, to: ENTROPY, data: encodeFunctionData({ abi: inkSpinEntropyAbi, functionName: "pinWindow" }) }] }] }, "latest"] as never })) as { calls: CallResult[] }[]
  )[0].calls[0].returnData,
}) as bigint;
check(window === 8191n, `new contract reports an 8191-block pin window on Ink (got ${window})`);

const fresh = await scenario(code, 30n);
check(fresh.revealOk && fresh.fulfilled && fresh.pinned === fresh.realHash, `request 30 blocks old: revealed, pinned hash equals Ink's hash of block ${fresh.reqBlock + 1n}`);

const late = await scenario(code, 1_000n);
check(late.revealOk && late.fulfilled && late.pinned === late.realHash, `request 1,000 blocks old (past the old 256-block limit): revealed from the history contract, hash matches block ${late.reqBlock + 1n}`);

const veryLate = await scenario(code, 8_000n);
check(veryLate.revealOk && veryLate.pinned === veryLate.realHash, `request 8,000 blocks old (~2.2 h): still revealed with the correct hash`);

const gone = await scenario(code, 9_000n);
check(!gone.revealOk, "request 9,000 blocks old (outside the window): reveal refused, no hash invented");

const oldCode = await pub.getCode({ address: LIVE_EDITION3_ENTROPY });
const oldLate = await scenario(oldCode!, 1_000n);
check(!oldLate.revealOk, "control: edition 3's deployed randomness contract cannot reveal a 1,000-block-old request");

console.log(failures ? `\n${failures} check(s) failed.` : "\nHISTORY CHECK PASSED on Ink mainnet (read-only simulation; nothing was sent).");
process.exit(failures ? 1 : 0);
