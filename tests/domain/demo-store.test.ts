import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { EditionCompleteError } from "@/adapters/demo/ledger";
import { IdbDemoStore, MemoryDemoStore } from "@/adapters/demo/store";
import { DemoEngine } from "@/adapters/demo/engine";
import { FIRST_PRESS } from "@/domain/manifest";
import { replayLedger } from "@/domain/replay";

const first = () => 0;

describe.each([
  ["IndexedDB", async () => IdbDemoStore.open(FIRST_PRESS, new IDBFactory())],
  ["memory fallback", async () => new MemoryDemoStore(FIRST_PRESS)],
])("demo store: %s", (_name, make) => {
  it("draws, persists evidence and is idempotent while a capsule is unopened", async () => {
    const store = await make();
    const a = await store.draw(first);
    expect(a.reused).toBe(false);
    expect(a.receipt).toMatchObject({ serial: 1, slug: FIRST_PRESS.slots[0].slug, index: 0, totalBefore: 200, slotCountBefore: 60, pullNumber: 1, mode: "demo" });
    // double tap / second tab: same receipt, inventory untouched
    const b = await store.draw(() => 150);
    expect(b.reused).toBe(true);
    expect(b.receipt.id).toBe(a.receipt.id);
    expect(b.snapshot.state.counts[0]).toBe(59);
    expect(b.snapshot.state.counts.reduce((x, y) => x + y, 0)).toBe(199);
  });

  it("two concurrent draws produce one capsule", async () => {
    const store = await make();
    const [x, y] = await Promise.all([store.draw(first), store.draw(first)]);
    expect(x.receipt.id).toBe(y.receipt.id);
    expect((await store.load()).draws).toHaveLength(1);
  });

  it("marks duplicates with a pull number after opening", async () => {
    const store = await make();
    const a = await store.draw(first);
    await store.markOpened(a.receipt.id);
    const b = await store.draw(first);
    expect(b.receipt.pullNumber).toBe(2);
    expect(b.receipt.slotCountBefore).toBe(59);
    expect(b.receipt.totalBefore).toBe(199);
  });

  it("runs all 200 capsules, refuses draw 201, replays cleanly, and resets", async () => {
    const store = await make();
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const r = await store.draw((n) => (i * 7919) % n);
      expect(r.reused).toBe(false);
      ids.add(r.receipt.id);
      await store.markOpened(r.receipt.id);
    }
    expect(ids.size).toBe(200);
    const snap = await store.load();
    expect(snap.state.counts.every((c) => c === 0)).toBe(true);
    await expect(store.draw(first)).rejects.toBeInstanceOf(EditionCompleteError);
    const replay = replayLedger(FIRST_PRESS.slots.map((s) => s.initialCount), snap.draws);
    expect(replay.ok).toBe(true);
    expect(replay.steps).toHaveLength(200);
    const fresh = await store.reset();
    expect(fresh.draws).toHaveLength(0);
    expect(fresh.state.counts.reduce((a, c) => a + c, 0)).toBe(200);
    expect(fresh.state.runId).not.toBe(snap.state.runId);
  });
});

describe("persistence across reload", () => {
  it("recovers the same unopened capsule from a new connection", async () => {
    const factory = new IDBFactory();
    const one = await IdbDemoStore.open(FIRST_PRESS, factory);
    const drawn = await one.draw(() => 199);
    const two = await IdbDemoStore.open(FIRST_PRESS, factory);
    const snap = await two.load();
    expect(snap.draws).toHaveLength(1);
    expect(snap.draws[0]).toEqual(drawn.receipt);
    expect(snap.draws[0].openedAt).toBeNull();
    expect(snap.state.counts[4]).toBe(9);
  });
});

describe("demo engine", () => {
  it("warns on the in-memory fallback and charges $5 of play money per spin", async () => {
    const engine = new DemoEngine(FIRST_PRESS, async () => new MemoryDemoStore(FIRST_PRESS));
    await engine.refresh();
    expect(engine.getSnapshot().warning).toMatch(/memory only/);
    expect(engine.getSnapshot().view.demoCredits).toBe(1000);
    const r = await engine.requestDraw();
    expect(engine.getSnapshot().view.demoCredits).toBe(995);
    expect(engine.getSnapshot().view.entry.usdLabel).toBe("$5");
    const again = await engine.requestDraw();
    expect(again.id).toBe(r.id);
    expect(engine.getSnapshot().view.demoCredits).toBe(995);
  });
  it("detects a tampered receipt in replay", () => {
    const bad = replayLedger([2, 1], [{ id: "x", mode: "demo", editionId: "e", runId: "r", status: "settled", serial: 1, index: 2, slotIndex: 0, totalBefore: 3, slotCountBefore: 2, drawnAt: 0 }]);
    expect(bad.ok).toBe(false);
  });
});
