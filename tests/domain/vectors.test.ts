import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyDraw, selectSlot } from "@/domain/inventory";
import { FIRST_PRESS } from "@/domain/manifest";
import { toIndex } from "@/domain/range";

/** Shared vectors written by the Solidity reference (contracts/script/GenerateVectors.s.sol). */
const v = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../contracts/test/vectors/selection.json"), "utf8")) as {
  initialCounts: number[];
  runWords: string[];
  runIndexes: number[];
  runSlots: number[];
  rangeWords: string[];
  rangeNs: string[];
  rangeIndexes: string[];
};

describe("TypeScript ↔ Solidity selection vectors", () => {
  it("vector run is a 200-capsule bag (the algorithm is edition-independent)", () => {
    expect(v.initialCounts.reduce((a, c) => a + c, 0)).toBe(200);
    expect(FIRST_PRESS.slots.reduce((a, s) => a + s.initialCount, 0)).toBe(200);
  });
  it("reproduces every range-conversion case, including rehash and zero word", () => {
    expect(v.rangeWords.length).toBeGreaterThanOrEqual(40);
    v.rangeWords.forEach((w, i) => {
      expect(toIndex(BigInt(w), BigInt(v.rangeNs[i])).toString()).toBe(v.rangeIndexes[i]);
    });
    expect(v.rangeWords.some((w) => BigInt(w) === 0n)).toBe(true);
  });
  it("reproduces the full 200-draw run word by word", () => {
    let counts = v.initialCounts.slice();
    expect(v.runWords).toHaveLength(200);
    v.runWords.forEach((w, i) => {
      const total = counts.reduce((a, c) => a + c, 0);
      const index = Number(toIndex(BigInt(w), BigInt(total)));
      expect(index).toBe(v.runIndexes[i]);
      expect(selectSlot(counts, index)).toBe(v.runSlots[i]);
      counts = applyDraw(counts, index).counts;
    });
    expect(counts.every((c) => c === 0)).toBe(true);
  });
  it("2^256 mod 200 is 136, so words 0..135 rehash", () => {
    expect(((1n << 256n) % 200n).toString()).toBe("136");
    expect(() => toIndex(0n, 0n)).toThrow();
    expect(toIndex(136n, 200n)).toBe(136n);
  });
});
