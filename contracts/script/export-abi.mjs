#!/usr/bin/env node
// Dependency-free export of Foundry artifacts to a typed TypeScript module.
// Usage (from anywhere):  node contracts/script/export-abi.mjs
// Requires `forge build` to have produced contracts/out first.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const contractsDir = resolve(here, "..");
const outDir = join(contractsDir, "out");
const target = resolve(contractsDir, "..", "src", "lib", "chain", "generated.ts");

const ABI_VERSION = "1";

/** [export prefix, artifact path relative to out/] */
const CONTRACTS = [
  ["inkSpinMachine", "InkSpinMachine.sol/InkSpinMachine.json"],
  ["inkSpinEntropy", "InkSpinEntropy.sol/InkSpinEntropy.json"],
  ["inkSpinPool", "InkSpinPool.sol/InkSpinPool.json"],
  ["inkSpinRandom", "InkSpinRandom.sol/InkSpinRandom.json"],
  ["mockRandomnessProvider", "MockRandomnessProvider.sol/MockRandomnessProvider.json"],
  ["mockErc20", "MockERC20.sol/MockERC20.json"],
];

function load(rel) {
  const file = join(outDir, rel);
  if (!existsSync(file)) {
    console.error(`Missing artifact ${file}. Run "forge build" in contracts/ first.`);
    process.exit(1);
  }
  const artifact = JSON.parse(readFileSync(file, "utf8"));
  const abi = artifact.abi;
  const bytecode = artifact.bytecode?.object;
  if (!Array.isArray(abi) || typeof bytecode !== "string" || !/^0x[0-9a-fA-F]+$/.test(bytecode)) {
    console.error(`Artifact ${file} has no ABI or linked creation bytecode.`);
    process.exit(1);
  }
  return { abi, bytecode };
}

let out = "";
out += "// GENERATED FILE - DO NOT EDIT.\n";
out += "// Source: contracts/out (Foundry). Regenerate with: node contracts/script/export-abi.mjs\n";
out += "// Plain data only: ABIs and creation bytecode as hex strings.\n";
out += "// Mock* exports are test-only and must never be deployed to Ink mainnet.\n\n";
out += `export const ABI_VERSION = ${JSON.stringify(ABI_VERSION)} as const;\n\n`;

for (const [name, rel] of CONTRACTS) {
  const { abi, bytecode } = load(rel);
  out += `export const ${name}Abi = ${JSON.stringify(abi, null, 2)} as const;\n\n`;
  out += `export const ${name}Bytecode = ${JSON.stringify(bytecode)} as const;\n\n`;
}

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, out);
console.log(`Wrote ${target} (${out.length} bytes, ABI_VERSION ${ABI_VERSION})`);
