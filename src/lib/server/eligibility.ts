/**
 * Country rule for paid spins, from server-only settings:
 *   INKSPIN_ALLOWED_COUNTRIES  "*" for every country, or a comma-separated list of ISO codes
 *   INKSPIN_BLOCKED_COUNTRIES  ISO codes refused even when "*" is set (e.g. "PK")
 * The visitor's country comes from the host's IP-country header. If it is missing while any rule
 * is set, the visitor is refused: a blocked country must never slip through.
 */
export interface CountryRule {
  all: boolean;
  allowed: string[];
  blocked: string[];
}

const list = (v: string | undefined) => (v ?? "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);

export function countryRule(env: Record<string, string | undefined> = process.env): CountryRule {
  const allowed = list(env.INKSPIN_ALLOWED_COUNTRIES);
  return { all: allowed.includes("*"), allowed: allowed.filter((c) => c !== "*"), blocked: list(env.INKSPIN_BLOCKED_COUNTRIES) };
}

/** True when no country has been permitted at all (nobody can play). */
export function noCountriesConfigured(r: CountryRule): boolean {
  return !r.all && r.allowed.length === 0;
}

export function countryDecision(r: CountryRule, country: string | null | undefined): { ok: boolean; reason?: string } {
  if (noCountriesConfigured(r)) return { ok: false, reason: "No permitted countries are configured, so nobody is eligible." };
  const c = (country ?? "").trim().toUpperCase();
  if (!c) return { ok: false, reason: "Your location could not be determined, so paid spins are not available." };
  if (r.blocked.includes(c)) return { ok: false, reason: "Paid spins are not available in your location." };
  if (!r.all && !r.allowed.includes(c)) return { ok: false, reason: "Paid spins are not available in your location." };
  return { ok: true };
}

/** Short human description, e.g. "all countries except PK". */
export function describeRule(r: CountryRule): string {
  if (noCountriesConfigured(r)) return "no countries set";
  const base = r.all ? "all countries" : r.allowed.join(", ");
  return r.blocked.length ? `${base} except ${r.blocked.join(", ")}` : base;
}
