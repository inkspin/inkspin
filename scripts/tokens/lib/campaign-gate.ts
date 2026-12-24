import { foldSymbol } from "./symbols";

/**
 * Campaign gate: a pure check that REFUSES campaign creation unless every reward entry is backed by a
 * fresh, verified, operator-approved review on the expected chain.
 *
 * No I/O and no clock of its own (pass `now`). Reuse it in the deployment preflight and run it again
 * immediately before funding. Passing this gate does not make a token safe; it only proves the
 * paperwork is complete, consistent and recent.
 */

export const INK_MAINNET_CHAIN_ID = 57073;
export const DEFAULT_REQUIRED_ENTRIES = 14;
export const DEFAULT_MAX_REVIEW_AGE_MS = 24 * 60 * 60 * 1000;

export interface CampaignReview {
  /** Status copied from the token evidence report row. */
  status: "verified" | "unverified" | "failed" | string;
  /** Address the review was performed on. */
  address: string;
  chainId: number;
  /** ISO timestamp of the verification run. */
  checkedAt: string;
  block?: number | null;
  /** Decimals read from the chain during review. */
  onchainDecimals: number | null;
  /** Raw onchain symbol (display-safe copy). Kept separate from the UI label. */
  onchainSymbol?: string | null;
  codeHash: string | null;
  implementationCodeHash?: string | null;
}

export interface CampaignApproval {
  /** "approved" is only ever written by a human operator. tokens:verify always writes "pending-operator-review". */
  status: "approved" | "pending-operator-review" | "rejected" | string;
  approvedBy?: string;
  approvedAt?: string;
  /** Decimals the operator approved for amount maths. */
  decimals?: number;
  /** Code hash the operator approved. Must equal the reviewed code hash. */
  codeHash?: string;
}

export interface CampaignEntry {
  slug: string;
  /** Stable UI label. */
  symbol: string;
  address: string;
  chainId: number;
  /** Decimals the campaign will use to compute base-unit amounts. */
  decimals: number;
  review?: CampaignReview | null;
  approval?: CampaignApproval | null;
}

export interface CampaignManifestInput {
  chainId: number;
  entries: CampaignEntry[];
  /** Milliseconds since epoch, or a Date. Required: the gate has no clock of its own. */
  now: number | Date;
  expectedChainId?: number;
  requiredDistinctEntries?: number;
  maxReviewAgeMs?: number;
}

export type GateCode =
  | "TOO_FEW_ENTRIES"
  | "DUPLICATE_ADDRESS"
  | "DUPLICATE_SLUG"
  | "CONFLICTING_IDENTITY"
  | "INVALID_ADDRESS"
  | "UNCERTAIN_ROUTING"
  | "MISSING_REVIEW"
  | "NOT_VERIFIED"
  | "NOT_APPROVED"
  | "DECIMALS_UNAPPROVED"
  | "DECIMALS_MISMATCH"
  | "STALE_REVIEW"
  | "CODE_CHANGED";

export interface GateDiagnostic {
  code: GateCode;
  /** Slug(s) of the offending entries, when applicable. */
  entries: string[];
  message: string;
}

export class CampaignGateError extends Error {
  readonly diagnostics: GateDiagnostic[];
  constructor(diagnostics: GateDiagnostic[]) {
    super(`Campaign creation refused (${diagnostics.length} problem${diagnostics.length === 1 ? "" : "s"}):\n` + diagnostics.map((d) => `  - [${d.code}] ${d.message}`).join("\n"));
    this.name = "CampaignGateError";
    this.diagnostics = diagnostics;
  }
}

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const ZERO = "0x0000000000000000000000000000000000000000";
const HASH_RE = /^0x[0-9a-fA-F]{64}$/;

/** Collect every reason a manifest must be refused. Empty array = the gate would pass. */
export function checkCampaignManifest(input: CampaignManifestInput): GateDiagnostic[] {
  const out: GateDiagnostic[] = [];
  const add = (code: GateCode, entries: string[], message: string) => out.push({ code, entries, message });
  const expectedChain = input.expectedChainId ?? INK_MAINNET_CHAIN_ID;
  const required = input.requiredDistinctEntries ?? DEFAULT_REQUIRED_ENTRIES;
  const maxAge = input.maxReviewAgeMs ?? DEFAULT_MAX_REVIEW_AGE_MS;
  const now = input.now instanceof Date ? input.now.getTime() : input.now;
  const entries = Array.isArray(input.entries) ? input.entries : [];

  if (!Number.isFinite(now)) add("STALE_REVIEW", [], "no valid current time was supplied, so review freshness cannot be established");
  if (input.chainId !== expectedChain) add("UNCERTAIN_ROUTING", [], `manifest chain id ${input.chainId} is not the expected chain ${expectedChain}`);

  // --- per entry ---
  const byAddress = new Map<string, string[]>();
  const bySlug = new Map<string, number>();
  const bySymbol = new Map<string, Map<string, string[]>>();
  for (const e of entries) {
    const slug = String(e.slug ?? "(no slug)");
    bySlug.set(slug, (bySlug.get(slug) ?? 0) + 1);
    const addressOk = typeof e.address === "string" && ADDRESS_RE.test(e.address) && e.address.toLowerCase() !== ZERO;
    if (!addressOk) {
      const hint = typeof e.address === "string" && /^0x[0-9a-fA-F]{64}$/.test(e.address) ? " (this looks like a pool id or hash — a pool identifier is never a reward address)" : "";
      add("INVALID_ADDRESS", [slug], `${slug}: "${String(e.address).slice(0, 70)}" is not a usable 20-byte token address${hint}`);
    } else {
      const a = e.address.toLowerCase();
      byAddress.set(a, [...(byAddress.get(a) ?? []), slug]);
      for (const label of new Set([foldSymbol(String(e.symbol ?? "")), foldSymbol(String(e.review?.onchainSymbol ?? ""))])) {
        if (!label) continue;
        if (!bySymbol.has(label)) bySymbol.set(label, new Map());
        const m = bySymbol.get(label)!;
        m.set(a, [...(m.get(a) ?? []), slug]);
      }
    }
    if (e.chainId !== expectedChain) add("UNCERTAIN_ROUTING", [slug], `${slug}: entry is routed to chain ${e.chainId}, expected ${expectedChain}`);
    if (!Number.isInteger(e.decimals) || e.decimals < 0 || e.decimals > 36) add("DECIMALS_UNAPPROVED", [slug], `${slug}: campaign decimals "${e.decimals}" are not a valid integer`);

    const r = e.review;
    if (!r) {
      add("MISSING_REVIEW", [slug], `${slug}: no verification review is attached`);
    } else {
      if (r.status !== "verified") add("NOT_VERIFIED", [slug], `${slug}: review status is "${r.status}", not "verified" (offline, failed and incomplete checks never qualify)`);
      if (typeof r.address !== "string" || !addressOk || r.address.toLowerCase() !== e.address.toLowerCase()) {
        add("CONFLICTING_IDENTITY", [slug], `${slug}: the review was performed on ${String(r.address)}, not on the entry address ${String(e.address)}`);
      }
      if (r.chainId !== expectedChain) add("UNCERTAIN_ROUTING", [slug], `${slug}: the review was performed on chain ${r.chainId}, expected ${expectedChain}`);
      if (r.onchainDecimals === null || r.onchainDecimals === undefined) add("DECIMALS_UNAPPROVED", [slug], `${slug}: onchain decimals were not established by the review`);
      else if (r.onchainDecimals !== e.decimals) add("DECIMALS_MISMATCH", [slug], `${slug}: campaign uses ${e.decimals} decimals but the chain reports ${r.onchainDecimals}`);
      if (!r.codeHash || !HASH_RE.test(r.codeHash)) add("UNCERTAIN_ROUTING", [slug], `${slug}: the review carries no code hash, so deployed code at the address is not established`);
      const t = Date.parse(r.checkedAt);
      if (!Number.isFinite(t)) add("STALE_REVIEW", [slug], `${slug}: review timestamp "${String(r.checkedAt)}" is not a valid date`);
      else if (Number.isFinite(now)) {
        if (t > now + 5 * 60_000) add("STALE_REVIEW", [slug], `${slug}: review timestamp ${r.checkedAt} is in the future`);
        else if (now - t > maxAge) add("STALE_REVIEW", [slug], `${slug}: review is ${((now - t) / 3_600_000).toFixed(1)}h old; the limit is ${(maxAge / 3_600_000).toFixed(1)}h — rerun tokens:verify`);
      }
    }

    const ap = e.approval;
    if (!ap || ap.status !== "approved") {
      add("NOT_APPROVED", [slug], `${slug}: operator approval is "${ap?.status ?? "missing"}", not "approved"`);
    } else {
      if (!ap.approvedBy || !ap.approvedAt || !Number.isFinite(Date.parse(ap.approvedAt))) add("NOT_APPROVED", [slug], `${slug}: approval has no named approver or valid approval time`);
      else if (r && Number.isFinite(Date.parse(r.checkedAt)) && Date.parse(ap.approvedAt) < Date.parse(r.checkedAt)) {
        add("NOT_APPROVED", [slug], `${slug}: approval (${ap.approvedAt}) predates the review it is attached to (${r.checkedAt})`);
      }
      if (ap.decimals === undefined || ap.decimals === null) add("DECIMALS_UNAPPROVED", [slug], `${slug}: the approval does not state the approved decimals`);
      else if (ap.decimals !== e.decimals) add("DECIMALS_UNAPPROVED", [slug], `${slug}: approved decimals ${ap.decimals} differ from the campaign's ${e.decimals}`);
      if (r?.codeHash && (!ap.codeHash || ap.codeHash.toLowerCase() !== r.codeHash.toLowerCase())) {
        add("CODE_CHANGED", [slug], `${slug}: the approved code hash ${ap.codeHash ?? "(none)"} does not match the reviewed code hash ${r.codeHash}`);
      }
    }
  }

  // --- cross-entry ---
  for (const [address, slugs] of byAddress) {
    if (slugs.length > 1) add("DUPLICATE_ADDRESS", slugs, `address ${address} is used by ${slugs.length} entries (${slugs.join(", ")})`);
  }
  for (const [slug, n] of bySlug) if (n > 1) add("DUPLICATE_SLUG", [slug], `slug "${slug}" is used ${n} times; routing ids must be unique`);
  for (const [label, addrs] of bySymbol) {
    if (addrs.size > 1) {
      const detail = [...addrs.entries()].map(([a, s]) => `${a} (${[...new Set(s)].join(", ")})`).join(" vs ");
      add("CONFLICTING_IDENTITY", [...new Set([...addrs.values()].flat())], `symbol "${label}" is claimed by ${addrs.size} different contracts: ${detail}. Assets that share a ticker must never be merged or shipped side by side`);
    }
  }
  const distinct = byAddress.size;
  if (distinct < required) add("TOO_FEW_ENTRIES", [], `${distinct} distinct valid token address(es) found; ${required} are required. Slots are never silently dropped, substituted or reweighted`);

  return out;
}

/** Throws `CampaignGateError` listing every problem. Returns the entries untouched when the manifest passes. */
export function assertCampaignManifest(input: CampaignManifestInput): CampaignEntry[] {
  const diagnostics = checkCampaignManifest(input);
  if (diagnostics.length > 0) throw new CampaignGateError(diagnostics);
  return input.entries;
}

/** Shape of a token evidence report row that this helper reads (subset of tokens:verify output). */
export interface EvidenceRowLike {
  slug: string;
  uiSymbol: string;
  address: string;
  expectedDecimals: number;
  status: string;
  approval: string;
  checkedAt: string;
  block: number | null;
  chainId: { primary: number | null };
  code: { codeHash: string | null };
  onchain: { decimals: number | null; symbol: { display: string | null } };
  proxy: { implementationCodeHash: string | null };
}

/**
 * Turn a token evidence report into gate input. Approvals are taken ONLY from the separate,
 * operator-authored `approvals` map (lowercase address -> approval); the report itself never approves.
 */
export function campaignInputFromEvidence(
  report: { chainId: number; rows: EvidenceRowLike[] },
  approvals: Record<string, CampaignApproval>,
  now: number | Date,
): CampaignManifestInput {
  return {
    chainId: report.chainId,
    now,
    entries: report.rows.map((r) => ({
      slug: r.slug,
      symbol: r.uiSymbol,
      address: r.address,
      chainId: report.chainId,
      decimals: r.expectedDecimals,
      review: {
        status: r.status,
        address: r.address,
        chainId: r.chainId.primary ?? -1,
        checkedAt: r.checkedAt,
        block: r.block,
        onchainDecimals: r.onchain.decimals,
        onchainSymbol: r.onchain.symbol.display,
        codeHash: r.code.codeHash,
        implementationCodeHash: r.proxy.implementationCodeHash,
      },
      approval: approvals[r.address.toLowerCase()] ?? { status: r.approval },
    })),
  };
}
