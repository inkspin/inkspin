import { beforeAll, describe, expect, it } from "vitest";
import { CampaignGateError, assertCampaignManifest, checkCampaignManifest, type CampaignEntry, type CampaignManifestInput, type GateCode } from "../../scripts/tokens/lib/campaign-gate";
import { addr, forbidNetwork } from "./helpers";

beforeAll(forbidNetwork);

const NOW = Date.parse("2026-12-24T12:00:00Z");
const HASH = "0x" + "ab".repeat(32);

function entry(i: number, over: Partial<CampaignEntry> = {}): CampaignEntry {
  const address = addr(0x1000 + i);
  return {
    slug: `tok${i}-${address.slice(-4)}`,
    symbol: `TOK${i}`,
    address,
    chainId: 57073,
    decimals: 18,
    review: { status: "verified", address, chainId: 57073, checkedAt: "2026-12-24T10:00:00Z", block: 1, onchainDecimals: 18, onchainSymbol: `TOK${i}`, codeHash: HASH },
    approval: { status: "approved", approvedBy: "operator", approvedAt: "2026-12-24T11:00:00Z", decimals: 18, codeHash: HASH },
    ...over,
  };
}
function manifest(mutate?: (entries: CampaignEntry[]) => void, over: Partial<CampaignManifestInput> = {}): CampaignManifestInput {
  const entries = Array.from({ length: 14 }, (_, i) => entry(i));
  mutate?.(entries);
  return { chainId: 57073, now: NOW, entries, ...over };
}
const codes = (m: CampaignManifestInput): GateCode[] => checkCampaignManifest(m).map((d) => d.code);
function refuses(m: CampaignManifestInput, code: GateCode, text?: RegExp) {
  expect(codes(m)).toContain(code);
  let thrown: unknown;
  try {
    assertCampaignManifest(m);
  } catch (e) {
    thrown = e;
  }
  expect(thrown).toBeInstanceOf(CampaignGateError);
  const err = thrown as CampaignGateError;
  expect(err.diagnostics.some((d) => d.code === code)).toBe(true);
  expect(err.message).toContain(`[${code}]`);
  if (text) expect(err.message).toMatch(text);
}

describe("campaign gate", () => {
  it("passes a complete, fresh, verified and approved 14-entry manifest", () => {
    expect(checkCampaignManifest(manifest())).toEqual([]);
    expect(assertCampaignManifest(manifest())).toHaveLength(14);
  });

  it("refuses fewer than the required distinct entries", () => {
    refuses(manifest((e) => e.pop()), "TOO_FEW_ENTRIES", /13 distinct .* 14 are required/);
    expect(codes(manifest((e) => e.pop(), { requiredDistinctEntries: 13 }))).toEqual([]);
  });

  it("refuses duplicate addresses (case-insensitively) and counts them once", () => {
    const m = manifest((e) => {
      e[3] = entry(3, { address: e[2].address.toUpperCase().replace("0X", "0x"), review: { ...e[2].review!, address: e[2].address }, symbol: e[2].symbol });
    });
    refuses(m, "DUPLICATE_ADDRESS");
    expect(codes(m)).toContain("TOO_FEW_ENTRIES");
  });

  it("refuses duplicate routing slugs", () => {
    refuses(manifest((e) => { e[1].slug = e[0].slug; }), "DUPLICATE_SLUG");
  });

  it("refuses two different contracts presenting the same ticker (the two INKU assets)", () => {
    refuses(manifest((e) => { e[0].symbol = "INKU"; e[1].symbol = "inku"; }), "CONFLICTING_IDENTITY", /symbol "INKU" is claimed by 2 different contracts/);
    // also when the collision is only visible in the raw onchain symbol, including Unicode look-alikes
    refuses(manifest((e) => { e[0].symbol = "USDT0"; e[1].review = { ...e[1].review!, onchainSymbol: "USD₮0" }; }), "CONFLICTING_IDENTITY");
  });

  it("refuses a review performed on a different address", () => {
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, address: addr(0xdead) }; }), "CONFLICTING_IDENTITY", /review was performed on/);
  });

  it("refuses mismatched and unapproved decimals", () => {
    refuses(manifest((e) => { e[0].decimals = 6; e[0].approval = { ...e[0].approval!, decimals: 6 }; }), "DECIMALS_MISMATCH", /uses 6 decimals but the chain reports 18/);
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, onchainDecimals: null }; }), "DECIMALS_UNAPPROVED");
    refuses(manifest((e) => { e[0].approval = { ...e[0].approval!, decimals: undefined }; }), "DECIMALS_UNAPPROVED", /does not state the approved decimals/);
    refuses(manifest((e) => { e[0].approval = { ...e[0].approval!, decimals: 8 }; }), "DECIMALS_UNAPPROVED");
    refuses(manifest((e) => { e[0].decimals = 1.5; }), "DECIMALS_UNAPPROVED");
  });

  it("refuses stale, future-dated and undated reviews", () => {
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, checkedAt: "2026-12-23T11:59:00Z" }; }), "STALE_REVIEW", /24\.0h old; the limit is 24\.0h/);
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, checkedAt: "2026-12-25T00:00:00Z" }; }), "STALE_REVIEW", /in the future/);
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, checkedAt: "yesterday-ish" }; }), "STALE_REVIEW");
    refuses(manifest(undefined, { now: Number.NaN }), "STALE_REVIEW");
    // max age is configurable in both directions
    refuses(manifest(undefined, { maxReviewAgeMs: 60 * 60 * 1000 }), "STALE_REVIEW");
    expect(codes(manifest((e) => { for (const x of e) { x.review = { ...x.review!, checkedAt: "2026-12-22T12:00:00Z" }; } }, { maxReviewAgeMs: 72 * 3_600_000 }))).toEqual([]);
  });

  it("refuses any row that is not verified", () => {
    for (const status of ["unverified", "failed", "", "VERIFIED"]) {
      refuses(manifest((e) => { e[5].review = { ...e[5].review!, status }; }), "NOT_VERIFIED");
    }
    refuses(manifest((e) => { e[5].review = null; }), "MISSING_REVIEW");
  });

  it("refuses any row without a real operator approval", () => {
    refuses(manifest((e) => { e[5].approval = { status: "pending-operator-review" }; }), "NOT_APPROVED", /"pending-operator-review", not "approved"/);
    refuses(manifest((e) => { e[5].approval = null; }), "NOT_APPROVED");
    refuses(manifest((e) => { e[5].approval = { status: "rejected" }; }), "NOT_APPROVED");
    refuses(manifest((e) => { e[5].approval = { ...e[5].approval!, approvedBy: "" }; }), "NOT_APPROVED", /no named approver/);
    refuses(manifest((e) => { e[5].approval = { ...e[5].approval!, approvedAt: "2026-12-24T09:00:00Z" }; }), "NOT_APPROVED", /predates the review/);
  });

  it("refuses an approval bound to different code than was reviewed", () => {
    refuses(manifest((e) => { e[0].approval = { ...e[0].approval!, codeHash: "0x" + "cd".repeat(32) }; }), "CODE_CHANGED");
    refuses(manifest((e) => { e[0].approval = { ...e[0].approval!, codeHash: undefined }; }), "CODE_CHANGED");
  });

  it("refuses uncertain routing: wrong chain anywhere, or no established code", () => {
    refuses(manifest(undefined, { chainId: 763373 }), "UNCERTAIN_ROUTING", /manifest chain id 763373/);
    refuses(manifest((e) => { e[0].chainId = 1; }), "UNCERTAIN_ROUTING", /routed to chain 1/);
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, chainId: 8453 }; }), "UNCERTAIN_ROUTING", /review was performed on chain 8453/);
    refuses(manifest((e) => { e[0].review = { ...e[0].review!, codeHash: null }; }), "UNCERTAIN_ROUTING", /no code hash/);
    // a mainnet manifest is never accepted for a testnet deployment
    refuses(manifest(undefined, { expectedChainId: 763373 }), "UNCERTAIN_ROUTING");
  });

  it("refuses unusable addresses, including a pool id and the zero address", () => {
    refuses(manifest((e) => { e[0].address = "0x677d2a3036c46a2693ac0c564b2d4777d70aec8b42a2543590c38b5c1a5a423b"; }), "INVALID_ADDRESS", /pool identifier is never a reward address/);
    refuses(manifest((e) => { e[0].address = "0x0000000000000000000000000000000000000000"; }), "INVALID_ADDRESS");
    refuses(manifest((e) => { e[0].address = "USDC"; }), "INVALID_ADDRESS");
    expect(codes(manifest((e) => { e[0].address = "USDC"; }))).toContain("TOO_FEW_ENTRIES");
  });

  it("reports every problem at once and refuses an empty manifest", () => {
    const m = manifest((e) => { e[0].chainId = 1; e[1].approval = null; e[2].review = { ...e[2].review!, status: "failed" }; });
    expect(new Set(codes(m))).toEqual(new Set(["UNCERTAIN_ROUTING", "NOT_APPROVED", "NOT_VERIFIED"]));
    refuses({ chainId: 57073, now: NOW, entries: [] }, "TOO_FEW_ENTRIES");
  });

  it("does not mutate its input", () => {
    const m = manifest();
    const snapshot = JSON.stringify(m);
    checkCampaignManifest(m);
    expect(JSON.stringify(m)).toBe(snapshot);
  });
});
