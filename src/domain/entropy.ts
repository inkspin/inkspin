import { type Address, encodeAbiParameters, type Hex, keccak256 } from "viem";

/**
 * InkSpin commit-reveal randomness, client side. Mirrors contracts/src/InkSpinEntropy.sol.
 *
 * The operator commits to a hash chain before the edition opens:
 *   head = H^N(secret),  H(x) = keccak256(abi.encode(bytes32 x))
 * Request k (1-based) is answered by revealing x_k = H^(N-k)(secret); the contract checks
 * H(x_k) == previous commitment. The random word also mixes in the hash of the block AFTER
 * the request, which nobody knows when the request is made:
 *   word = keccak256(abi.encode(x_k, blockHash, requestId, consumer, chainId, provider))
 *
 * What this gives: the operator cannot choose or change an outcome. What it does not give:
 * the operator can refuse to reveal (which halts its own machine), and an operator colluding
 * with the block producer could bias results. It is an in-house design and unaudited.
 */

export function H(x: Hex): Hex {
  return keccak256(encodeAbiParameters([{ type: "bytes32" }], [x]));
}

/** H applied `times` times. */
export function iterate(x: Hex, times: number): Hex {
  let v = x;
  for (let i = 0; i < times; i++) v = H(v);
  return v;
}

export function chainHead(secret: Hex, length: number): Hex {
  return iterate(secret, length);
}

/** The value revealed for request `k` (1..length). */
export function revealFor(secret: Hex, length: number, k: number): Hex {
  if (!Number.isInteger(k) || k < 1 || k > length) throw new Error(`request ${k} is outside the committed chain (1..${length})`);
  return iterate(secret, length - k);
}

export function computeWord(secret: Hex, blockHash: Hex, requestId: bigint, consumer: Address, chainId: bigint, provider: Address): bigint {
  return BigInt(
    keccak256(
      encodeAbiParameters(
        [{ type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "address" }],
        [secret, blockHash, requestId, consumer, chainId, provider],
      ),
    ),
  );
}

export const ENTROPY_KIND = "inkspin-commit-reveal-v1";
