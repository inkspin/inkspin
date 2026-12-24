import { describe, expect, it } from "vitest";
import { capsuleCostUsd, evaluateEconomics, usd } from "@/domain/economics";
import { computeFundingRow, fundingCsv } from "@/domain/funding";
import { FIRST_PRESS } from "@/domain/manifest";
import { INK_CHAIN_ID, mainnetActivationBlockers, type ActivationInput } from "@/lib/chain/activation";

const rows = (cost: (s: (typeof FIRST_PRESS.slots)[number]) => string | null) => FIRST_PRESS.slots.map((s) => ({ symbol: s.symbol, count: s.initialCount, costUsdPerCapsule: cost(s) }));

describe("paid-entry economics ($5 a spin)", () => {
  it("strict rule holds when every capsule costs at most price less margin", () => {
    const e = evaluateEconomics(rows(() => "4.50"), "5", 1000);
    expect(e.strictOk).toBe(true);
    expect(e.worstCaseExposureMicro).toBe(0n);
    expect(usd(e.revenueAtSelloutMicro)).toBe("$1,000.00");
    expect(usd(e.totalCostMicro!)).toBe("$900.00");
    expect(usd(e.profitAtSelloutMicro!)).toBe("$100.00");
  });
  it("flags any capsule over the cap and reports the worst-case shortfall", () => {
    const e = evaluateEconomics(rows((s) => (s.tier === "legendary" ? "9.5" : s.tier === "epic" ? "8" : "3")), "5", 1000);
    expect(e.strictOk).toBe(false);
    expect(e.overCap.map((o) => o.symbol)).toEqual(["WIRED", "QUOTRON"]);
    // worst order: 10 legendaries (+4.50 each) then 25 epics (+3 each) = 45 + 75
    expect(usd(e.worstCaseExposureMicro!)).toBe("$120.00");
    expect(e.worstCaseAfterDraws).toBe(35);
    expect(e.editionOk).toBe(true); // 95 + 200 + 495 = 790 ≤ 900
  });
  it("never treats an unknown cost as zero", () => {
    const e = evaluateEconomics(rows((s) => (s.symbol === "BEAST" ? null : "1")));
    expect(e.unknown).toEqual(["BEAST"]);
    expect(e.strictOk).toBe(false);
    expect(e.editionOk).toBe(false);
    expect(e.totalCostMicro).toBeNull();
    expect(e.worstCaseExposureMicro).toBeNull();
  });
  it("computes capsule cost from units × price exactly, rounding up", () => {
    expect(capsuleCostUsd("0.0001", "95000", 8)).toBe("9.5");
    expect(capsuleCostUsd("100", "0.0421", 18)).toBe("4.21");
    expect(capsuleCostUsd("0.000001", "0.0000001", 6)).toBe("0.000001");
    expect(capsuleCostUsd("5", undefined, 6)).toBeNull();
  });
});

describe("funding worksheet", () => {
  const base = { slug: "usdc", symbol: "USDC", address: "0x0", decimals: 6, count: 5, unitsPerCapsule: "5", balance: "20" };
  it("required = count × raw units; shows shortfall; unknown price stays unknown", () => {
    const r = computeFundingRow(base);
    expect(r.requiredRaw).toBe("25000000");
    expect(r.shortfallRaw).toBe("5000000");
    expect(r.funded).toBe(false);
    expect(r.requiredUsd).toBeNull();
    expect(computeFundingRow({ ...base, balance: "25" }).funded).toBe(true);
  });
  it("marks stale prices and exports CSV", () => {
    const r = computeFundingRow({ ...base, priceUsd: "1.0001", priceAt: "2020-01-01T00:00:00Z", priceSource: "manual" });
    expect(r.requiredUsd).toBe("25");
    expect(r.priceStale).toBe(true);
    expect(fundingCsv([r]).split("\n")[1]).toContain('"25000000"');
    expect(computeFundingRow({ ...base, unitsPerCapsule: "0" }).valid).toBe(false);
    expect(computeFundingRow({ ...base, unitsPerCapsule: "abc" }).valid).toBe(false);
  });
});

describe("mainnet activation gate", () => {
  const H = ("0x" + "ab".repeat(32)) as `0x${string}`;
  const A = ("0x" + "11".repeat(20)) as `0x${string}`;
  const good: ActivationInput = {
    flagEnabled: true,
    rpcChainId: INK_CHAIN_ID,
    deployment: { chainId: INK_CHAIN_ID, network: "ink", machine: A, provider: A, providerIsMock: false, eligibilitySigner: A, deploymentBlock: "1", bytecodeHashes: { machine: H, provider: H }, abiVersion: "1", editionId: H, campaignId: "x", configHash: H, perWalletLimit: 1, closesAt: 2, requestTimeout: 60, entry: { token: A, price: "5000000", decimals: 6, symbol: "USDC" }, tokens: [{ slug: "a", symbol: "A", address: A, decimals: 18, amountPerCapsule: "1", initialCount: 1, mock: false }], createdAt: "now" },
    onchainMachineCodeHash: H,
    providerReportsMock: false,
    providerVerifiedForInk: true,
    tokenReport: { generatedAt: new Date().toISOString(), allVerified: true, allApproved: true, distinctEntries: 5 },
    legal: { reviewReference: "r", termsUrl: "https://x/terms", jurisdictionsPolicy: "p" },
    eligibility: { policyReference: "e", signerIsDedicated: true },
    independentReviewReference: "audit-1",
    entryPriceRaw: "5000000",
    paidEntry: { gamingLegalBasisReference: "lic", licensedJurisdictions: ["XX"], ageVerificationPolicy: "a", geoBlockingPolicy: "g", responsiblePlayPolicy: "r" },
    economics: { allCostsKnown: true, strictNoLoss: true },
  };
  it("passes only when everything is in place", () => expect(mainnetActivationBlockers(good)).toEqual([]));
  it.each<[string, Partial<ActivationInput>, RegExp]>([
    ["flag off (default)", { flagEnabled: false }, /not enabled/],
    ["mock provider in manifest", { deployment: { ...good.deployment!, providerIsMock: true } }, /MOCK randomness provider/],
    ["provider reports IS_MOCK", { providerReportsMock: true }, /IS_MOCK/],
    ["provider unverified for Ink", { providerVerifiedForInk: false }, /has not been verified/],
    ["invalid asset manifest", { tokenReport: { ...good.tokenReport!, allVerified: false } }, /Invalid asset manifest/],
    ["no token report", { tokenReport: null }, /Invalid asset manifest/],
    ["stale token report", { tokenReport: { ...good.tokenReport!, generatedAt: "2020-01-01T00:00:00Z" } }, /stale/],
    ["missing legal config", { legal: null }, /Missing legal configuration/],
    ["missing eligibility config", { eligibility: { policyReference: "e" } }, /Missing eligibility configuration/],
    ["wrong network", { rpcChainId: 763373 }, /Wrong network/],
    ["testnet manifest reused", { deployment: { ...good.deployment!, chainId: 763373, network: "sepolia" } }, /never reused/],
    ["unexpected bytecode", { onchainMachineCodeHash: "0x" + "cd".repeat(32) }, /Unexpected machine bytecode/],
    ["paid entry without licence", { paidEntry: null }, /regulated gambling/],
    ["paid entry losing money", { economics: { allCostsKnown: true, strictNoLoss: false } }, /No-loss rule failed/],
    ["paid entry unknown costs", { economics: { allCostsKnown: false, strictNoLoss: false } }, /never treated as zero/],
    ["no independent review", { independentReviewReference: undefined }, /independent contract review/],
  ])("refuses: %s", (_n, patch, re) => {
    expect(mainnetActivationBlockers({ ...good, ...patch }).join("\n")).toMatch(re);
  });
  it("is fully blocked with defaults", () => {
    expect(mainnetActivationBlockers({ flagEnabled: false, rpcChainId: null, deployment: null, onchainMachineCodeHash: null, providerReportsMock: null, providerVerifiedForInk: false, tokenReport: null, legal: null, eligibility: null, entryPriceRaw: "5000000", paidEntry: null, economics: null }).length).toBeGreaterThan(8);
  });
});
