import type { Tier } from "./types";
import { TIER_ORDER } from "./types";

/**
 * Inventory math for a finite bag drawn without replacement.
 * Integer counts are the only source of truth. Percentages are display only.
 */

export function totalOf(counts: readonly number[]): number {
  let t = 0;
  for (const c of counts) {
    if (!Number.isInteger(c) || c < 0) throw new Error(`invalid count ${c}`);
    t += c;
  }
  return t;
}

/**
 * Canonical slot selection. Given a uniform zero-based `index` < total remaining, walk
 * cumulative counts in slot order and return the first slot whose cumulative count is
 * strictly greater than the index. Mirrors `InkSpinMachine.selectSlot` in Solidity.
 */
export function selectSlot(counts: readonly number[], index: number): number {
  const total = totalOf(counts);
  if (!Number.isInteger(index) || index < 0 || index >= total) {
    throw new Error(`index ${index} out of range for ${total} remaining`);
  }
  let cumulative = 0;
  for (let i = 0; i < counts.length; i++) {
    cumulative += counts[i];
    if (cumulative > index) return i;
  }
  /* c8 ignore next */
  throw new Error("unreachable");
}

export interface AppliedDraw {
  slot: number;
  index: number;
  totalBefore: number;
  slotCountBefore: number;
  counts: number[];
}

/** Apply one draw to a counts array, returning the new counts plus the persisted evidence. */
export function applyDraw(counts: readonly number[], index: number): AppliedDraw {
  const totalBefore = totalOf(counts);
  const slot = selectSlot(counts, index);
  const slotCountBefore = counts[slot];
  const next = counts.slice();
  next[slot] = slotCountBefore - 1;
  return { slot, index, totalBefore, slotCountBefore, counts: next };
}

/**
 * Unbiased integer in [0, n) from a source of uniform 32-bit values, by rejection sampling.
 * `next32` must return a uniform integer in [0, 2^32).
 */
export function unbiasedBelow(n: number, next32: () => number): number {
  if (!Number.isInteger(n) || n <= 0 || n > 0x1_0000_0000) throw new Error(`invalid bound ${n}`);
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % n); // largest multiple of n
  for (;;) {
    const v = next32() >>> 0;
    if (v < limit) return v % n;
  }
}

/** Web Crypto backed uniform index. Used by demo mode only. */
export function cryptoIndexBelow(n: number): number {
  const buf = new Uint32Array(1);
  return unbiasedBelow(n, () => {
    crypto.getRandomValues(buf);
    return buf[0];
  });
}

export interface Odds {
  count: number;
  total: number;
  /** e.g. "21/199" */
  fraction: string;
  /** e.g. "10.55%" */
  percent: string;
  depleted: boolean;
}

/** Exact percentage string with up to two decimals, computed with integers (half-up). */
export function percentString(count: number, total: number): string {
  if (total <= 0 || count <= 0) return "0%";
  const scaled = BigInt(count) * 1_000_000n;
  const hundredths = (scaled / BigInt(total) + 50n) / 100n; // percent × 100, rounded
  const whole = hundredths / 100n;
  const frac = (hundredths % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}%` : `${whole}%`;
}

export function oddsFor(count: number, total: number): Odds {
  return {
    count,
    total,
    fraction: `${count}/${total}`,
    percent: percentString(count, total),
    depleted: count === 0,
  };
}

export function tierCounts(slots: readonly { tier: Tier; remaining: number }[]): Record<Tier, number> {
  const out: Record<Tier, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (const s of slots) out[s.tier] += s.remaining;
  return out;
}

export function tierOdds(slots: readonly { tier: Tier; remaining: number }[]) {
  const counts = tierCounts(slots);
  const total = TIER_ORDER.reduce((a, t) => a + counts[t], 0);
  return TIER_ORDER.map((tier) => ({ tier, ...oddsFor(counts[tier], total) }));
}

/** How many capsules the decorative hopper should show for a given stock level. */
export function hopperPopulation(remaining: number, initial: number, full = 22): number {
  if (remaining <= 0 || initial <= 0) return 0;
  return Math.max(1, Math.min(full, Math.round((remaining * full) / initial)));
}
