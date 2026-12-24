import { applyDraw, totalOf } from "@/domain/inventory";
import type { DrawReceipt, EditionDef } from "@/domain/types";

/** Pure demo ledger transitions. Storage backends call these inside one atomic transaction. */

export const DEMO_LEDGER_VERSION = 1;

export interface DemoState {
  version: number;
  editionId: string;
  runId: string;
  counts: number[];
  nextSerial: number;
  revision: number;
  startedAt: number;
}

export class EditionCompleteError extends Error {
  constructor() {
    super("Edition complete");
    this.name = "EditionCompleteError";
  }
}

export function freshState(edition: EditionDef, runId: string, now: number): DemoState {
  return {
    version: DEMO_LEDGER_VERSION,
    editionId: edition.id,
    runId,
    counts: edition.slots.map((s) => s.initialCount),
    nextSerial: 1,
    revision: 0,
    startedAt: now,
  };
}

export function newRunId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export interface DrawOutcome {
  state: DemoState;
  receipt: DrawReceipt;
  /** True when an existing unopened capsule was returned instead of drawing again. */
  reused: boolean;
}

/**
 * One demo draw. Idempotent while a capsule is waiting unopened: a double tap or a second
 * tab gets the same receipt back and inventory is untouched.
 * `pick(n)` must return a uniform integer in [0, n).
 */
export function performDraw(
  edition: EditionDef,
  state: DemoState,
  runDraws: readonly DrawReceipt[],
  pick: (n: number) => number,
  now: number,
): DrawOutcome {
  const waiting = runDraws.find((d) => !d.openedAt);
  if (waiting) return { state, receipt: waiting, reused: true };

  const total = totalOf(state.counts);
  if (total === 0) throw new EditionCompleteError();

  const index = pick(total);
  const applied = applyDraw(state.counts, index);
  const slot = edition.slots[applied.slot];
  const serial = state.nextSerial;
  const pullNumber = runDraws.filter((d) => d.slug === slot.slug).length + 1;

  const receipt: DrawReceipt = {
    id: `play-${state.runId}-${serial}`,
    mode: "demo",
    editionId: edition.id,
    runId: state.runId,
    status: "settled",
    serial,
    slotIndex: applied.slot,
    slug: slot.slug,
    index: applied.index,
    totalBefore: applied.totalBefore,
    slotCountBefore: applied.slotCountBefore,
    amount: slot.demoAmount,
    pullNumber,
    drawnAt: now,
    openedAt: null,
  };

  return {
    state: { ...state, counts: applied.counts, nextSerial: serial + 1, revision: state.revision + 1 },
    receipt,
    reused: false,
  };
}

/** Structural sanity check for anything read back from storage. */
export function isValidState(edition: EditionDef, s: unknown): s is DemoState {
  if (!s || typeof s !== "object") return false;
  const st = s as DemoState;
  return (
    st.version === DEMO_LEDGER_VERSION &&
    st.editionId === edition.id &&
    typeof st.runId === "string" &&
    Array.isArray(st.counts) &&
    st.counts.length === edition.slots.length &&
    st.counts.every((c, i) => Number.isInteger(c) && c >= 0 && c <= edition.slots[i].initialCount) &&
    Number.isInteger(st.nextSerial) &&
    st.nextSerial >= 1
  );
}
