import { encodeAbiParameters, type Hex, keccak256, stringToHex } from "viem";

const DOMAIN = keccak256(stringToHex("inkspin-random-v2"));

/** Seed for commitment `index`, derived from the server's master secret. Never leaves the server. */
export function seedFor(secret: Hex, index: bigint | number): Hex {
  return keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }], [DOMAIN, secret, BigInt(index)]));
}

/** What goes on chain for commitment `index`: keccak256(abi.encode(seed)). */
export function commitmentFor(secret: Hex, index: bigint | number): Hex {
  return keccak256(encodeAbiParameters([{ type: "bytes32" }], [seedFor(secret, index)]));
}
