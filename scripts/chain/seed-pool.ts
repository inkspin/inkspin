/**
 * Seeds a LOCAL prize pool (chain 31337 only): five mock tokens named after the Ink lineup, the
 * InkSpinRandom and InkSpinPool contracts, commitments, a bond, a tiered prize table and stock.
 * Writes deployments/local-pool.json. Every token is a fresh mock; no mainnet address is used.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { type Hex, keccak256, parseEther, parseUnits } from "viem";
import { inkSpinPoolAbi, inkSpinPoolBytecode, inkSpinRandomAbi, inkSpinRandomBytecode, mockErc20Abi, mockErc20Bytecode } from "../../src/lib/chain/generated";
import { LOCAL_CHAIN_ID, LOCAL_ROLES } from "../../src/lib/chain/local-keys";
import { commitmentFor } from "../../src/lib/server/seeds";
import { LOCAL_POOL_SECRET } from "../../src/lib/server/pool";
import { assertLocalChain, publicClient, ROOT, RPC, wallet } from "./common";

/** Local lineup: symbols match the real tokens so the UI shows their logos; amounts are test values. */
export const LOCAL_LINEUP = [
  { symbol: "HKT", name: "Mock HKT", slug: "hkt-8258", decimals: 18, amount: "500", weight: 30, rarity: 0 },
  { symbol: "SENTRY", name: "Mock SENTRY", slug: "sentry-46b8", decimals: 18, amount: "500", weight: 30, rarity: 0 },
  { symbol: "BEAST", name: "Mock BEAST", slug: "beast-194a", decimals: 18, amount: "1500", weight: 25, rarity: 1 },
  { symbol: "WIRED", name: "Mock WIRED", slug: "wired-006c", decimals: 18, amount: "0.0009", weight: 10, rarity: 2 },
  { symbol: "QUOTRON", name: "Mock QUOTRON", slug: "quotron-2012", decimals: 18, amount: "0.004", weight: 5, rarity: 3 },
] as const;

const PRICE = parseEther("0.0006");
const STOCK_PULLS = 200n;

async function main() {
  await assertLocalChain();
  const deployer = wallet(LOCAL_ROLES.deployer);
  const server = wallet(LOCAL_ROLES.eligibilitySigner);
  const startBlock = await publicClient.getBlockNumber();
  const tx = async (p: Promise<Hex>) => publicClient.waitForTransactionReceipt({ hash: await p });
  const deploy = async (abi: readonly unknown[], bytecode: string, args: unknown[]) => {
    const rc = await tx(deployer.deployContract({ abi: abi as never, bytecode: bytecode as Hex, args: args as never }));
    if (!rc.contractAddress) throw new Error("deployment failed");
    return rc.contractAddress;
  };

  console.log("Pool: deploying 5 mock prize tokens…");
  const tokens = [];
  for (const t of LOCAL_LINEUP) tokens.push({ ...t, address: await deploy(mockErc20Abi, mockErc20Bytecode, [t.name, t.symbol, t.decimals]) });

  console.log("Pool: deploying InkSpinRandom and InkSpinPool…");
  const random = await deploy(inkSpinRandomAbi, inkSpinRandomBytecode, [deployer.account.address, server.account.address, 600n, parseEther("0.0003")]);
  const pool = await deploy(inkSpinPoolAbi, inkSpinPoolBytecode, [random, deployer.account.address, server.account.address]);
  await tx(deployer.writeContract({ address: random, abi: inkSpinRandomAbi, functionName: "bindConsumer", args: [pool] }));
  await tx(deployer.writeContract({ address: random, abi: inkSpinRandomAbi, functionName: "depositBond", value: parseEther("0.01") }));
  const hashes = Array.from({ length: 64 }, (_, i) => commitmentFor(LOCAL_POOL_SECRET, i));
  await tx(server.writeContract({ address: random, abi: inkSpinRandomAbi, functionName: "appendCommitments", args: [hashes] }));

  console.log("Pool: publishing the prize table and stocking 200 pulls…");
  const table = tokens.map((t) => ({ token: t.address, weight: BigInt(t.weight), rarity: t.rarity, amount: parseUnits(t.amount, t.decimals) }));
  await tx(deployer.writeContract({ address: pool, abi: inkSpinPoolAbi, functionName: "publish", args: [table, PRICE] }));
  for (const t of table) await tx(deployer.writeContract({ address: t.token, abi: mockErc20Abi, functionName: "mint", args: [pool, t.amount * STOCK_PULLS] }));

  const [pc, rc] = await Promise.all([publicClient.getCode({ address: pool }), publicClient.getCode({ address: random })]);
  const record = {
    kind: "inkspin-pool",
    network: "local",
    chainId: LOCAL_CHAIN_ID,
    pool,
    random,
    deploymentBlock: Number(startBlock),
    owner: deployer.account.address,
    signer: server.account.address,
    committer: server.account.address,
    codeHashes: { pool: keccak256(pc!), random: keccak256(rc!) },
    rpcUrl: RPC,
    tokens: tokens.map((t) => ({ address: t.address, symbol: t.symbol, name: t.name, slug: t.slug, decimals: t.decimals })),
  };
  writeFileSync(path.join(ROOT, "deployments", "local-pool.json"), `${JSON.stringify(record, null, 2)}\n`);
  console.log(`Pool open at ${pool} · price 0.0006 ETH · deployments/local-pool.json written.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
