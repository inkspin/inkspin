/**
 * Seeds the LOCAL Anvil chain (31337) with First Press · 001:
 * 14 mock ERC-20s, the InkSpinEntropy commit-reveal randomness contract, the real machine contract,
 * full prefunding, a fee budget, and open(). Writes deployments/local.json.
 * Mainnet token addresses are never executable targets here; every token is a fresh mock.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { keccak256, parseEther, stringToHex } from "viem";
import { ENTRY_PRICE_RAW } from "../../src/domain/economics";
import { FIRST_PRESS } from "../../src/domain/manifest";
import { ABI_VERSION, inkSpinMachineAbi, inkSpinMachineBytecode, inkSpinEntropyAbi, inkSpinEntropyBytecode, mockErc20Abi, mockErc20Bytecode } from "../../src/lib/chain/generated";
import { LOCAL_CHAIN_ID, LOCAL_ENTROPY_LENGTH, LOCAL_ENTROPY_SEED, LOCAL_ROLES } from "../../src/lib/chain/local-keys";
import { chainHead, ENTROPY_KIND } from "../../src/domain/entropy";
import { assertLocalChain, LOCAL_MANIFEST, publicClient, RPC, wallet } from "./common";

async function main() {
  await assertLocalChain();
  const deployer = wallet(LOCAL_ROLES.deployer);
  const signer = wallet(LOCAL_ROLES.eligibilitySigner).account.address;
  const startBlock = await publicClient.getBlockNumber();

  async function deploy(abi: readonly unknown[], bytecode: string, args: unknown[]): Promise<`0x${string}`> {
    const hash = await deployer.deployContract({ abi: abi as never, bytecode: bytecode as `0x${string}`, args: args as never });
    const rc = await publicClient.waitForTransactionReceipt({ hash });
    if (!rc.contractAddress) throw new Error("deployment failed");
    return rc.contractAddress;
  }

  console.log(`Deploying ${FIRST_PRESS.slots.length} mock prize tokens…`);
  const tokens = [];
  for (const s of FIRST_PRESS.slots) {
    const address = await deploy(mockErc20Abi, mockErc20Bytecode, [`Mock ${s.name}`, `m${s.symbol}`, s.decimals]);
    tokens.push({ slug: s.slug, symbol: s.symbol, address, decimals: s.decimals, amountPerCapsule: s.demoAmount, initialCount: s.initialCount, mock: true });
  }

  console.log("Deploying InkSpinEntropy (commit-reveal randomness) with the local test hash chain…");
  const head = chainHead(keccak256(stringToHex(LOCAL_ENTROPY_SEED)), LOCAL_ENTROPY_LENGTH);
  const provider = await deploy(inkSpinEntropyAbi, inkSpinEntropyBytecode, [head, BigInt(LOCAL_ENTROPY_LENGTH), 0n, deployer.account.address]);

  // Paid entry: $5 per spin in a mock USDC that is only the fee token, not a prize.
  const entry = { symbol: "USDC", decimals: 6, address: await deploy(mockErc20Abi, mockErc20Bytecode, ["Mock USD Coin (entry fee)", "mUSDC", 6]) };
  console.log("Giving each eligible test player 200 mock USDC for entry fees…");
  for (const i of LOCAL_ROLES.players) {
    const h = await deployer.writeContract({ address: entry.address, abi: mockErc20Abi, functionName: "mint", args: [wallet(i).account.address, 200n * 10n ** BigInt(entry.decimals)] });
    await publicClient.waitForTransactionReceipt({ hash: h });
  }

  const now = (await publicClient.getBlock()).timestamp;
  const editionId = keccak256(stringToHex(FIRST_PRESS.id));
  const perWalletLimit = 30;
  const closesAt = now + 30n * 24n * 3600n;
  const requestTimeout = BigInt(process.env.INKSPIN_REQUEST_TIMEOUT ?? 120);
  const cfg = {
    editionId,
    provider,
    eligibilitySigner: signer,
    perWalletLimit,
    closesAt,
    requestTimeout,
    configurator: deployer.account.address,
    pauser: deployer.account.address,
    treasurer: deployer.account.address,
    entryToken: entry.address,
    entryPrice: BigInt(ENTRY_PRICE_RAW),
  };
  const slots = tokens.map((t) => ({ token: t.address, amountPerCapsule: BigInt(t.amountPerCapsule), initialCount: t.initialCount }));
  console.log("Deploying InkSpinMachine…");
  const machine = await deploy(inkSpinMachineAbi, inkSpinMachineBytecode, [cfg, slots]);

  await publicClient.waitForTransactionReceipt({ hash: await deployer.writeContract({ address: provider, abi: inkSpinEntropyAbi, functionName: "bindConsumer", args: [machine] }) });
  console.log("Funding every slot exactly and opening…");
  for (const t of tokens) {
    const need = BigInt(t.amountPerCapsule) * BigInt(t.initialCount);
    for (const [fn, args] of [
      ["mint", [deployer.account.address, need]],
      ["approve", [machine, need]],
    ] as const) {
      const h = await deployer.writeContract({ address: t.address, abi: mockErc20Abi, functionName: fn, args: args as never });
      await publicClient.waitForTransactionReceipt({ hash: h });
    }
    const h = await deployer.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "fund", args: [t.address, need] });
    await publicClient.waitForTransactionReceipt({ hash: h });
  }
  await publicClient.waitForTransactionReceipt({ hash: await deployer.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "fundFees", value: parseEther("0.1") }) });
  await publicClient.waitForTransactionReceipt({ hash: await deployer.writeContract({ address: machine, abi: inkSpinMachineAbi, functionName: "open" }) });

  const [machineCode, providerCode, configHash, state, total] = await Promise.all([
    publicClient.getCode({ address: machine }),
    publicClient.getCode({ address: provider }),
    publicClient.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "configHash" }),
    publicClient.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "state" }),
    publicClient.readContract({ address: machine, abi: inkSpinMachineAbi, functionName: "totalRemaining" }),
  ]);
  if (state !== 1 || total !== 200) throw new Error(`unexpected machine state ${state} / ${total}`);

  const manifest = {
    chainId: LOCAL_CHAIN_ID,
    network: "local",
    rpcUrl: RPC,
    machine,
    provider,
    providerIsMock: false,
    providerKind: ENTROPY_KIND,
    eligibilitySigner: signer,
    deploymentBlock: (startBlock + 1n).toString(),
    bytecodeHashes: { machine: keccak256(machineCode!), provider: keccak256(providerCode!) },
    abiVersion: ABI_VERSION,
    editionId,
    campaignId: `${FIRST_PRESS.id}-local`,
    configHash,
    perWalletLimit,
    closesAt: Number(closesAt),
    requestTimeout: Number(requestTimeout),
    entry: { token: entry.address, price: ENTRY_PRICE_RAW, decimals: entry.decimals, symbol: entry.symbol },
    tokens,
    createdAt: new Date().toISOString(),
  };
  mkdirSync(path.dirname(LOCAL_MANIFEST), { recursive: true });
  writeFileSync(LOCAL_MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`\nOpen with 200 capsules. Machine ${machine}\nManifest written to deployments/local.json`);
  console.log(`Eligible test players: Anvil accounts ${LOCAL_ROLES.players.join(", ")} (limit ${perWalletLimit} draws each).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
