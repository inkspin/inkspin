import { z } from "zod";

/**
 * Validated public environment. Only NEXT_PUBLIC_* values may be read here: this module is
 * bundled into the browser. Server-only secrets live in src/lib/server-env.ts.
 * Each variable is referenced literally so Next.js can inline it at build time.
 */

const flag = z
  .enum(["0", "1", "true", "false", ""])
  .optional()
  .transform((v) => v === "1" || v === "true");

const schema = z.object({
  enableLocalChain: flag,
  enableSepolia: flag,
  /** Sponsor-funded mainnet rewards. Off by default; activation also needs the preflight gate. */
  mainnetRewards: flag,
  /** Mode a first-time visitor lands in. */
  defaultMode: z.enum(["demo", "local", "sepolia", "ink"]).optional().or(z.literal("").transform(() => undefined)).transform((v) => v ?? "demo"),
  /** Remove the play-money mode from this build (the public site runs the real machine only). */
  hidePlayMoney: flag,
  walletConnectProjectId: z.string().trim().min(8).optional().or(z.literal("").transform(() => undefined)),
  supportEmail: z.string().trim().email().optional().or(z.literal("").transform(() => undefined)),
  socialX: z.string().trim().url().optional().or(z.literal("").transform(() => undefined)),
  siteUrl: z.string().trim().url().optional().or(z.literal("").transform(() => undefined)),
  /** Local test chain RPC (local builds only). */
  localRpc: z.string().trim().url().optional().or(z.literal("").transform(() => undefined)),
});

export const env = schema.parse({
  enableLocalChain: process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN,
  enableSepolia: process.env.NEXT_PUBLIC_ENABLE_SEPOLIA,
  mainnetRewards: process.env.NEXT_PUBLIC_MAINNET_REWARDS,
  defaultMode: process.env.NEXT_PUBLIC_DEFAULT_MODE,
  hidePlayMoney: process.env.NEXT_PUBLIC_HIDE_PLAY_MONEY,
  walletConnectProjectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
  socialX: process.env.NEXT_PUBLIC_SOCIAL_X,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  localRpc: process.env.NEXT_PUBLIC_LOCAL_RPC,
});

export type PublicEnv = typeof env;
