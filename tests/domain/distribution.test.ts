import { describe, expect, it } from "vitest";
import { applyDraw, hopperPopulation, oddsFor, percentString, selectSlot, tierCounts, tierOdds, unbiasedBelow } from "@/domain/inventory";
import { FIRST_PRESS, parseUnitsExact, TOTAL_CAPSULES, validateEdition } from "@/domain/manifest";
import { formatAmount, formatUnitsExact, requiredInventory } from "@/domain/units";
import { prng } from "@/machine/physics";

const counts0 = FIRST_PRESS.slots.map((s) => s.initialCount);
const sym = (i: number) => FIRST_PRESS.slots[i].symbol;

const N = FIRST_PRESS.slots.length;
const LAST = N - 1;

describe("First Press manifest", () => {
  it("has 5 unique addresses, symbols and slugs", () => {
    expect(FIRST_PRESS.slots.map((s) => s.symbol)).toEqual(["HKT", "SENTRY", "BEAST", "WIRED", "QUOTRON"]);
    for (const k of ["candidateAddress", "symbol", "slug"] as const) {
      expect(new Set(FIRST_PRESS.slots.map((s) => s[k].toLowerCase())).size).toBe(5);
    }
  });
  it("has 200 capsules and tier counts 120/45/25/10", () => {
    expect(TOTAL_CAPSULES).toBe(200);
    expect(counts0).toEqual([60, 60, 45, 25, 10]);
    expect(tierCounts(FIRST_PRESS.slots.map((s) => ({ tier: s.tier, remaining: s.initialCount })))).toEqual({ common: 120, rare: 45, epic: 25, legendary: 10 });
  });
  it("starting odds sum to exactly 100%", () => {
    expect(counts0.reduce((a, c) => a + c, 0)).toBe(200);
    expect(counts0.map((c) => oddsFor(c, 200).percent)).toEqual(["30%", "30%", "22.5%", "12.5%", "5%"]);
    const tiers = tierOdds(FIRST_PRESS.slots.map((s) => ({ tier: s.tier, remaining: s.initialCount })));
    expect(tiers.map((t) => t.percent)).toEqual(["60%", "22.5%", "12.5%", "5%"]);
  });
  it("every capsule is sized under the $5 entry price at the captured prices", () => {
    expect(FIRST_PRESS.slots.every((s) => s.group === "community")).toBe(true);
    expect(FIRST_PRESS.slots.every((s) => s.decimals === 18)).toBe(true);
  });
  it("rejects duplicate addresses, symbols and bad amounts", () => {
    const dup = structuredClone(FIRST_PRESS);
    dup.slots[1].candidateAddress = dup.slots[0].candidateAddress;
    expect(() => validateEdition(dup)).toThrow(/duplicate candidateAddress/);
    const sym2 = structuredClone(FIRST_PRESS);
    sym2.slots[1].symbol = sym2.slots[0].symbol;
    expect(() => validateEdition(sym2)).toThrow(/duplicate symbol/);
    const zero = structuredClone(FIRST_PRESS);
    zero.slots[0].demoAmount = "0";
    expect(() => validateEdition(zero)).toThrow();
  });
});

describe("slot selection", () => {
  it("maps all 200 initial indexes onto the right slot, including every boundary", () => {
    let start = 0;
    counts0.forEach((c, slot) => {
      for (let i = start; i < start + c; i++) expect(selectSlot(counts0, i)).toBe(slot);
      start += c;
    });
    expect(start).toBe(200);
    expect(selectSlot(counts0, 59)).toBe(0);
    expect(selectSlot(counts0, 60)).toBe(1);
    expect(selectSlot(counts0, 189)).toBe(3);
    expect(selectSlot(counts0, 190)).toBe(LAST);
    expect(selectSlot(counts0, 199)).toBe(LAST);
  });
  it("rejects out-of-range and non-integer indexes", () => {
    for (const bad of [-1, 200, 1.5, Number.NaN]) expect(() => selectSlot(counts0, bad)).toThrow();
    expect(() => selectSlot([0, 0], 0)).toThrow();
  });
  it("after the first HKT draw reads HKT 59/199, SENTRY 60/199, QUOTRON 10/199", () => {
    const a = applyDraw(counts0, 0);
    expect(sym(a.slot)).toBe("HKT");
    expect(a.totalBefore).toBe(200);
    expect(a.slotCountBefore).toBe(60);
    const total = a.counts.reduce((x, y) => x + y, 0);
    expect(oddsFor(a.counts[0], total).fraction).toBe("59/199");
    expect(oddsFor(a.counts[1], total).fraction).toBe("60/199");
    expect(oddsFor(a.counts[LAST], total).fraction).toBe("10/199");
    expect(oddsFor(a.counts[0], total).percent).toBe("29.65%");
  });
  it("drawing every gold capsule moves Legendary to zero and the next odds change", () => {
    let counts = counts0.slice();
    for (let i = 0; i < 10; i++) {
      const a = applyDraw(counts, counts.reduce((x, y) => x + y, 0) - 1);
      expect(sym(a.slot)).toBe("QUOTRON");
      counts = a.counts;
    }
    expect(counts[LAST]).toBe(0);
    expect(oddsFor(counts[LAST], 190).depleted).toBe(true);
    expect(selectSlot(counts, 189)).toBe(3);
  });
  it("skips depleted slots", () => {
    expect(selectSlot([0, 3, 0, 2], 0)).toBe(1);
    expect(selectSlot([0, 3, 0, 2], 3)).toBe(3);
  });
});

describe("complete runs with seeded permutations", () => {
  it.each([1, 2, 3, 42, 2026])("seed %i empties the bag exactly", (seed) => {
    const rand = prng(seed);
    let counts = counts0.slice();
    const drawn = new Array(N).fill(0);
    const ids = new Set<string>();
    for (let serial = 1; serial <= 200; serial++) {
      const total = counts.reduce((a, c) => a + c, 0);
      expect(total).toBe(201 - serial);
      const a = applyDraw(counts, Math.floor(rand() * total));
      expect(a.counts.every((c) => c >= 0)).toBe(true);
      drawn[a.slot]++;
      const id = `d-${serial}`;
      expect(ids.has(id)).toBe(false);
      ids.add(id);
      counts = a.counts;
    }
    expect(drawn).toEqual(counts0);
    expect(counts.every((c) => c === 0)).toBe(true);
    expect(() => applyDraw(counts, 0)).toThrow();
  });
});

describe("unbiased sampling", () => {
  it("rejects values above the largest multiple and stays in range", () => {
    const seq = [0xffffffff, 0xfffffff0, 7];
    let i = 0;
    expect(unbiasedBelow(200, () => seq[i++])).toBe(7);
    expect(i).toBe(3);
    const rand = prng(9);
    for (let k = 0; k < 2000; k++) {
      const v = unbiasedBelow(199, () => Math.floor(rand() * 0x1_0000_0000));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(199);
    }
  });
});

describe("amounts and display", () => {
  it("serializes odd decimals without floating point", () => {
    expect(parseUnitsExact("0.0001", 8).toString()).toBe("10000");
    expect(parseUnitsExact("0.002", 18).toString()).toBe("2000000000000000");
    expect(parseUnitsExact("5", 6).toString()).toBe("5000000");
    expect(() => parseUnitsExact("0.0000001", 6)).toThrow();
    expect(formatUnitsExact("10000", 8)).toBe("0.0001");
    expect(formatUnitsExact("123456789012345678901234567890", 18)).toBe("123,456,789,012.34567890123456789");
    expect(formatUnitsExact("7", 0)).toBe("7");
    expect(formatAmount("5000000", 6, "USDC")).toBe("5 USDC");
    expect(requiredInventory(22, "100000000000000000000").toString()).toBe("2200000000000000000000");
  });
  it("play-money amounts are the sized seed quantities", () => {
    const by = Object.fromEntries(FIRST_PRESS.slots.map((s) => [s.symbol, formatUnitsExact(s.demoAmount, s.decimals)]));
    expect(by).toEqual({ HKT: "650", SENTRY: "750", BEAST: "1,750", WIRED: "0.0006", QUOTRON: "0.0011" });
    for (const s of FIRST_PRESS.slots) expect(BigInt(s.demoAmount) > 0n).toBe(true);
  });
  it("percent strings are exact", () => {
    expect(percentString(0, 10)).toBe("0%");
    expect(percentString(1, 3)).toBe("33.33%");
    expect(percentString(2, 3)).toBe("66.67%");
    expect(percentString(200, 200)).toBe("100%");
  });
  it("hopper population thins with stock and is empty at zero", () => {
    expect(hopperPopulation(200, 200)).toBe(22);
    expect(hopperPopulation(100, 200)).toBe(11);
    expect(hopperPopulation(1, 200)).toBe(1);
    expect(hopperPopulation(0, 200)).toBe(0);
  });
});
