import { encodeAbiParameters, stringToHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import { evaluateIdleDrift, evaluateTransferDeltas, balanceSlotCandidates } from "../../scripts/tokens/lib/fork";
import { addressFromWord, decodeStringOrBytes32, decodeUint, displaySafe, minimalProxyTarget, scanPrivilegeSelectors } from "../../scripts/tokens/lib/onchain";
import { httpRpc } from "../../scripts/tokens/lib/rpc";
import { forbidNetwork } from "./helpers";

beforeAll(forbidNetwork);

describe("onchain metadata decoding", () => {
  it("decodes ABI strings including Unicode symbols", () => {
    const hex = encodeAbiParameters([{ type: "string" }], ["USD₮0"]);
    expect(decodeStringOrBytes32(hex)).toMatchObject({ value: "USD₮0", encoding: "string" });
  });
  it("decodes bytes32 symbols", () => {
    expect(decodeStringOrBytes32(stringToHex("MKR", { size: 32 }))).toMatchObject({ value: "MKR", encoding: "bytes32" });
  });
  it("reports empty and invalid data instead of guessing", () => {
    expect(decodeStringOrBytes32("0x").encoding).toBe("empty");
    expect(decodeStringOrBytes32(null).encoding).toBe("empty");
    expect(decodeStringOrBytes32("0x1234").encoding).toBe("invalid");
    expect(decodeStringOrBytes32("0x" + "ff".repeat(32)).encoding).toBe("invalid");
  });
  it("makes hostile strings printable while the raw hex stays available", () => {
    expect(displaySafe("AB\u202eC\u0007|<x>")).toBe("ABCx");
    expect(displaySafe(null)).toBeNull();
  });
  it("reads uints and addresses from words", () => {
    expect(decodeUint("0x" + "0".repeat(63) + "6")).toBe(6n);
    expect(decodeUint("0x")).toBeNull();
    expect(addressFromWord("0x" + "0".repeat(24) + "ab".repeat(20))).toBe("0x" + "ab".repeat(20));
    expect(addressFromWord("0x" + "0".repeat(64))).toBeNull();
    expect(addressFromWord("0x" + "1".repeat(64))).toBeNull();
  });
});

describe("bytecode heuristics", () => {
  it("detects an EIP-1167 minimal proxy target", () => {
    const impl = "be".repeat(20);
    expect(minimalProxyTarget(`0x363d3d373d3d3d363d73${impl}5af43d82803e903d91602b57fd5bf3`)).toBe("0x" + impl);
    expect(minimalProxyTarget("0x6080")).toBeNull();
  });
  it("finds PUSH4 selectors for privileged functions and nothing in plain code", () => {
    // pause() = 0x8456cb59, blacklist(address) = 0xf9f92be4
    const hits = scanPrivilegeSelectors("0x6080638456cb5914610010576063f9f92be414");
    expect(hits.map((h) => h.signature).sort()).toEqual(["blacklist(address)", "pause()"]);
    expect(scanPrivilegeSelectors("0x60806040")).toEqual([]);
    // the selector bytes without a PUSH4 opcode in front are not reported
    expect(scanPrivilegeSelectors("0x8456cb59")).toEqual([]);
  });
});

describe("transfer delta evaluation", () => {
  const base = { label: "t", amount: 100n, senderBefore: 1000n, senderAfter: 900n, recipientBefore: 0n, recipientAfter: 100n, supplyBefore: 5000n, supplyAfter: 5000n };
  it("passes an exact transfer", () => {
    expect(evaluateTransferDeltas(base)).toEqual([]);
  });
  it("detects a transfer tax", () => {
    expect(evaluateTransferDeltas({ ...base, recipientAfter: 95n }).map((f) => f.code)).toEqual(["fee-on-transfer"]);
  });
  it("detects a burn that changes supply", () => {
    expect(evaluateTransferDeltas({ ...base, recipientAfter: 99n, supplyAfter: 4999n }).map((f) => f.code)).toEqual(["fee-on-transfer", "supply-changed"]);
  });
  it("detects a sender charged more than the amount and an over-credit", () => {
    expect(evaluateTransferDeltas({ ...base, senderAfter: 890n }).map((f) => f.code)).toEqual(["sender-delta-mismatch"]);
    expect(evaluateTransferDeltas({ ...base, recipientAfter: 101n }).map((f) => f.code)).toEqual(["recipient-delta-over"]);
  });
  it("detects rebasing while idle", () => {
    expect(evaluateIdleDrift("idle", [1n, 2n], [1n, 2n])).toEqual([]);
    expect(evaluateIdleDrift("idle", [1n, 2n], [1n, 3n])[0].code).toBe("rebasing");
  });
  it("offers distinct candidate balance slots", () => {
    const keys = balanceSlotCandidates("0x" + "12".repeat(20)).map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("public RPC client", () => {
  it("refuses every state-changing method before touching the network", async () => {
    const rpc = httpRpc("https://rpc.invalid.example");
    for (const m of ["eth_sendTransaction", "eth_sendRawTransaction", "anvil_setStorageAt", "evm_mine", "personal_sign", "eth_sign"]) {
      await expect(rpc.request(m, [])).rejects.toThrow(/refusing state-changing method/);
    }
  });
});
