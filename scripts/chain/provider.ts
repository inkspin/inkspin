/**
 * LOCAL test randomness provider bot. Watches the mock provider for requests, waits
 * (asynchronous on purpose), delivers a random word, then calls the permissionless finalize.
 * Set INKSPIN_PROVIDER_DELAY_MS to change the delay, or INKSPIN_PROVIDER_PAUSED=1 to
 * simulate an unresponsive provider (for timeout and recovery testing).
 */
import { randomBytes } from "node:crypto";
import { bytesToBigInt } from "viem";
import { inkSpinMachineAbi, mockRandomnessProviderAbi } from "../../src/lib/chain/generated";
import { LOCAL_ROLES } from "../../src/lib/chain/local-keys";
import { assertLocalChain, loadLocalDeployment, publicClient, wallet } from "./common";

const DELAY = Number(process.env.INKSPIN_PROVIDER_DELAY_MS ?? 2500);
const PAUSED = process.env.INKSPIN_PROVIDER_PAUSED === "1";

async function main() {
  await assertLocalChain();
  const dep = loadLocalDeployment();
  const fulfiller = wallet(LOCAL_ROLES.fulfiller);
  const done = new Set<string>();
  console.log(`Mock provider bot watching ${dep.provider} (delay ${DELAY} ms${PAUSED ? ", PAUSED: not fulfilling" : ""}). Ctrl+C to stop.`);

  for (;;) {
    try {
      const drawId = await publicClient.readContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: "pendingDrawId" });
      if (drawId !== 0n && !PAUSED) {
        const draw = await publicClient.readContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: "getDraw", args: [drawId] });
        const key = `${drawId}:${draw.status}`;
        if (!done.has(key)) {
          if (draw.status === 1) {
            await new Promise((r) => setTimeout(r, DELAY));
            const word = bytesToBigInt(randomBytes(32));
            const h = await fulfiller.writeContract({ address: dep.provider, abi: mockRandomnessProviderAbi, functionName: "fulfill", args: [draw.requestId, word] });
            await publicClient.waitForTransactionReceipt({ hash: h });
            console.log(`draw ${drawId}: delivered word for request ${draw.requestId}`);
          } else if (draw.status === 2) {
            const h = await fulfiller.writeContract({ address: dep.machine, abi: inkSpinMachineAbi, functionName: "finalize", args: [drawId] });
            await publicClient.waitForTransactionReceipt({ hash: h });
            console.log(`draw ${drawId}: finalized`);
          }
          done.add(key);
        }
      }
    } catch (e) {
      console.error("provider bot:", e instanceof Error ? e.message.split("\n")[0] : e);
    }
    await new Promise((r) => setTimeout(r, 400));
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
