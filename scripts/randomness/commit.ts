/**
 * Generates the operator's randomness secret and prints ONLY the public commitment.
 *   npm run randomness:commit -- --network ink --length 256
 * The secret is written to .secrets/entropy-<network>.json (git-ignored, mode 600) on THIS
 * machine and is never printed. Whoever holds it can pre-compute this edition's outcomes
 * together with the block producer, and losing it stalls the edition for good: back it up
 * offline and give it only to the revealer service.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bytesToHex } from "viem";
import { chainHead } from "../../src/domain/entropy";

const arg = (n: string, d?: string) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const network = arg("network", "local")!;
const length = Number(arg("length", "256"));
if (!["local", "sepolia", "ink"].includes(network) || !Number.isInteger(length) || length < 200 || length > 100_000) {
  console.error("Usage: commit --network local|sepolia|ink --length <200..100000>  (one chain element per draw; 200 capsules need at least 200)");
  process.exit(1);
}
const dir = path.resolve(import.meta.dirname, "../../.secrets");
const file = path.join(dir, `entropy-${network}.json`);
if (existsSync(file) && !process.argv.includes("--force")) {
  console.error(`${file} already exists. A committed chain must never be replaced once deployed. Pass --force only before deployment.`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
const secret = bytesToHex(randomBytes(32));
const head = chainHead(secret, length);
writeFileSync(file, JSON.stringify({ network, length, head, secret, createdAt: new Date().toISOString() }, null, 2) + "\n", { mode: 0o600 });
chmodSync(file, 0o600);
console.log(`Secret saved to .secrets/entropy-${network}.json (not shown, git-ignored).`);
console.log(`Public commitment for the deploy config:\n  "entropy": { "chainHead": "${head}", "chainLength": ${length} }`);
