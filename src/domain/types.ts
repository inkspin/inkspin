/** Shared domain types. Everything here is serializable (bigint amounts are decimal strings). */

export type Tier = "common" | "rare" | "epic" | "legendary";

export type Mode = "demo" | "local" | "sepolia" | "ink";

export interface SlotDef {
  /** Internally unique, stable routing id. Never just the ticker. */
  slug: string;
  /** Stable UI label. Raw onchain symbol strings are kept separately once verified. */
  symbol: string;
  name: string;
  /** Ink mainnet (57073) ERC-20 *candidate*. Research input, never a spend allowlist. */
  candidateAddress: `0x${string}`;
  tier: Tier;
  initialCount: number;
  /** Display decimals. For community candidates this is an unverified demo assumption. */
  decimals: number;
  /** Simulated demo quantity per capsule in base units (decimal string). No monetary value. */
  demoAmount: string;
  /** Short factual note; never invented utility or affiliation. */
  note: string;
  /** Kind of entry: ten community picks + four widely traded majors. */
  group: "community" | "major";
  stamp: { title: string; depicts: string };
}

export interface EditionDef {
  id: string;
  name: string;
  number: string;
  slots: SlotDef[];
}

export interface SlotView extends SlotDef {
  index: number;
  remaining: number;
  /** Amount per capsule in base units for the active mode. */
  amount: string;
  /** Address that is actually used in the active mode (mock token locally), if any. */
  activeAddress?: `0x${string}`;
}

export type EditionStatus = "open" | "complete" | "paused" | "halted" | "draft" | "closed" | "unavailable";

export interface EditionView {
  mode: Mode;
  editionId: string;
  name: string;
  number: string;
  slots: SlotView[];
  totalInitial: number;
  totalRemaining: number;
  revision: number;
  status: EditionStatus;
  /** Where these numbers come from. */
  source: { kind: "device"; at: number } | { kind: "block"; number: string; at: number };
  /** Entry price per spin. `raw` is base units of the entry token; "0" means free. */
  entry: { raw: string; decimals: number; symbol: string; usdLabel: string; token?: `0x${string}`; simulated: boolean };
  /** Demo only: remaining play-money balance in whole dollars. */
  demoCredits?: number;
  /** True when a chain draw is in flight (one request per machine). */
  busy?: boolean;
}

export type DrawStatus =
  | "swapping" // paying with ETH: swapping for the entry price first
  | "signing" // wallet prompt open
  | "confirming" // request tx sent, waiting for inclusion
  | "randomness" // accepted; waiting for the provider word
  | "finalizing" // word delivered; waiting for permissionless finalize
  | "settled" // outcome fixed (demo: drawn). Chain: claimable.
  | "claimed"
  | "stalled"
  | "failed";

export interface DrawReceipt {
  /** Unique per mode + deployment. Demo: local id. Chain: `${chainId}:${machine}:${drawId}`. */
  id: string;
  mode: Mode;
  editionId: string;
  runId: string;
  status: DrawStatus;
  /** Present once settled. */
  serial?: number;
  slotIndex?: number;
  slug?: string;
  /** Uniform zero-based index that selected the capsule. */
  index?: number;
  /** Total capsules remaining before this draw. */
  totalBefore?: number;
  /** Selected slot's count before decrement. */
  slotCountBefore?: number;
  amount?: string;
  /** Nth time this token was pulled in this collection (1 = new stamp). */
  pullNumber?: number;
  drawnAt: number;
  /** Player opened the capsule in the UI (purely presentational). */
  openedAt?: number | null;
  chain?: {
    chainId: number;
    machine: `0x${string}`;
    drawId: string;
    player: `0x${string}`;
    requestId?: string;
    requestTx?: `0x${string}`;
    settleTx?: `0x${string}`;
    claimTx?: `0x${string}`;
    word?: `0x${string}`;
    block?: string;
    deadline?: number;
  };
}

export const TIER_ORDER: Tier[] = ["common", "rare", "epic", "legendary"];

export const TIER_LABEL: Record<Tier, string> = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

export const TIER_FINISH: Record<Tier, string> = {
  common: "Violet halftone",
  rare: "Mint overprint",
  epic: "Iridescent emboss",
  legendary: "Gold foil",
};
