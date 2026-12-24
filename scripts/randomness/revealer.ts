/**
 * Revealer service for InkSpinEntropy. For every pending draw it pins the post-request block
 * hash, reveals the next hash-chain value and calls the permissionless finalize.
 *
 *   local:   npm run chain:provider            (uses Anvil test keys + the local test secret)
 *   other:   INKSPIN_NETWORK=ink INKSPIN_REVEALER_KEY=… npm run randomness:reveal
 *            (reads .secrets/entropy-<network>.json or INKSPIN_ENTROPY_SECRET; the key only
 *             pays gas — it has no privilege on any contract)
 * Env: INKSPIN_PROVIDER_DELAY_MS (extra wait), INKSPIN_PROVIDER_PAUSED=1 (simulate an outage).
 * It never prints the secret or the key. Run exactly one instance.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createPublicClient, createWalletClient, type Hex, http, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainHead, revealFor } from "../../src/domain/entropy";
import { deploymentSchema } from "../../src/lib/chain/deployment";
import { inkSpinEntropyAbi, inkSpinMachineAbi } from "../../src/lib/chain/generated";
import { ANVIL_KEYS, LOCAL_CHAIN_ID, LOCAL_ENTROPY_SEED, LOCAL_ROLES } from "../../src/lib/chain/local-keys";

const ROOT = path.resolve(import.meta.dirname, "../..");
const network = process.env.INKSPIN_NETWORK ?? "local";
const DELAY = Number(process.env.INKSPIN_PROVIDER_DELAY_MS ?? 0);
const PAUSED = process.env.INKSPIN_PROVIDER_PAUSED === "1";
/** Watchdog mode: only pins block hashes. Needs no secret; run it on a second machine. */
const PIN_ONLY = process.env.INKSPIN_PIN_ONLY === "1";
const RPCS: Record<string, string> = { local: process.env.INKSPIN_LOCAL_RPC ?? "http://127.0.0.1:8545", sepolia: "https://rpc-gel-sepolia.inkonchain.com", ink: "https://rpc-gel.inkonchain.com" };
const LOCAL_TEST_SECRET = keccak256(stringToHex(LOCAL_ENTROPY_SEED));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const dep = deploymentSchema.parse(JSON.parse(readFileSync(path.join(ROOT, "deployments", `${network}.json`), "utf8")));
  const rpc = dep.rpcUrl ?? RPCS[network];
  const pub = createPublicClient({ transport: http(rpc), pollingInterval: network === "local" ? 100 : 1000 });
  const chainId = await pub.getChainId();
  if (chainId !== dep.chainId) throw new Error(`RPC is chain ${chainId}, manifest is ${dep.chainId}. Refusing.`);

  let secret: Hex;
  let key: Hex;
  if (network === "local") {
    if (chainId !== LOCAL_CHAIN_ID) throw new Error("local keys are only for chain 31337");
    secret = LOCAL_TEST_SECRET;
    key = ANVIL_KEYS[LOCAL_ROLES.fulfiller];
  } else {
    const file = path.join(ROOT, ".secrets", `entropy-${network}.json`);
    const s = process.env.INKSPIN_ENTROPY_SECRET ?? (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).secret : undefined);
    const k = process.env.INKSPIN_REVEALER_KEY;
    if (!k || (!s && !PIN_ONLY)) throw new Error("Set INKSPIN_REVEALER_KEY and provide the entropy secret (.secrets file or INKSPIN_ENTROPY_SECRET).");
    secret = (s ?? `0x${"0".repeat(64)}`) as Hex;
    key = k as Hex;
  }
  const wallet = createWalletClient({ transport: http(rpc), account: privateKeyToAccount(key), chain: { id: chainId, name: network, nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } } });
  const E = { address: dep.provider, abi: inkSpinEntropyAbi } as const;
  const M = { address: dep.machine, abi: inkSpinMachineAbi } as const;

  const length = Number(await pub.readContract({ ...E, functionName: "chainLength" }));
  // Refuse to run with the wrong secret: the chain head must reproduce the on-chain commitment.
  const revealed = Number(await pub.readContract({ ...E, functionName: "revealedCount" }));
  const onchain = await pub.readContract({ ...E, functionName: "commitment" });
  const expected = revealed === 0 ? chainHead(secret, length) : revealFor(secret, length, revealed);
  if (!PIN_ONLY && expected.toLowerCase() !== onchain.toLowerCase()) throw new Error("The secret does not match the on-chain commitment. Refusing to run.");
  console.log(`Revealer for ${dep.provider} on chain ${chainId}: ${revealed}/${length} revealed${PAUSED ? " — PAUSED (not revealing)" : ""}${PIN_ONLY ? " — PIN-ONLY watchdog" : ""}. Ctrl+C to stop.`);

  const send = async (label: string, fn: () => Promise<Hex>) => {
    const hash = await fn();
    const rc = await pub.waitForTransactionReceipt({ hash });
    if (rc.status !== "success") throw new Error(`${label} reverted`);
    console.log(label);
  };

  for (;;) {
    try {
      const drawId = await pub.readContract({ ...M, functionName: "pendingDrawId" });
      if (drawId !== 0n && !PAUSED) {
        const draw = await pub.readContract({ ...M, functionName: "getDraw", args: [drawId] });
        if (draw.status === 1) {
          const [, blockNumber, pinnedHash, fulfilled] = await pub.readContract({ ...E, functionName: "getRequest", args: [draw.requestId] });
          const head = await pub.getBlockNumber();
          if (!fulfilled && head > BigInt(blockNumber) + 1n) {
            if (pinnedHash === `0x${"0".repeat(64)}`) await send(`draw ${drawId}: pinned block hash`, () => wallet.writeContract({ ...E, functionName: "pin", args: [draw.requestId] }));
            if (PIN_ONLY) continue;
            if (DELAY) await sleep(DELAY);
            const k = Number(draw.requestId);
            await send(`draw ${drawId}: revealed chain element ${k}/${length}`, () => wallet.writeContract({ ...E, functionName: "reveal", args: [draw.requestId, revealFor(secret, length, k)] }));
          }
        } else if (draw.status === 2 && !PIN_ONLY) {
          await send(`draw ${drawId}: finalized`, () => wallet.writeContract({ ...M, functionName: "finalize", args: [drawId] }));
        }
      }
    } catch (e) {
      console.error("revealer:", e instanceof Error ? e.message.split("\n")[0] : e);
    }
    await sleep(network === "local" ? 300 : 1500);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
