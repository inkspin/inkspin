/**
 * Creates the site's own server secrets for Ink mainnet (once) and prints only public facts.
 *   npx tsx scripts/server-secrets.ts            create if missing; print addresses + commitment
 *   npx tsx scripts/server-secrets.ts --value X  print one secret value to stdout, for piping
 *                                                 straight into `vercel env add` (never shown)
 * The server key signs player permissions and pays reveal gas. It is NOT the operator's wallet
 * key and holds only a little gas money. Stored in .secrets/server-ink.json (git-ignored, 600).
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bytesToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainHead } from "../src/domain/entropy";

const dir = path.resolve(import.meta.dirname, "../.secrets");
const file = path.join(dir, "server-ink.json");
if (!existsSync(file)) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify({ serverKey: bytesToHex(randomBytes(32)), entropySecret: bytesToHex(randomBytes(32)), entropyLength: 256, createdAt: new Date().toISOString() }, null, 2) + "\n", { mode: 0o600 });
  chmodSync(file, 0o600);
}
const s = JSON.parse(readFileSync(file, "utf8")) as { serverKey: `0x${string}`; entropySecret: `0x${string}`; entropyLength: number };
const i = process.argv.indexOf("--value");
if (i > 0) {
  const name = process.argv[i + 1];
  const map: Record<string, string> = {
    INKSPIN_ELIGIBILITY_SIGNER_KEY: s.serverKey,
    INKSPIN_REVEALER_KEY: s.serverKey,
    INKSPIN_ENTROPY_SECRET: s.entropySecret,
    INKSPIN_ENTROPY_LENGTH: String(s.entropyLength),
  };
  if (!map[name]) throw new Error(`unknown value ${name}`);
  process.stdout.write(map[name]);
} else {
  console.log(`server address (signer + revealer): ${privateKeyToAccount(s.serverKey).address}`);
  console.log(`randomness commitment: ${chainHead(s.entropySecret, s.entropyLength)} (${s.entropyLength} values)`);
  console.log("Secrets are in .secrets/server-ink.json (not shown). Back this file up offline.");
}
