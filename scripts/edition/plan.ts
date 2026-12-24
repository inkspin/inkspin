/**
 * Plans a small edition that fits a prize budget, from live DEX Screener prices (read-only).
 *   npm run edition:plan -- --budget 40 [--value 4] [--price 5] [--edition 2] [--write]
 * --budget  USD you can spend on prize stock (not counting gas)
 * --value   target USD value inside each capsule (must be under the entry price)
 * It prints the capsule split, exact buy list and expected revenue, and with --write saves
 * contracts/config/ink-edition-<n>.json. It never buys, signs or sends anything.
 * Prices move: re-run right before buying, and buy at least the listed amounts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { evaluateEconomics, usd } from "../../src/domain/economics";
import { FIRST_PRESS } from "../../src/domain/manifest";
import { formatUnitsExact } from "../../src/domain/units";

const arg = (n: string, d: string) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d);
const budget = Number(arg("budget", "40"));
const value = Number(arg("value", "4"));
const price = Number(arg("price", "5"));
const edition = Number(arg("edition", "2"));
const ROOT = path.resolve(import.meta.dirname, "../..");
/** DEX Screener pair ids the founder chose for each token (price source only; never a reward address). */
const PAIRS: Record<string, string> = {
  HKT: "0xdc2f8c6d0a436fd2fb35c1003caf4acb25da7b58bd1475c7039917a30cb3ad59",
  SENTRY: "0x646984d72c4442f3c1e645020039bc2a8d7edb1e3683245b7b39c264ea8994af",
  BEAST: "0xd3230d19e1f2b9ea8b54cb8e16edc58b89fd004e",
  WIRED: "0x63a8a790907aa6e9e956c843a671f4221fe9c39ad383bd5690909ddfe0094bce",
  QUOTRON: "0x2edb48a4d01bf1cccd40410c6ed38efdc955bc8d8e8e73c535b7236611df4a5a",
};

interface Pair {
  pairAddress: string;
  priceUsd?: string;
  priceNative?: string;
  baseToken: { address: string; symbol: string };
  quoteToken: { symbol: string };
  liquidity?: { usd?: number };
}

async function main() {
  if (!(value > 0 && value < price)) throw new Error("--value must be positive and below the entry price");
  const res = await fetch(`https://api.dexscreener.com/latest/dex/pairs/ink/${Object.values(PAIRS).join(",")}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`DEX Screener returned ${res.status}`);
  const pairs: Pair[] = (await res.json()).pairs ?? [];
  const slots = FIRST_PRESS.slots;
  const total = Math.floor(budget / value);
  if (total < slots.length) throw new Error(`A budget of $${budget} buys ${total} capsules at $${value}; at least ${slots.length} are needed for one of each token.`);

  // Split capsules by the design weights, at least one each.
  const weights = slots.map((s) => s.initialCount);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const counts = slots.map(() => 1);
  const want = weights.map((w) => (w / wsum) * total);
  for (let left = total - slots.length; left > 0; left--) {
    let best = 0;
    for (let i = 1; i < slots.length; i++) if (want[i] - counts[i] > want[best] - counts[best]) best = i;
    counts[best]++;
  }

  let ethUsd = 0;
  const rows = slots.map((s, i) => {
    const p = pairs.find((x) => x.pairAddress.toLowerCase() === PAIRS[s.symbol].toLowerCase());
    if (!p?.priceUsd) throw new Error(`No live price for ${s.symbol}. Nothing is assumed; try again later.`);
    if (p.baseToken.address.toLowerCase() !== s.candidateAddress.toLowerCase()) throw new Error(`${s.symbol}: the pair's token ${p.baseToken.address} is not the edition's contract. Stopping.`);
    const px = Number(p.priceUsd);
    if (ethUsd === 0 && /^W?ETH$/.test(p.quoteToken.symbol) && p.priceNative) ethUsd = px / Number(p.priceNative);
    // Round units DOWN to 3 significant figures so a capsule never costs more than the target.
    const exact = value / px;
    const mag = 10 ** (Math.floor(Math.log10(exact)) - 2);
    const units = Math.floor(exact / mag) * mag;
    const places = Math.max(0, -Math.floor(Math.log10(mag)));
    const fixed = units.toFixed(places);
    const unitsStr = places > 0 ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed;
    const [w, f = ""] = unitsStr.split(".");
    const rawPer = BigInt(w + f.padEnd(s.decimals, "0"));
    return { s, count: counts[i], px, unitsStr, rawPer, costPer: units * px, liq: p.liquidity?.usd ?? 0 };
  });

  const stock = rows.reduce((a, r) => a + r.costPer * r.count, 0);
  const econ = evaluateEconomics(rows.map((r) => ({ symbol: r.s.symbol, count: r.count, costUsdPerCapsule: r.costPer.toFixed(6) })), String(price), 0);
  console.log(`\nEdition ${edition}: ${total} capsules · $${price} a spin · about $${value} inside each · prices from DEX Screener at ${new Date().toISOString()}\n`);
  console.log("token    capsules  per capsule     buy at least        price      cost   pool liquidity");
  for (const r of rows) {
    const buy = formatUnitsExact(r.rawPer * BigInt(r.count), r.s.decimals);
    console.log(`${r.s.symbol.padEnd(8)} ${String(r.count).padStart(8)}  ${r.unitsStr.padStart(11)}  ${buy.padStart(15)}  $${r.px.toPrecision(4).padStart(9)}  $${(r.costPer * r.count).toFixed(2).padStart(6)}   $${Math.round(r.liq).toLocaleString()}`);
  }
  console.log(`\nPrize stock to buy:      $${stock.toFixed(2)}  (plus swap fees and slippage)`);
  console.log(`Revenue if it sells out: ${usd(econ.revenueAtSelloutMicro)}`);
  console.log(`Left after prizes:       $${(price * total - stock).toFixed(2)}  (before gas)`);
  console.log(`Never behind after any spin: ${econ.strictOk ? "yes, every capsule costs less than the entry price" : "NO"}`);
  if (ethUsd > 0) console.log(`ETH is about $${ethUsd.toFixed(0)} by the same listing.`);

  if (process.argv.includes("--write")) {
    const base = JSON.parse(readFileSync(path.join(ROOT, "contracts/config/ink.json"), "utf8"));
    const closesAt = Math.floor(Date.now() / 1000) + 21 * 86400;
    const cfg = {
      ...base,
      _comment: `Ink mainnet starter edition ${edition}: ${total} capsules sized for a $${budget} prize budget on ${new Date().toISOString().slice(0, 10)}. chainHead must come from npm run randomness:commit for THIS edition. Never put a key or the secret here.`,
      editionId: "0x" + edition.toString(16).padStart(64, "0"),
      entropy: { ...base.entropy, chainHead: "REPLACE_WITH_COMMITMENT", chainLength: 256 },
      perWalletLimit: Math.max(1, Math.min(3, Math.floor(total / 3))),
      closesAt,
      slots: rows.map((r) => ({ token: r.s.candidateAddress, amountPerCapsule: r.rawPer.toString(), initialCount: r.count })),
    };
    const out = path.join(ROOT, `contracts/config/ink-edition-${edition}.json`);
    writeFileSync(out, JSON.stringify(cfg, null, 2) + "\n");
    console.log(`\nWrote ${path.relative(ROOT, out)} (closes ${new Date(closesAt * 1000).toISOString().slice(0, 10)}, ${cfg.perWalletLimit} spins per wallet).`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
