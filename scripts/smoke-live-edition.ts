/**
 * Spin the PUBLISHED Ink edition end to end on a LOCAL fork, using the site's real server key and
 * randomness secret, to prove the live configuration works before players use it. Nothing is
 * sent to the real network.
 *   anvil --fork-url https://rpc-gel.inkonchain.com --port 8548     (in another terminal)
 *   npx tsx scripts/smoke-live-edition.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { type Address, createPublicClient, createTestClient, createWalletClient, type Hex, http, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ink as inkChain } from "viem/chains";
import { verifyDrawOnChain, verifyEntropyProof } from "../src/adapters/chain/replayChain";
import { formatUnitsExact } from "../src/domain/units";
import { deploymentSchema } from "../src/lib/chain/deployment";
import { inkSpinMachineAbi, mockErc20Abi } from "../src/lib/chain/generated";
import { buildPurchase, purchaseGasLimit, simulatePurchase } from "../src/lib/server/kyber";
import { advanceDraw } from "../src/lib/server/reveal";

const FORK = "http://127.0.0.1:8548";
const ink = { ...inkChain, fees: { maxPriorityFeePerGas: 1_000_000n } };
const ROOT = path.resolve(import.meta.dirname, "..");
const dep = deploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.json"), "utf8")));
const sec = JSON.parse(readFileSync(path.join(ROOT, ".secrets/server-ink.json"), "utf8")) as { serverKey: Hex; entropySecret: Hex };
const pub = createPublicClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), pollingInterval: 100 }) as PublicClient;
const test = createTestClient({ chain: ink, mode: "anvil", transport: http(FORK, { timeout: 90_000 }) });
const server = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), account: privateKeyToAccount(sec.serverKey) });
const player = createWalletClient({ chain: ink, transport: http(FORK, { timeout: 90_000 }), account: privateKeyToAccount("0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6") });
const M = { address: dep.machine, abi: inkSpinMachineAbi } as const;
let failures = 0;
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};
const mine = async (hash: Hex) => {
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error(`reverted ${hash}`);
};
const bal = (t: Address, a: Address) => pub.readContract({ address: t, abi: mockErc20Abi, functionName: "balanceOf", args: [a] });

async function main() {
  check((await pub.getChainId()) === 57073, "fork of Ink mainnet");
  check((await pub.readContract({ ...M, functionName: "state" })) === 1, `published machine ${dep.machine} is open`);
  check((await pub.readContract({ ...M, functionName: "eligibilitySigner" })).toLowerCase() === server.account.address.toLowerCase(), "the site's server key is the machine's permission signer");

  await test.setBalance({ address: player.account.address, value: 10n ** 17n });
  // Pay with ETH exactly as /api/spin/quote quotes it: the player starts with no USDC.
  check((await bal(dep.entry.token, player.account.address)) === 0n, "player starts with no USDC");
  const pu = await buildPurchase(dep.entry.token, player.account.address, dep.entry.price, 50, 30);
  const sim = await simulatePurchase(FORK, pu, 120_000);
  check(sim.ok, `ETH payment quote simulates cleanly: ${formatUnitsExact(BigInt(pu.amountIn), 18)} ETH ≈ $${pu.usdIn.toFixed(2)} for 5 USDC`);
  await mine(await player.sendTransaction({ to: pu.tx.to, data: pu.tx.data, value: BigInt(pu.tx.value), gas: purchaseGasLimit(pu, sim) }));
  const usdcAfterSwap = await bal(dep.entry.token, player.account.address);
  check(usdcAfterSwap >= BigInt(dep.entry.price), `swap delivered ${formatUnitsExact(usdcAfterSwap, 6)} USDC (needs 5)`);
  await mine(await player.writeContract({ address: dep.entry.token, abi: mockErc20Abi, functionName: "approve", args: [dep.machine, BigInt(dep.entry.price)] }));

  // The permission exactly as /api/authorization signs it.
  const revision = await pub.readContract({ ...M, functionName: "inventoryRevision" });
  const expiry = (await pub.getBlock()).timestamp + 300n;
  const signature = await server.account.signTypedData({
    domain: { name: "InkSpinMachine", version: "1", chainId: 57073, verifyingContract: dep.machine },
    types: { DrawAuthorization: [{ name: "player", type: "address" }, { name: "editionId", type: "bytes32" }, { name: "nonce", type: "uint256" }, { name: "expiry", type: "uint64" }] },
    primaryType: "DrawAuthorization",
    message: { player: player.account.address, editionId: dep.editionId, nonce: 0n, expiry },
  });
  const usdc0 = await bal(dep.entry.token, player.account.address);
  await mine(await player.writeContract({ ...M, functionName: "requestDraw", args: [revision, 0n, expiry, signature] }));
  check(usdc0 - (await bal(dep.entry.token, player.account.address)) === BigInt(dep.entry.price), "a player spins for exactly 5 USDC with a server-signed permission");

  // anvil checks gas against a 30M-gas worst case; give the server key test ETH on the fork only.
  await test.setBalance({ address: server.account.address, value: 10n ** 17n });
  const states: string[] = [];
  for (let i = 0; i < 6; i++) {
    const r = await advanceDraw({ pub, wallet: server, machine: dep.machine, provider: dep.provider, machineCodeHash: dep.bytecodeHashes.machine, secret: sec.entropySecret });
    states.push(r.state);
    if (r.state === "finalized") break;
    if (r.state === "waiting-block") await test.mine({ blocks: 1 });
  }
  check(states.at(-1) === "finalized", `the site's real secret reveals and settles the draw (${states.join(" → ")})`);

  const draw = await pub.readContract({ ...M, functionName: "getDraw", args: [1n] });
  const t = dep.tokens.find((x) => x.address.toLowerCase() === draw.token.toLowerCase())!;
  const p0 = await bal(draw.token, player.account.address);
  await mine(await player.writeContract({ ...M, functionName: "claim", args: [1n] }));
  check((await bal(draw.token, player.account.address)) - p0 === draw.amount, `the player claims exactly ${formatUnitsExact(draw.amount, t.decimals)} ${t.symbol}`);
  const v = await verifyDrawOnChain(pub, dep.machine, BigInt(dep.deploymentBlock), 1n);
  const proof = await verifyEntropyProof(pub, dep.provider, dep.machine, BigInt(dep.deploymentBlock), v.requestId!, v.word!);
  check(v.ok && proof.ok, "the public verifier reproduces the draw and checks the randomness proof");
  check((await pub.readContract({ ...M, functionName: "revenueAvailable" })) === BigInt(dep.entry.price), "the 5 USDC becomes revenue your wallet can withdraw");
  console.log(failures ? `\n${failures} check(s) failed.` : "\nLIVE EDITION SMOKE TEST PASSED (on a fork; nothing sent to Ink).");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error("SMOKE TEST ERROR:", e instanceof Error ? e.message.split("\n").slice(0, 4).join(" ") : e);
  process.exit(1);
});
