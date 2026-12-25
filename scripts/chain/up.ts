/** One command: start Anvil with 1 s blocks (if nothing is on the port), seed, run the randomness revealer. */
import { spawn } from "node:child_process";
import { RPC } from "./common";

const port = new URL(RPC).port || "8545";

async function up(): Promise<boolean> {
  try {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) });
    return r.ok;
  } catch {
    return false;
  }
}

function run(cmd: string, args: string[]) {
  return spawn(cmd, args, { stdio: "inherit", env: process.env });
}

async function main() {
  const children: ReturnType<typeof spawn>[] = [];
  const stop = () => children.forEach((c) => c.kill("SIGTERM"));
  process.on("SIGINT", () => {
    stop();
    process.exit(0);
  });
  if (await up()) {
    console.log(`Using the chain already listening on ${RPC}.`);
  } else {
    console.log(`Starting anvil on port ${port}…`);
    children.push(spawn("anvil", ["--chain-id", "31337", "--port", port, "--block-time", "1", "--silent"], { stdio: "inherit" }));
    for (let i = 0; i < 50 && !(await up()); i++) await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise<void>((resolve, reject) => run("npx", ["tsx", "scripts/chain/seed.ts"]).on("exit", (c) => (c === 0 ? resolve() : reject(new Error("seed failed")))));
  await new Promise<void>((resolve, reject) => run("npx", ["tsx", "scripts/chain/seed-pool.ts"]).on("exit", (c) => (c === 0 ? resolve() : reject(new Error("pool seed failed")))));
  children.push(run("npx", ["tsx", "scripts/randomness/revealer.ts"]));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
