import { z } from "zod";
import type { EditionDef, SlotDef, Tier } from "./types";

/**
 * First Press · 001 design seed.
 *
 * Addresses are Ink mainnet (chain 57073) CANDIDATES taken from the founder's brief.
 * They are research inputs. Nothing in the app treats them as a trusted spending
 * allowlist: demo mode never touches a chain, local mode uses mock tokens, and any real
 * campaign needs a reviewed manifest produced by `npm run tokens:verify`.
 */

export const INK_MAINNET_CHAIN_ID = 57073;

const addressSchema = z
  .string()
  .regex(/^0x[0-9a-f]{40}$/, "address must be 0x + 40 lowercase hex chars");

const tierSchema = z.enum(["common", "rare", "epic", "legendary"]);

const amountSchema = z
  .string()
  .regex(/^[1-9][0-9]*$/, "amount must be a positive base-unit integer string");

export const slotSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+-[0-9a-f]{4}$/),
  symbol: z.string().min(1).max(16),
  name: z.string().min(1).max(64),
  candidateAddress: addressSchema,
  tier: tierSchema,
  initialCount: z.number().int().positive().max(10_000),
  decimals: z.number().int().min(0).max(36),
  demoAmount: amountSchema,
  note: z.string(),
  group: z.enum(["community", "major"]),
  stamp: z.object({ title: z.string(), depicts: z.string() }),
});

export const editionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    number: z.string().min(1),
    slots: z.array(slotSchema).min(1).max(32),
  })
  .superRefine((ed, ctx) => {
    const seen = new Map<string, string>();
    for (const key of ["slug", "candidateAddress", "symbol"] as const) {
      seen.clear();
      for (const s of ed.slots) {
        const v = s[key].toLowerCase();
        if (seen.has(v)) {
          ctx.addIssue({ code: "custom", message: `duplicate ${key}: ${v} (${seen.get(v)} and ${s.slug})` });
        }
        seen.set(v, s.slug);
      }
    }
    const total = ed.slots.reduce((a, s) => a + s.initialCount, 0);
    if (total > 10_000) ctx.addIssue({ code: "custom", message: `too many capsules: ${total}` });
  });

interface SeedRow {
  symbol: string;
  name: string;
  address: string;
  tier: Tier;
  count: number;
  decimals: number;
  /** Whole-unit demo quantity as a decimal string. */
  demoUnits: string;
  group: "community" | "major";
  note: string;
  stamp: { title: string; depicts: string };
}

/**
 * Where the five slots come from: the founder picked these five DEX Screener Ink pairs on
 * 2026-12-24 ("start small"). Contract addresses were resolved through the DEX Screener pairs
 * API and decimals were read from each contract on Ink. This is not a ranking or an endorsement.
 * Slots never rotate automatically.
 */
export const SEED_SOURCE = { url: "https://dexscreener.com/ink", order: "Founder's selection of five listed pairs", capturedAt: "2026-12-24", block: 64588912 } as const;

function pairNote(pair: string, extra = ""): string {
  return `Chosen by the founder from DEX Screener's Ink listings on 24 Dec 2026 (pair ${pair.slice(0, 10)}…). Candidate contract resolved from that listing — not yet approved by the operator, and not an endorsement.${extra}`;
}

/**
 * Ordered exactly like the reward table. This order is the canonical slot order.
 * Rarity is an edition design choice. Play-money units were sized to roughly $4 per capsule at
 * the prices shown on the page at capture (indicative only), under the $5 entry price.
 */
const SEED: SeedRow[] = [
  { symbol: "HKT", name: "HOOKIT", address: "0xcf010ba185fd6ee6027b141e2c32614d673f8258", tier: "common", count: 60, decimals: 18, demoUnits: "650", group: "community", note: pairNote("0xdc2f8c6d0a436fd2"),
    stamp: { title: "Hook & Pulley", depicts: "A cargo hook lowering a crate of fresh paper through the ceiling hatch." } },
  { symbol: "SENTRY", name: "Sentry", address: "0x33fff28d963ecd1af7bfcffd271b688a137d46b8", tier: "common", count: 60, decimals: 18, demoUnits: "750", group: "community", note: pairNote("0x646984d72c4442f3", " Its listed pair was about 1 day old at capture."),
    stamp: { title: "Door Crab", depicts: "The shop's door crab on watch, holding an ink roller like a halberd." } },
  { symbol: "BEAST", name: "Kraken Mascot", address: "0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a", tier: "rare", count: 45, decimals: 18, demoUnits: "1750", group: "community", note: pairNote("0xd3230d19e1f2b9ea"),
    stamp: { title: "Diver Cat", depicts: "A cat in a brass diving helmet minding the front counter." } },
  { symbol: "WIRED", name: "WIRED", address: "0xc7d264d906b488ef6660005af5450c979f58006c", tier: "epic", count: 25, decimals: 18, demoUnits: "0.0006", group: "community", note: pairNote("0x63a8a790907aa6e9", " Total supply is under 200 tokens and the contract is an upgradeable proxy."),
    stamp: { title: "Diving Bell", depicts: "A faceted glass diving bell breathing a column of bubbles." } },
  { symbol: "QUOTRON", name: "QUOTRONS", address: "0xfe858a0dd13db45cc11e89902b44e139865e2012", tier: "legendary", count: 10, decimals: 18, demoUnits: "0.0011", group: "community", note: pairNote("0x2edb48a4d01bf1cc", " The contract has an owner and a pause function."),
    stamp: { title: "The Gold Press", depicts: "The studio's oldest hand press, gilded, with a gold capsule on its bed." } },
];

/** Convert a decimal whole-unit string to base units without floating point. */
export function parseUnitsExact(value: string, decimals: number): bigint {
  if (!/^\d+(\.\d+)?$/.test(value)) throw new Error(`invalid decimal: ${value}`);
  const [whole, frac = ""] = value.split(".");
  if (frac.length > decimals) throw new Error(`too many decimals in ${value} for ${decimals}`);
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

function toSlot(row: SeedRow): SlotDef {
  return {
    slug: `${row.symbol.toLowerCase()}-${row.address.slice(-4)}`,
    symbol: row.symbol,
    name: row.name,
    candidateAddress: row.address as `0x${string}`,
    tier: row.tier,
    initialCount: row.count,
    decimals: row.decimals,
    demoAmount: parseUnitsExact(row.demoUnits, row.decimals).toString(),
    note: row.note,
    group: row.group,
    stamp: row.stamp,
  };
}

export function validateEdition(input: unknown): EditionDef {
  return editionSchema.parse(input) as EditionDef;
}

export const FIRST_PRESS: EditionDef = validateEdition({
  id: "first-press-001",
  name: "First Press",
  number: "001",
  slots: SEED.map(toSlot),
});

export const TOTAL_CAPSULES = FIRST_PRESS.slots.reduce((a, s) => a + s.initialCount, 0);

export function slotBySlug(slug: string): (SlotDef & { index: number }) | undefined {
  const index = FIRST_PRESS.slots.findIndex((s) => s.slug === slug);
  return index < 0 ? undefined : { ...FIRST_PRESS.slots[index], index };
}

export function explorerTokenUrl(address: string): string {
  return `https://explorer.inkonchain.com/token/${address}`;
}

export function codexTokenUrl(address: string): string {
  return `https://scan.codex.io/ink/address/${address}`;
}

