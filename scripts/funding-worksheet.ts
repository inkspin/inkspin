/** Prints the exact First Press funding worksheet (design-seed quantities) as Markdown. */
import { FIRST_PRESS } from "../src/domain/manifest";
import { formatUnitsExact, requiredInventory } from "../src/domain/units";

console.log("| # | Token | Candidate contract (Ink 57073) | Decimals | Capsules | Units per capsule | Raw per capsule | Required units | Required raw |");
console.log("| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |");
FIRST_PRESS.slots.forEach((s, i) => {
  const req = requiredInventory(s.initialCount, s.demoAmount);
  console.log(`| ${i + 1} | ${s.symbol} | \`${s.candidateAddress}\` | ${s.decimals} | ${s.initialCount} | ${formatUnitsExact(s.demoAmount, s.decimals)} | ${s.demoAmount} | ${formatUnitsExact(req, s.decimals)} | ${req} |`);
});
