import { FIRST_PRESS } from "../../domain/manifest";
import type { Deployment } from "./deployment";

/**
 * Mainnet activation gate. Sponsor-funded rewards on Ink (57073) stay disabled unless EVERY
 * condition holds. Used by the web app, `npm run preflight` and tests. It only ever returns
 * reasons to refuse; passing it is necessary, not sufficient, and never replaces the
 * founder's explicit approval.
 */
export interface ActivationInput {
  /** NEXT_PUBLIC_MAINNET_REWARDS */
  flagEnabled: boolean;
  /** Chain ID reported by the connected RPC. */
  rpcChainId: number | null;
  deployment: Deployment | null;
  /** keccak256 of the machine's on-chain runtime code, if read. */
  onchainMachineCodeHash: string | null;
  /** Result of calling IS_MOCK() on the provider: true, false, or null when the call reverted / was not made. */
  providerReportsMock: boolean | null;
  /** Operator attests the provider integration was verified for chain 57073 (docs/RANDOMNESS.md). */
  providerVerifiedForInk: boolean;
  /** tokens:verify report summary. */
  tokenReport: { generatedAt: string; allVerified: boolean; allApproved: boolean; distinctEntries: number } | null;
  legal: { reviewReference?: string; termsUrl?: string; jurisdictionsPolicy?: string } | null;
  eligibility: { policyReference?: string; signerIsDedicated?: boolean } | null;
  independentReviewReference?: string;
  /** Entry price in base units from the deployment ("0" = free). */
  entryPriceRaw: string;
  /** Required whenever entryPriceRaw > 0: paid entry for chance-based prizes is regulated gaming in many places. */
  paidEntry: { gamingLegalBasisReference?: string; licensedJurisdictions?: string[]; ageVerificationPolicy?: string; geoBlockingPolicy?: string; responsiblePlayPolicy?: string } | null;
  /** Result of the prize-cost check (src/domain/economics.ts) on operator-supplied cost bases. */
  economics: { allCostsKnown: boolean; strictNoLoss: boolean } | null;
  now?: number;
}

export const TOKEN_REPORT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const INK_CHAIN_ID = 57073;
/** Distinct reward tokens the current edition needs. */
export const REQUIRED_ENTRIES = FIRST_PRESS.slots.length;

export function mainnetActivationBlockers(i: ActivationInput): string[] {
  const out: string[] = [];
  const now = i.now ?? Date.now();
  if (!i.flagEnabled) out.push("NEXT_PUBLIC_MAINNET_REWARDS is not enabled (rewards are off by default).");
  if (i.rpcChainId !== INK_CHAIN_ID) out.push(`Wrong network: connected RPC reports chain ${i.rpcChainId ?? "unknown"}, expected ${INK_CHAIN_ID}.`);
  if (!i.deployment) {
    out.push("No deployments/ink.json manifest.");
  } else {
    if (i.deployment.chainId !== INK_CHAIN_ID || i.deployment.network !== "ink") out.push("Deployment manifest is not an Ink mainnet manifest (contract maps are never reused across networks).");
    if (i.deployment.providerIsMock) out.push("Deployment manifest declares a MOCK randomness provider. Mock providers can never be used on mainnet.");
    if (i.deployment.tokens.some((t) => t.mock)) out.push("Deployment manifest contains mock tokens.");
    if (!i.onchainMachineCodeHash) out.push("Machine bytecode on chain has not been read.");
    else if (i.onchainMachineCodeHash.toLowerCase() !== i.deployment.bytecodeHashes.machine.toLowerCase()) out.push("Unexpected machine bytecode: on-chain code hash does not match the manifest.");
  }
  if (i.providerReportsMock === true) out.push("The randomness provider reports IS_MOCK(). Refusing.");
  if (!i.providerVerifiedForInk) out.push("Randomness provider support for Ink mainnet has not been verified and recorded (see docs/RANDOMNESS.md).");
  if (!i.tokenReport) out.push("Invalid asset manifest: no tokens:verify report.");
  else {
    if (!i.tokenReport.allVerified) out.push("Invalid asset manifest: not every reward token is verified.");
    if (!i.tokenReport.allApproved) out.push("Invalid asset manifest: the operator has not approved every reward token.");
    if (i.tokenReport.distinctEntries < REQUIRED_ENTRIES) out.push(`Invalid asset manifest: ${i.tokenReport.distinctEntries} distinct entries, ${REQUIRED_ENTRIES} required.`);
    if (now - Date.parse(i.tokenReport.generatedAt) > TOKEN_REPORT_MAX_AGE_MS) out.push("Token verification report is stale (older than 24 hours). Re-run the preflight immediately before funding.");
  }
  if (!i.legal?.reviewReference || !i.legal.termsUrl || !i.legal.jurisdictionsPolicy) out.push("Missing legal configuration: jurisdiction and promotional review reference, published terms and jurisdiction policy are all required.");
  if (!i.eligibility?.policyReference || !i.eligibility.signerIsDedicated) out.push("Missing eligibility configuration: an explicit eligibility policy and a dedicated authorization signer are required.");
  if (!i.independentReviewReference) out.push("No independent contract review is recorded.");
  if (BigInt(i.entryPriceRaw || "0") > 0n) {
    const p = i.paidEntry;
    if (!p?.gamingLegalBasisReference || !p.licensedJurisdictions?.length) out.push("Paid entry without a recorded gaming licence or written legal basis and an explicit list of permitted jurisdictions. Paid spins for chance-based prizes are regulated gambling in many jurisdictions.");
    if (!p?.ageVerificationPolicy || !p.geoBlockingPolicy) out.push("Paid entry requires age verification and geo-blocking policies that are actually enforced by the eligibility signer.");
    if (!p?.responsiblePlayPolicy) out.push("Paid entry requires a responsible-play policy (limits, self-exclusion, support contact).");
    if (!i.economics) out.push("No prize-cost worksheet: cannot show the edition does not lose money.");
    else {
      if (!i.economics.allCostsKnown) out.push("Prize cost is unknown for at least one token. An unknown cost is never treated as zero.");
      if (!i.economics.strictNoLoss) out.push("No-loss rule failed: at least one capsule's prize costs more than the entry price less margin.");
    }
  }
  return out;
}
