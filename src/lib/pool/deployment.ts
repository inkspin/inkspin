import { type Address, getAddress } from "viem";
import { z } from "zod";

const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/).transform((a) => getAddress(a) as Address);
const hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

/** Published record of a prize pool: deployments/<network>-pool.json. */
export const poolDeploymentSchema = z.object({
  kind: z.literal("inkspin-pool"),
  network: z.enum(["local", "ink"]),
  chainId: z.number().int(),
  pool: addr,
  random: addr,
  deploymentBlock: z.number().int().nonnegative(),
  owner: addr,
  signer: addr,
  committer: addr,
  codeHashes: z.object({ pool: hash, random: hash }),
  rpcUrl: z.string().url().optional(),
  /** Display metadata for prize tokens. Amounts and odds always come from the contract. */
  tokens: z.array(z.object({ address: addr, symbol: z.string(), name: z.string(), slug: z.string(), decimals: z.number().int() })),
});

export type PoolDeployment = z.infer<typeof poolDeploymentSchema>;
export type PoolNetwork = PoolDeployment["network"];

export const POOL_FILE = (network: PoolNetwork) => `${network}-pool.json`;
