import { FIRST_PRESS, INK_MAINNET_CHAIN_ID } from "../../../src/domain/manifest";

/** One row of the design seed as the token pipelines see it. Research input only. */
export interface SeedRow {
  index: number;
  slug: string;
  /** Stable UI label from the edition design. Never overwritten by onchain strings. */
  symbol: string;
  name: string;
  /** Lowercase 0x address. A CANDIDATE, not an allowlist entry. */
  address: string;
  decimals: number;
  tier: string;
  group: "community" | "major";
}

export const INK_CHAIN_ID = INK_MAINNET_CHAIN_ID;

export const SEED_ROWS: SeedRow[] = FIRST_PRESS.slots.map((s, index) => ({
  index,
  slug: s.slug,
  symbol: s.symbol,
  name: s.name,
  address: s.candidateAddress.toLowerCase(),
  decimals: s.decimals,
  tier: s.tier,
  group: s.group,
}));

export const SEED_EDITION_ID = FIRST_PRESS.id;

/** The four reserved major slots. They are added to every proposal and never ranked as community assets. */
export const RESERVED_MAJORS: SeedRow[] = SEED_ROWS.filter((r) => r.group === "major");
export const SEED_COMMUNITY: SeedRow[] = SEED_ROWS.filter((r) => r.group === "community");

export const NATIVE_ETH_PLACEHOLDERS = new Set([
  "0x0000000000000000000000000000000000000000",
  "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
]);

export const INK_RPC_PRIMARY = "https://rpc-gel.inkonchain.com";
export const INK_RPC_SECONDARY = "https://rpc-qnd.inkonchain.com";
export const WETH_PREDEPLOY = "0x4200000000000000000000000000000000000006";
/** GeckoTerminal pool id whose BASE token must equal the INKU candidate. A pool id is never a reward address. */
export const INKU_REFERENCE_POOL_ID = "0x677d2a3036c46a2693ac0c564b2d4777d70aec8b42a2543590c38b5c1a5a423b";

export function explorerTokenUrl(address: string): string {
  return `https://explorer.inkonchain.com/token/${address}`;
}
export function codexAddressUrl(address: string): string {
  return `https://scan.codex.io/ink/address/${address}`;
}
