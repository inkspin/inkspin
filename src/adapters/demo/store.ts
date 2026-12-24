import { cryptoIndexBelow } from "@/domain/inventory";
import type { DrawReceipt, EditionDef } from "@/domain/types";
import {
  type DemoState,
  type DrawOutcome,
  freshState,
  isValidState,
  newRunId,
  performDraw,
} from "./ledger";

/**
 * Demo persistence. One IndexedDB database holds the versioned inventory state and the
 * draw ledger. Every mutation runs in a single readwrite transaction over both stores, so
 * double taps and multiple tabs cannot draw the same capsule twice or lose a result.
 */

export interface DemoSnapshot {
  state: DemoState;
  /** Draws of the current run, ascending by serial. */
  draws: DrawReceipt[];
}

export interface DemoStore {
  /** False when running on the in-memory fallback. */
  readonly persistent: boolean;
  load(): Promise<DemoSnapshot>;
  draw(pick?: (n: number) => number): Promise<DrawOutcome & { snapshot: DemoSnapshot }>;
  markOpened(id: string): Promise<DemoSnapshot>;
  reset(): Promise<DemoSnapshot>;
  subscribe(listener: () => void): () => void;
}

const DB_NAME = "inkspin-play";
const DB_VERSION = 1;
const KV = "kv";
const DRAWS = "draws";

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });
}

function openDb(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = factory.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (!db.objectStoreNames.contains(DRAWS)) {
        const s = db.createObjectStore(DRAWS, { keyPath: "id" });
        s.createIndex("runId", "runId", { unique: false });
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

const bySerial = (a: DrawReceipt, b: DrawReceipt) => (a.serial ?? 0) - (b.serial ?? 0);

class Notifier {
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  constructor(name: string | null) {
    if (name && typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(name);
      this.channel.onmessage = () => this.emitLocal();
    }
  }
  subscribe(l: () => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emitLocal() {
    for (const l of this.listeners) l();
  }
  /** Tell this tab's listeners and every other tab. */
  changed() {
    this.emitLocal();
    this.channel?.postMessage("changed");
  }
}

export class IdbDemoStore implements DemoStore {
  readonly persistent = true;
  private notifier: Notifier;
  private stateKey: string;

  private constructor(
    private db: IDBDatabase,
    private edition: EditionDef,
  ) {
    this.stateKey = `state:${edition.id}`;
    this.notifier = new Notifier(`inkspin-play:${edition.id}`);
  }

  static async open(edition: EditionDef, factory: IDBFactory = indexedDB): Promise<IdbDemoStore> {
    const db = await openDb(factory);
    db.onversionchange = () => db.close();
    return new IdbDemoStore(db, edition);
  }

  subscribe(listener: () => void) {
    return this.notifier.subscribe(listener);
  }

  /** Read state (creating a fresh run if missing or invalid) and this run's draws, inside `tx`. */
  private async read(tx: IDBTransaction): Promise<DemoSnapshot> {
    const kv = tx.objectStore(KV);
    const draws = tx.objectStore(DRAWS);
    let state = (await req(kv.get(this.stateKey))) as unknown;
    if (!isValidState(this.edition, state)) {
      state = freshState(this.edition, newRunId(), Date.now());
      if (tx.mode === "readwrite") kv.put(state, this.stateKey);
    }
    const st = state as DemoState;
    const list = (await req(draws.index("runId").getAll(st.runId))) as DrawReceipt[];
    return { state: st, draws: list.sort(bySerial) };
  }

  async load(): Promise<DemoSnapshot> {
    const tx = this.db.transaction([KV, DRAWS], "readwrite");
    const done = txDone(tx);
    const snap = await this.read(tx);
    await done;
    return snap;
  }

  async draw(pick: (n: number) => number = cryptoIndexBelow) {
    const tx = this.db.transaction([KV, DRAWS], "readwrite");
    const done = txDone(tx);
    let outcome: DrawOutcome;
    let snapshot: DemoSnapshot;
    try {
      const snap = await this.read(tx);
      outcome = performDraw(this.edition, snap.state, snap.draws, pick, Date.now());
      if (!outcome.reused) {
        tx.objectStore(KV).put(outcome.state, this.stateKey);
        tx.objectStore(DRAWS).add(outcome.receipt);
        snapshot = { state: outcome.state, draws: [...snap.draws, outcome.receipt] };
      } else {
        snapshot = snap;
      }
    } catch (e) {
      try {
        tx.abort();
      } catch {}
      done.catch(() => {});
      throw e;
    }
    await done;
    if (!outcome.reused) this.notifier.changed();
    return { ...outcome, snapshot };
  }

  async markOpened(id: string): Promise<DemoSnapshot> {
    const tx = this.db.transaction([KV, DRAWS], "readwrite");
    const done = txDone(tx);
    const store = tx.objectStore(DRAWS);
    const existing = (await req(store.get(id))) as DrawReceipt | undefined;
    if (existing && !existing.openedAt) store.put({ ...existing, openedAt: Date.now() });
    const snap = await this.read(tx);
    await done;
    this.notifier.changed();
    return snap;
  }

  async reset(): Promise<DemoSnapshot> {
    const tx = this.db.transaction([KV, DRAWS], "readwrite");
    const done = txDone(tx);
    const state = freshState(this.edition, newRunId(), Date.now());
    tx.objectStore(DRAWS).clear();
    tx.objectStore(KV).put(state, this.stateKey);
    await done;
    this.notifier.changed();
    return { state, draws: [] };
  }
}

/** Fallback when storage is unavailable (private mode, blocked, quota). Lost on reload. */
export class MemoryDemoStore implements DemoStore {
  readonly persistent = false;
  private state: DemoState;
  private draws: DrawReceipt[] = [];
  private notifier = new Notifier(null);

  constructor(private edition: EditionDef) {
    this.state = freshState(edition, newRunId(), Date.now());
  }

  subscribe(listener: () => void) {
    return this.notifier.subscribe(listener);
  }

  private snap(): DemoSnapshot {
    return { state: this.state, draws: this.draws.slice() };
  }

  async load() {
    return this.snap();
  }

  async draw(pick: (n: number) => number = cryptoIndexBelow) {
    const outcome = performDraw(this.edition, this.state, this.draws, pick, Date.now());
    if (!outcome.reused) {
      this.state = outcome.state;
      this.draws.push(outcome.receipt);
      this.notifier.changed();
    }
    return { ...outcome, snapshot: this.snap() };
  }

  async markOpened(id: string) {
    this.draws = this.draws.map((d) => (d.id === id && !d.openedAt ? { ...d, openedAt: Date.now() } : d));
    this.notifier.changed();
    return this.snap();
  }

  async reset() {
    this.state = freshState(this.edition, newRunId(), Date.now());
    this.draws = [];
    this.notifier.changed();
    return this.snap();
  }
}

export async function openDemoStore(edition: EditionDef): Promise<DemoStore> {
  try {
    if (typeof indexedDB === "undefined") throw new Error("no indexedDB");
    const store = await IdbDemoStore.open(edition);
    await store.load();
    return store;
  } catch {
    return new MemoryDemoStore(edition);
  }
}
