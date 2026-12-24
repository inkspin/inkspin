/**
 * Where the Ink mainnet launch stands, read straight from the chain and the live site.
 *   npm run launch:status            print every step
 *   npm run launch:status -- --open  also open the dashboard in your browser
 * Read-only: it never signs or sends anything.
 */
import { exec } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { type Address, createPublicClient, getContractAddress, http } from "viem";
import { ink } from "viem/chains";
import { ENTROPY_KIND } from "../src/domain/entropy";
import { formatUnitsExact } from "../src/domain/units";
import { inkSpinEntropyAbi, inkSpinMachineAbi, mockErc20Abi } from "../src/lib/chain/generated";

const SITE = "https://inkspin.fun";
const ROOT = path.resolve(import.meta.dirname, "..");
const ledger = JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.ledger.json"), "utf8"));
const published = JSON.parse(readFileSync(path.join(ROOT, "deployments/ink.json"), "utf8"));
const OP = ledger.wallet as Address;
const pub = createPublicClient({ chain: ink, transport: http("https://rpc-gel.inkonchain.com", { timeout: 15_000, retryCount: 2 }) });
const tick = (ok: boolean) => (ok ? "✓" : "✗");

async function main() {
  const cfg = await fetch(`${SITE}/api/operator/config?network=ink`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.json());
  const [nonce, eth] = await Promise.all([pub.getTransactionCount({ address: OP }), pub.getBalance({ address: OP })]);
  const usd = (wei: bigint) => (cfg.ethUsd ? `$${((Number(wei) / 1e18) * cfg.ethUsd).toFixed(2)}` : "");
  console.log(`InkSpin launch status · ${new Date().toISOString()}\n`);
  console.log(`Operator wallet ${OP}: ${formatUnitsExact(eth, 18).slice(0, 9)} ETH ${usd(eth)} · ${nonce} transactions sent`);

  // Find the newest edition this wallet deployed whose randomness matches the site's secret.
  let machine: Address | null = null;
  for (let n = nonce - 1; n >= 0 && n >= nonce - 40; n--) {
    const a = getContractAddress({ from: OP, nonce: BigInt(n) });
    const kind = await pub.readContract({ address: a, abi: inkSpinEntropyAbi, functionName: "PROVIDER_KIND" }).catch(() => null);
    if (kind !== ENTROPY_KIND) continue;
    const commitment = await pub.readContract({ address: a, abi: inkSpinEntropyAbi, functionName: "commitment" });
    const revealed = await pub.readContract({ address: a, abi: inkSpinEntropyAbi, functionName: "revealedCount" });
    if (revealed === 0n && commitment.toLowerCase() !== cfg.entropy?.head?.toLowerCase()) continue;
    machine = await pub.readContract({ address: a, abi: inkSpinEntropyAbi, functionName: "consumer" });
    break;
  }
  const signerOk = machine ? (await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "eligibilitySigner" })).toLowerCase() === String(cfg.signer).toLowerCase() : false;
  const deployed = Boolean(machine && machine !== "0x0000000000000000000000000000000000000000" && signerOk);
  console.log(`\n${tick(deployed)} 1. Edition the site can run${deployed ? `: machine ${machine}` : ": not deployed yet (dashboard step 3)"}`);

  const revealerEth = BigInt(cfg.revealerBalance ?? 0);
  console.log(`${tick(revealerEth >= 150_000_000_000_000n)} 2. Reveal gas at ${cfg.revealer}: ${formatUnitsExact(revealerEth, 18)} ETH`);
  console.log(`${tick((cfg.eligibility?.countries ?? []).length > 0)} 3. Countries allowed to play: ${cfg.eligibility?.description ?? ((cfg.eligibility?.countries ?? []).join(", ") || "none set")}`);

  let funded = false;
  let open = false;
  if (deployed && machine) {
    const slots = await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "getSlots" });
    funded = true;
    for (const s of slots) {
      const meta = published.tokens.find((t: { address: string }) => t.address.toLowerCase() === s.token.toLowerCase());
      const need = BigInt(s.initialCount) * s.amountPerCapsule;
      const [inMachine, inWallet] = await Promise.all([
        pub.readContract({ address: s.token, abi: mockErc20Abi, functionName: "balanceOf", args: [machine] }),
        pub.readContract({ address: s.token, abi: mockErc20Abi, functionName: "balanceOf", args: [OP] }),
      ]);
      if (inMachine < need) funded = false;
      const d = meta?.decimals ?? 18;
      console.log(`   ${inMachine >= need ? "✓" : inMachine + inWallet >= need ? "…" : "✗"} ${String(meta?.symbol ?? s.token).padEnd(8)} machine ${formatUnitsExact(inMachine, d)} / ${formatUnitsExact(need, d)} · wallet ${formatUnitsExact(inWallet, d)}`);
    }
    open = (await pub.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "state" })) === 1;
  }
  console.log(`${tick(funded)} 4. Every prize bought and in the machine`);
  const live = deployed && machine && published.machine.toLowerCase() === machine.toLowerCase();
  console.log(`${tick(Boolean(live))} 5. Site serves this edition${live ? "" : " (Claude publishes it once it is deployed)"}`);
  console.log(`${tick(open)} 6. Edition open on chain`);
  console.log(open && live ? "\nSPINS ARE LIVE on inkspin.fun." : "\nNot live yet. Next steps are on the dashboard: " + `${SITE}/operator`);
  if (process.argv.includes("--open")) exec(`open ${SITE}/operator`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message.split("\n")[0] : e);
  process.exit(1);
});
