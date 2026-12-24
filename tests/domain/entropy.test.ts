import { keccak256, stringToHex } from "viem";
import { describe, expect, it } from "vitest";
import { chainHead, computeWord, H, iterate, revealFor } from "@/domain/entropy";

const secret = keccak256(stringToHex("test-secret"));
const A = "0x1111111111111111111111111111111111111111" as const;
const B = "0x2222222222222222222222222222222222222222" as const;

describe("commit-reveal hash chain", () => {
  it("each reveal hashes to the previous commitment, ending at the secret", () => {
    const n = 12;
    let commitment = chainHead(secret, n);
    for (let k = 1; k <= n; k++) {
      const x = revealFor(secret, n, k);
      expect(H(x)).toBe(commitment);
      commitment = x;
    }
    expect(commitment).toBe(secret);
    expect(iterate(secret, 0)).toBe(secret);
  });
  it("refuses reveals outside the committed chain", () => {
    expect(() => revealFor(secret, 5, 0)).toThrow();
    expect(() => revealFor(secret, 5, 6)).toThrow();
  });
  it("the word depends on every input, including the future block hash", () => {
    const bh = keccak256("0x01");
    const base = computeWord(secret, bh, 1n, A, 57073n, B);
    expect(computeWord(secret, bh, 1n, A, 57073n, B)).toBe(base);
    expect(computeWord(secret, keccak256("0x02"), 1n, A, 57073n, B)).not.toBe(base);
    expect(computeWord(H(secret), bh, 1n, A, 57073n, B)).not.toBe(base);
    expect(computeWord(secret, bh, 2n, A, 57073n, B)).not.toBe(base);
    expect(computeWord(secret, bh, 1n, B, 57073n, B)).not.toBe(base);
    expect(computeWord(secret, bh, 1n, A, 763373n, B)).not.toBe(base);
    expect(computeWord(secret, bh, 1n, A, 57073n, A)).not.toBe(base);
  });
});
