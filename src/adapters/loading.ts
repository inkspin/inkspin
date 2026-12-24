import type { DrawReceipt, Mode } from "@/domain/types";
import { type Engine, type EngineSnapshot, initialView } from "./types";

/** Shown for a moment while the chain engine (wallet code) loads. Never draws. */
export class LoadingEngine implements Engine {
  private snapshot: EngineSnapshot;
  constructor(readonly mode: Mode) {
    this.snapshot = { mode, ready: false, view: initialView(mode), draws: [], warning: null, blocked: "Connecting to Ink…" };
  }
  getSnapshot = () => this.snapshot;
  subscribe = () => () => {};
  start() {}
  dispose() {}
  async refresh() {}
  async requestDraw(): Promise<DrawReceipt> {
    throw new Error("Still connecting to Ink.");
  }
  async markOpened() {}
}
