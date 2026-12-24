/**
 * What the prize stock in deployments/ink.json costs to buy right now, at executable KyberSwap
 * prices (including the 3% slippage limit and 2% cushion the dashboard uses). Read-only.
 *   npx tsx scripts/edition/cost.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { buildPurchase, ethUsd } from "../../src/lib/server/kyber";

const dep = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../deployments/ink.json"), "utf8"));
const ledger = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../deployments/ink.ledger.json"), "utf8"));
const px = await ethUsd(dep.entry.token);
let total = 0;
for (const t of dep.tokens) {
  const need = BigInt(t.amountPerCapsule) * BigInt(t.initialCount);
  try {
    const p = await buildPurchase(t.address, ledger.wallet, need.toString());
    total += p.usdIn;
    console.log(`${t.symbol.padEnd(8)} ${String(t.initialCount).padStart(2)} capsules  $${p.usdIn.toFixed(2).padStart(6)}  ($${(p.usdIn / t.initialCount).toFixed(2)} per capsule, via ${p.via.join("+")})`);
  } catch (e) {
    console.log(`${t.symbol.padEnd(8)} no quote: ${e instanceof Error ? e.message : e}`);
    total = Number.NaN;
  }
}
const spent = ledger.entries.reduce((a: number, e: { feeWei: string }) => a + Number(e.feeWei), 0) / 1e18;
const capsules = dep.tokens.reduce((a: number, t: { initialCount: number }) => a + t.initialCount, 0);
console.log(`\nPrize stock now: $${total.toFixed(2)}   Already spent on gas: $${px ? (spent * px).toFixed(2) : "?"}   ETH ≈ $${px?.toFixed(0)}`);
console.log(`Revenue if all ${capsules} capsules sell at $5: $${(5 * capsules).toFixed(2)}`);
