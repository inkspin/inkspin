import { decodeAbiParameters, hexToBytes, keccak256, toFunctionSelector, type Hex } from "viem";

/** Pure helpers for reading untrusted onchain token metadata and bytecode. */

export const EIP1967_IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
export const EIP1967_ADMIN_SLOT = "0xb53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103";
export const EIP1967_BEACON_SLOT = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";
/** Legacy OpenZeppelin (zOS) slots, still used by Circle's FiatTokenProxy. */
export const ZOS_IMPLEMENTATION_SLOT = "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3";
export const ZOS_ADMIN_SLOT = "0x10d6a54a4754c8869d6886b5f5d7fbfa5b4522237ea5c60d11bc4e7a1ff9390b";

export const UPGRADED_TOPIC = "0xbc7cd75a20ee27fd9adebab32041f755214dbc6bffa90cc0225b39da2e5c2d3b";

export const SELECTORS = {
  name: "0x06fdde03",
  symbol: "0x95d89b41",
  decimals: "0x313ce567",
  totalSupply: "0x18160ddd",
  balanceOf: "0x70a08231",
  transfer: "0xa9059cbb",
  owner: "0x8da5cb5b",
  getOwner: "0x893d20e8",
  paused: "0x5c975abb",
  pauser: "0x9fd0506d",
  blacklister: "0xbd102430",
  masterMinter: "0x35d99f35",
  implementation: "0x5c60da1b",
} as const;

export interface DecodedString {
  value: string | null;
  encoding: "string" | "bytes32" | "empty" | "invalid";
  rawHex: string;
}

/** Decode a `name()`/`symbol()` return value that may be an ABI string or a bytes32 (MKR-style). */
export function decodeStringOrBytes32(hex: string | null | undefined): DecodedString {
  const rawHex = (hex ?? "0x").toLowerCase();
  if (rawHex === "0x") return { value: null, encoding: "empty", rawHex };
  const bytesLen = (rawHex.length - 2) / 2;
  if (bytesLen === 32) {
    const bytes = hexToBytes(rawHex as Hex);
    let end = bytes.length;
    while (end > 0 && bytes[end - 1] === 0) end--;
    if (end === 0) return { value: "", encoding: "bytes32", rawHex };
    try {
      return { value: new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice(0, end)), encoding: "bytes32", rawHex };
    } catch {
      return { value: null, encoding: "invalid", rawHex };
    }
  }
  if (bytesLen >= 64 && bytesLen <= 4096) {
    try {
      const [value] = decodeAbiParameters([{ type: "string" }], rawHex as Hex);
      return { value, encoding: "string", rawHex };
    } catch {
      return { value: null, encoding: "invalid", rawHex };
    }
  }
  return { value: null, encoding: "invalid", rawHex: rawHex.slice(0, 200) };
}

/** Make an onchain string safe to print: no control/bidi characters, bounded length. The raw hex is kept separately. */
export function displaySafe(value: string | null, max = 64): string | null {
  if (value === null) return null;
  const cleaned = value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[<>`|\\]/g, "");
  return [...cleaned].slice(0, max).join("");
}

export function decodeUint(hex: string | null | undefined): bigint | null {
  if (!hex || hex === "0x" || !/^0x[0-9a-fA-F]{1,64}$/.test(hex)) return null;
  return BigInt(hex);
}

/** Read an address from a 32-byte storage word or call result. Returns null for zero or malformed words. */
export function addressFromWord(word: string | null | undefined): string | null {
  if (!word || !/^0x[0-9a-fA-F]{64}$/.test(word)) return null;
  if (!/^0x0{24}/.test(word)) return null;
  const a = "0x" + word.slice(26).toLowerCase();
  return /^0x0{40}$/.test(a) ? null : a;
}

export function codeHash(code: string): string {
  return keccak256(code as Hex);
}

/** EIP-1167 minimal proxy: returns the fixed implementation address, or null. */
export function minimalProxyTarget(code: string): string | null {
  const m = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/.exec(code.toLowerCase());
  return m ? "0x" + m[1] : null;
}

/**
 * Function signatures whose presence in bytecode hints at privileged or non-standard behaviour.
 * HEURISTIC: a PUSH4 match can be a coincidence, and powers can exist under other names.
 */
export const PRIVILEGE_SIGNATURES: { signature: string; category: string }[] = [
  { signature: "mint(address,uint256)", category: "mint" },
  { signature: "mint(uint256)", category: "mint" },
  { signature: "configureMinter(address,uint256)", category: "mint" },
  { signature: "burnFrom(address,uint256)", category: "burn-from" },
  { signature: "pause()", category: "pause" },
  { signature: "unpause()", category: "pause" },
  { signature: "paused()", category: "pause" },
  { signature: "blacklist(address)", category: "blacklist" },
  { signature: "unBlacklist(address)", category: "blacklist" },
  { signature: "isBlacklisted(address)", category: "blacklist" },
  { signature: "addToBlacklist(address)", category: "blacklist" },
  { signature: "addBlackList(address)", category: "blacklist" },
  { signature: "setBlacklist(address,bool)", category: "blacklist" },
  { signature: "blockAccount(address)", category: "blacklist" },
  { signature: "freeze(address)", category: "blacklist" },
  { signature: "setBots(address[],bool)", category: "anti-bot" },
  { signature: "addBots(address[])", category: "anti-bot" },
  { signature: "enableTrading()", category: "trading-switch" },
  { signature: "openTrading()", category: "trading-switch" },
  { signature: "setTradingEnabled(bool)", category: "trading-switch" },
  { signature: "setFee(uint256)", category: "fee" },
  { signature: "setFees(uint256,uint256)", category: "fee" },
  { signature: "setTax(uint256)", category: "fee" },
  { signature: "setTaxes(uint256,uint256)", category: "fee" },
  { signature: "setBuyTax(uint256)", category: "fee" },
  { signature: "setSellTax(uint256)", category: "fee" },
  { signature: "excludeFromFee(address)", category: "fee" },
  { signature: "excludeFromFees(address,bool)", category: "fee" },
  { signature: "setMaxTxAmount(uint256)", category: "cap" },
  { signature: "setMaxWalletSize(uint256)", category: "cap" },
  { signature: "setMaxWallet(uint256)", category: "cap" },
  { signature: "removeLimits()", category: "cap" },
  { signature: "rebase(uint256,uint256)", category: "rebase" },
  { signature: "rebase()", category: "rebase" },
  { signature: "upgradeTo(address)", category: "upgrade" },
  { signature: "upgradeToAndCall(address,bytes)", category: "upgrade" },
  { signature: "transferOwnership(address)", category: "ownership" },
  { signature: "renounceOwnership()", category: "ownership" },
  { signature: "grantRole(bytes32,address)", category: "roles" },
  { signature: "rescueERC20(address,address,uint256)", category: "rescue" },
  { signature: "destroyBlackFunds(address)", category: "seize" },
];

const PRIVILEGE_SELECTORS = PRIVILEGE_SIGNATURES.map((s) => ({ ...s, selector: toFunctionSelector(s.signature).slice(2) }));

export interface SelectorHit {
  signature: string;
  category: string;
  selector: string;
}

/** Scan runtime bytecode for `PUSH4 <selector>`. Heuristic only. */
export function scanPrivilegeSelectors(code: string): SelectorHit[] {
  const hex = code.toLowerCase().replace(/^0x/, "");
  return PRIVILEGE_SELECTORS.filter((s) => hex.includes("63" + s.selector)).map((s) => ({ signature: s.signature, category: s.category, selector: "0x" + s.selector }));
}

export function encodeAddressArg(selector: string, address: string): string {
  return selector + address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

export function encodeTransfer(to: string, amount: bigint): string {
  return SELECTORS.transfer + to.toLowerCase().replace(/^0x/, "").padStart(64, "0") + amount.toString(16).padStart(64, "0");
}
