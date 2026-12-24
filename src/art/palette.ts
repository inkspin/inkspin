import type { Tier } from "@/domain/types";

export const C = {
  paper: "#F5F2FF",
  ink: "#1A1033",
  violet: "#6038EB",
  shadow: "#342080",
  mint: "#69F1CA",
  persimmon: "#FF663F",
  lilac: "#DCD3FA",
  lilacDeep: "#B9A9F2",
  white: "#FFFFFF",
  gold: "#D9A520",
} as const;

/** A two-colour print palette: line/ink colour, one spot colour, paper, and a light tint. */
export interface PrintPalette {
  ink: string;
  spot: string;
  paper: string;
  tint: string;
}

export const PAL_DEFAULT: PrintPalette = { ink: C.ink, spot: C.violet, paper: C.paper, tint: C.lilac };

export const PAL_LOCKED: PrintPalette = { ink: "#D9D0F4", spot: "#E4DDF8", paper: "#EFEAFC", tint: "#E9E3FA" };

export function tierPalette(tier: Tier, gradientId?: string): PrintPalette {
  switch (tier) {
    case "common":
      return { ink: C.ink, spot: C.violet, paper: "#FBFAFF", tint: C.lilac };
    case "rare":
      return { ink: C.ink, spot: "#2FD3A6", paper: "#F7FFFC", tint: "#C8F8EA" };
    case "epic":
      return { ink: C.ink, spot: gradientId ? `url(#${gradientId})` : C.violet, paper: "#FBFAFF", tint: "#E6DEFF" };
    case "legendary":
      return { ink: "#3A2408", spot: gradientId ? `url(#${gradientId})` : C.gold, paper: "#FFFBEF", tint: "#F8E7B0" };
  }
}

export const TIER_COLOR: Record<Tier, string> = {
  common: C.violet,
  rare: "#17B890",
  epic: "#B04CE6",
  legendary: "#C48A0A",
};

/** Decorative capsule colours. Deliberately unrelated to rarity or outcome. */
export const CAPSULE_COLORS = ["#6038EB", "#69F1CA", "#B9A9F2", "#FF663F", "#342080", "#8E6CF5", "#3FD9B0", "#F2B8FF"] as const;

/** Stable small hash for decorative choices (never used for outcomes). */
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
