import { encodeAbiParameters, type Hex, keccak256 } from "viem";

/**
 * Mirrors InkSpinPool.pickPrize: pull `pull` of a spin with random `word` wins prize `i` where
 * `keccak256(abi.encode(word, pull)) % totalWeight` falls in prize i's cumulative weight range.
 * Anyone can recompute every result from the revealed word and the published table.
 */
export function pickPrize(word: bigint, pull: number, weights: readonly bigint[]): number {
  const total = weights.reduce((a, w) => a + w, 0n);
  if (total === 0n) throw new Error("empty prize table");
  const r = BigInt(keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "uint8" }], [word, pull]))) % total;
  let acc = 0n;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (r < acc) return i;
  }
  return weights.length - 1;
}

/** Mirrors InkSpinRandom.computeWord. */
export function computeWord(seed: Hex, anchorHash: Hex, requestId: bigint, consumer: Hex, chainId: bigint, provider: Hex): bigint {
  return BigInt(
    keccak256(
      encodeAbiParameters(
        [{ type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "address" }],
        [seed, anchorHash, requestId, consumer, chainId, provider],
      ),
    ),
  );
}

export const RARITY = ["Common", "Rare", "Epic", "Legendary"] as const;
export type Rarity = (typeof RARITY)[number];
