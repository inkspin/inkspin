import { DEMO_STARTING_CREDITS_USD, ENTRY_PRICE_RAW, ENTRY_PRICE_USD, ENTRY_TOKEN_DECIMALS } from "@/domain/economics";
import { FIRST_PRESS } from "@/domain/manifest";
import type { DrawReceipt, EditionDef, EditionView, Mode } from "@/domain/types";

/**
 * The small interface every mode implements. The visual layer only ever sees
 * EngineSnapshot + these actions, so Demo, Local chain and Ink share one machine UI.
 */

export interface WalletInfo {
  address?: `0x${string}`;
  chainId?: number;
  expectedChainId: number;
  connected: boolean;
  wrongChain: boolean;
  eligible?: boolean;
  drawsUsed?: number;
  perWalletLimit?: number;
  /** Entry-token (USDC) balance in base units. */
  entryBalance?: string;
  /** Native ETH balance in wei. */
  ethBalance?: string;
}

export interface EngineSnapshot {
  mode: Mode;
  ready: boolean;
  view: EditionView;
  /** The player's draws for this mode/deployment/account, ascending. */
  draws: DrawReceipt[];
  /** Persistent, user-visible caveat (e.g. storage unavailable, RPC unreachable). */
  warning: string | null;
  /** Why a new draw cannot start right now, in plain language. Null when it can. */
  blocked: string | null;
  wallet?: WalletInfo;
  /** Deployment this snapshot was read from (chain modes). */
  deployment?: { chainId: number; machine: `0x${string}`; deploymentBlock: string; explorer?: string };
}

export interface Engine {
  readonly mode: Mode;
  getSnapshot(): EngineSnapshot;
  subscribe(listener: () => void): () => void;
  start(): void;
  dispose(): void;
  /** Idempotent: returns the pending/unopened draw if one exists. */
  requestDraw(opts?: { payWith?: "usdc" | "eth" }): Promise<DrawReceipt>;
  /** Re-read authoritative state (chain) or storage (demo). */
  refresh(): Promise<void>;
  markOpened(id: string): Promise<void>;
  reset?(): Promise<void>;
  finalize?(id: string): Promise<void>;
  claim?(id: string): Promise<void>;
  flagStalled?(id: string): Promise<void>;
}

export function initialView(mode: Mode, edition: EditionDef = FIRST_PRESS): EditionView {
  const total = edition.slots.reduce((a, s) => a + s.initialCount, 0);
  return {
    mode,
    editionId: edition.id,
    name: edition.name,
    number: edition.number,
    slots: edition.slots.map((s, index) => ({ ...s, index, remaining: s.initialCount, amount: s.demoAmount })),
    totalInitial: total,
    totalRemaining: total,
    revision: 0,
    status: mode === "demo" ? "open" : "unavailable",
    source: { kind: "device", at: 0 },
    entry: { raw: ENTRY_PRICE_RAW, decimals: ENTRY_TOKEN_DECIMALS, symbol: "USDC", usdLabel: `$${ENTRY_PRICE_USD}`, simulated: mode === "demo" },
    demoCredits: mode === "demo" ? DEMO_STARTING_CREDITS_USD : undefined,
  };
}

export const MODE_LABEL: Record<Mode, string> = {
  demo: "Play money",
  local: "Local chain",
  sepolia: "Ink Sepolia",
  ink: "Ink mainnet",
};

export const MODE_BADGE: Record<Mode, string> = {
  demo: "Play money · No real tokens",
  local: "Local chain · Test tokens",
  sepolia: "Ink Sepolia · Test assets",
  ink: "Live on Ink"
};
