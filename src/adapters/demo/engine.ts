import { DEMO_STARTING_CREDITS_USD, ENTRY_PRICE_RAW, ENTRY_PRICE_USD, ENTRY_TOKEN_DECIMALS } from "@/domain/economics";
import { FIRST_PRESS } from "@/domain/manifest";
import type { DrawReceipt, EditionDef, EditionView } from "@/domain/types";
import { type Engine, type EngineSnapshot, initialView } from "../types";
import { type DemoSnapshot, type DemoStore, openDemoStore } from "./store";

function toView(edition: EditionDef, snap: DemoSnapshot): EditionView {
  const totalInitial = edition.slots.reduce((a, s) => a + s.initialCount, 0);
  const totalRemaining = snap.state.counts.reduce((a, c) => a + c, 0);
  return {
    mode: "demo",
    editionId: edition.id,
    name: edition.name,
    number: edition.number,
    slots: edition.slots.map((s, index) => ({
      ...s,
      index,
      remaining: snap.state.counts[index],
      amount: s.demoAmount,
    })),
    totalInitial,
    totalRemaining,
    revision: snap.state.revision,
    status: totalRemaining === 0 ? "complete" : "open",
    source: { kind: "device", at: Date.now() },
    entry: { raw: ENTRY_PRICE_RAW, decimals: ENTRY_TOKEN_DECIMALS, symbol: "USDC", usdLabel: `$${ENTRY_PRICE_USD}`, simulated: true },
    demoCredits: DEMO_STARTING_CREDITS_USD - Number(ENTRY_PRICE_USD) * (snap.state.nextSerial - 1),
  };
}

export const STORAGE_WARNING =
  "Storage is unavailable in this browser, so this run lives in memory only and will be lost when you close or reload the page.";

export class DemoEngine implements Engine {
  readonly mode = "demo" as const;
  private store: DemoStore | null = null;
  private opening: Promise<DemoStore> | null = null;
  private listeners = new Set<() => void>();
  private inflight: Promise<DrawReceipt> | null = null;
  private snapshot: EngineSnapshot;

  constructor(
    private edition: EditionDef = FIRST_PRESS,
    private storeFactory: (e: EditionDef) => Promise<DemoStore> = openDemoStore,
  ) {
    this.snapshot = {
      mode: "demo",
      ready: false,
      view: initialView("demo", edition),
      draws: [],
      warning: null,
      blocked: null,
    };
  }

  getSnapshot = () => this.snapshot;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private apply(snap: DemoSnapshot) {
    const view = toView(this.edition, snap);
    this.snapshot = {
      mode: "demo",
      ready: true,
      view,
      draws: snap.draws,
      warning: this.store && !this.store.persistent ? STORAGE_WARNING : null,
      blocked: view.status === "complete" ? "Edition complete. Every capsule in this run has been drawn." : null,
    };
    for (const l of this.listeners) l();
  }

  private getStore(): Promise<DemoStore> {
    if (!this.opening) {
      this.opening = this.storeFactory(this.edition).then((s) => {
        this.store = s;
        s.subscribe(() => void this.refresh());
        return s;
      });
    }
    return this.opening;
  }

  start() {
    void this.refresh();
  }

  /** The demo engine is a page-lifetime singleton; nothing to tear down. */
  dispose() {}

  async refresh() {
    const store = await this.getStore();
    this.apply(await store.load());
  }

  /** Concurrency lock: one draw promise at a time per tab; storage makes it atomic across tabs. */
  requestDraw(): Promise<DrawReceipt> {
    if (!this.inflight) {
      this.inflight = (async () => {
        const store = await this.getStore();
        const out = await store.draw();
        this.apply(out.snapshot);
        return out.receipt;
      })().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  async markOpened(id: string) {
    const store = await this.getStore();
    this.apply(await store.markOpened(id));
  }

  async reset() {
    const store = await this.getStore();
    this.apply(await store.reset());
  }
}
