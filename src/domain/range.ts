import { encodeAbiParameters, keccak256 } from "viem";

/**
 * Canonical uniform range conversion, identical to SelectionLib.toIndex in Solidity.
 *
 * A 256-bit word is reduced to [0, n) without modulo bias: words below
 * threshold = 2^256 mod n are rejected and replaced by keccak256(abi.encode(word))
 * until one is accepted, then word % n is returned. For n = 200 the threshold is 136,
 * so a rehash is needed with probability 136 / 2^256.
 */
const TWO_256 = 1n << 256n;

export function toIndex(word: bigint, n: bigint): bigint {
  if (n <= 0n) throw new Error("EmptyRange");
  if (word < 0n || word >= TWO_256) throw new Error("word out of uint256 range");
  const threshold = TWO_256 % n;
  let w = word;
  while (w < threshold) {
    w = BigInt(keccak256(encodeAbiParameters([{ type: "uint256" }], [w])));
  }
  return w % n;
}
