import { z } from "zod";

/**
 * Deployment manifest: one file per network under /deployments. A mainnet contract map is
 * never reused on a testnet: the manifest's chain ID must equal the mode's chain ID, and
 * the machine's on-chain bytecode hash must equal the recorded one before any write.
 */
const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/) as unknown as z.ZodType<`0x${string}`>;
const hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/) as unknown as z.ZodType<`0x${string}`>;

export const deploymentSchema = z.object({
  chainId: z.number().int().positive(),
  network: z.enum(["local", "sepolia", "ink"]),
  rpcUrl: z.string().url().optional(),
  machine: addr,
  provider: addr,
  providerIsMock: z.boolean(),
  /** e.g. "inkspin-commit-reveal-v1" for the in-house entropy contract. */
  providerKind: z.string().optional(),
  eligibilitySigner: addr,
  deploymentBlock: z.string().regex(/^\d+$/),
  bytecodeHashes: z.object({ machine: hash, provider: hash }),
  abiVersion: z.string(),
  editionId: hash,
  campaignId: z.string(),
  configHash: hash,
  perWalletLimit: z.number().int().positive(),
  closesAt: z.number().int().positive(),
  requestTimeout: z.number().int().positive(),
  /** Entry fee per spin. price "0" with a zero token means free mode. */
  entry: z.object({ token: addr, price: z.string().regex(/^\d+$/), decimals: z.number().int().min(0).max(36), symbol: z.string() }),
  tokens: z
    .array(z.object({ slug: z.string(), symbol: z.string(), address: addr, decimals: z.number().int().min(0).max(36), amountPerCapsule: z.string().regex(/^[1-9]\d*$/), initialCount: z.number().int().positive(), mock: z.boolean() }))
    .min(1)
    .max(32),
  createdAt: z.string(),
});

export type Deployment = z.infer<typeof deploymentSchema>;

export async function fetchDeployment(mode: "local" | "sepolia" | "ink"): Promise<Deployment | null> {
  const res = await fetch(`/api/deployment?network=${mode}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Deployment manifest could not be loaded (${res.status})`);
  return deploymentSchema.parse(await res.json());
}
