import { selectSlot, totalOf } from "./inventory";
import type { DrawReceipt } from "./types";

/**
 * Replays an ordered draw ledger from the edition's initial counts and recomputes every
 * selection with the canonical algorithm. Used by /verify, the CLI verifier and tests.
 * This reproduces the SELECTION from recorded inputs. It is not a proof of the randomness.
 */

export interface ReplayCheck {
  label: string;
  expected: string;
  actual: string;
  ok: boolean;
}

export interface ReplayStep {
  id: string;
  serial: number;
  countsBefore: number[];
  expectedSlot: number;
  checks: ReplayCheck[];
  ok: boolean;
}

export interface ReplayResult {
  steps: ReplayStep[];
  finalCounts: number[];
  ok: boolean;
  error?: string;
}

export function replayLedger(initialCounts: readonly number[], draws: readonly DrawReceipt[]): ReplayResult {
  const counts = initialCounts.slice();
  const steps: ReplayStep[] = [];
  const ordered = draws.filter((d) => d.serial !== undefined && d.index !== undefined).sort((a, b) => a.serial! - b.serial!);
  const seen = new Set<string>();
  let ok = true;
  for (let i = 0; i < ordered.length; i++) {
    const d = ordered[i];
    const before = counts.slice();
    const total = totalOf(counts);
    const checks: ReplayCheck[] = [];
    const push = (label: string, expected: unknown, actual: unknown) => checks.push({ label, expected: String(expected), actual: String(actual), ok: String(expected) === String(actual) });
    push("Unique draw id", "unique", seen.has(d.id) ? "duplicate" : "unique");
    seen.add(d.id);
    push("Serial is next in order", i + 1, d.serial);
    push("Capsules remaining before draw", total, d.totalBefore);
    let expectedSlot = -1;
    if (d.index! >= 0 && d.index! < total) {
      expectedSlot = selectSlot(counts, d.index!);
      push("Index is inside the remaining range", "yes", "yes");
      push("Recomputed slot", expectedSlot, d.slotIndex);
      push("Selected slot's count before draw", counts[expectedSlot], d.slotCountBefore);
      counts[expectedSlot] -= 1;
    } else {
      push("Index is inside the remaining range", "yes", "no");
    }
    const stepOk = checks.every((c) => c.ok);
    ok &&= stepOk;
    steps.push({ id: d.id, serial: d.serial!, countsBefore: before, expectedSlot, checks, ok: stepOk });
    if (expectedSlot < 0) return { steps, finalCounts: counts, ok: false, error: `Draw ${d.id} has an index outside the remaining inventory.` };
  }
  return { steps, finalCounts: counts, ok };
}
