import { describe, expect, it } from "vitest";
import { countryDecision, countryRule, describeRule, noCountriesConfigured } from "@/lib/server/eligibility";

describe("country rule: all countries except Pakistan", () => {
  const rule = countryRule({ INKSPIN_ALLOWED_COUNTRIES: "*", INKSPIN_BLOCKED_COUNTRIES: "PK" });

  it("allows any other country", () => {
    for (const c of ["US", "GB", "IN", "AE", "DE", "JP", "BR", "ng"]) expect(countryDecision(rule, c).ok, c).toBe(true);
  });
  it("refuses Pakistan, in any letter case", () => {
    expect(countryDecision(rule, "PK")).toEqual({ ok: false, reason: "Paid spins are not available in your location." });
    expect(countryDecision(rule, "pk").ok).toBe(false);
    expect(countryDecision(rule, " PK ").ok).toBe(false);
  });
  it("refuses when the location is unknown, so a blocked country can't slip through", () => {
    expect(countryDecision(rule, null).ok).toBe(false);
    expect(countryDecision(rule, "").ok).toBe(false);
  });
  it("describes itself plainly", () => {
    expect(describeRule(rule)).toBe("all countries except PK");
  });
});

describe("other country rules", () => {
  it("nothing configured means nobody can play", () => {
    const r = countryRule({});
    expect(noCountriesConfigured(r)).toBe(true);
    expect(countryDecision(r, "US").ok).toBe(false);
    expect(describeRule(r)).toBe("no countries set");
  });
  it("a block list alone does not permit anyone", () => {
    expect(countryDecision(countryRule({ INKSPIN_BLOCKED_COUNTRIES: "PK" }), "US").ok).toBe(false);
  });
  it("an allow list permits only those countries", () => {
    const r = countryRule({ INKSPIN_ALLOWED_COUNTRIES: "GB, IN" });
    expect(countryDecision(r, "GB").ok).toBe(true);
    expect(countryDecision(r, "US").ok).toBe(false);
    expect(describeRule(r)).toBe("GB, IN");
  });
});
