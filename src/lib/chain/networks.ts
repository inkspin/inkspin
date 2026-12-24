import { anvil, ink, inkSepolia } from "viem/chains";
import type { Chain } from "viem";
import type { Mode } from "@/domain/types";

/** Network constants. viem's definitions are used and their chain IDs asserted. */
export const CHAIN_IDS = { local: 31337, sepolia: 763373, ink: 57073 } as const;

function assertId(chain: Chain, id: number): Chain {
  if (chain.id !== id) throw new Error(`viem chain definition mismatch: expected ${id}, got ${chain.id}`);
  return chain;
}

export const CHAINS: Record<Exclude<Mode, "demo">, Chain> = {
  local: assertId(anvil, CHAIN_IDS.local),
  sepolia: assertId(inkSepolia, CHAIN_IDS.sepolia),
  ink: assertId(ink, CHAIN_IDS.ink),
};

export const RPC_URLS: Record<Exclude<Mode, "demo">, string[]> = {
  local: ["http://127.0.0.1:8545"],
  sepolia: ["https://rpc-gel-sepolia.inkonchain.com", "https://rpc-qnd-sepolia.inkonchain.com"],
  ink: ["https://rpc-gel.inkonchain.com", "https://rpc-qnd.inkonchain.com"],
};

export const EXPLORERS: Record<Exclude<Mode, "demo">, string | undefined> = {
  local: undefined,
  sepolia: "https://explorer-sepolia.inkonchain.com",
  ink: "https://explorer.inkonchain.com",
};

export function modeForChainId(id: number): Exclude<Mode, "demo"> | undefined {
  return (Object.keys(CHAIN_IDS) as (keyof typeof CHAIN_IDS)[]).find((k) => CHAIN_IDS[k] === id);
}
