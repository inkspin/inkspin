import { type Address, type Hex, type PublicClient, parseAbiItem } from "viem";
import { selectSlot } from "@/domain/inventory";
import { computeWord, ENTROPY_KIND, H } from "@/domain/entropy";
import { toIndex } from "@/domain/range";

/**
 * Rebuilds an edition purely from contract events and recomputes one draw's selection.
 * No browser APIs: shared by /verify and the offline CLI verifier.
 */

export const EVENTS = {
  configured: parseAbiItem("event Configured(bytes32 indexed editionId, bytes32 indexed configHash, uint256 chainId, address provider, address eligibilitySigner, uint32 perWalletLimit, uint64 closesAt, uint64 requestTimeout, (address token, uint256 amountPerCapsule, uint32 initialCount)[] slots, address entryToken, uint256 entryPrice)"),
  requested: parseAbiItem("event DrawRequested(uint256 indexed drawId, address indexed player, uint256 indexed requestId, uint64 revision, uint32 totalRemaining, uint64 deadline)"),
  delivered: parseAbiItem("event RandomnessDelivered(uint256 indexed drawId, uint256 indexed requestId, uint256 word)"),
  settled: parseAbiItem("event DrawSettled(uint256 indexed drawId, address indexed player, uint8 slot, uint32 index, uint32 totalBefore, uint32 slotCountBefore, address indexed token, uint256 amount, uint64 newRevision, uint32 serial)"),
  claimed: parseAbiItem("event Claimed(uint256 indexed drawId, address indexed player, address indexed token, uint256 amount, address caller)"),
} as const;

export interface ChainCheck {
  label: string;
  expected: string;
  actual: string;
  ok: boolean;
}

export interface ChainVerification {
  found: boolean;
  settled: boolean;
  ok: boolean;
  checks: ChainCheck[];
  countsBefore: number[];
  txs: { request?: Hex; word?: Hex; settle?: Hex };
  provider?: Address;
  word?: bigint;
  requestId?: bigint;
  message?: string;
}

/** Ink's public RPC refuses eth_getLogs over more than 1,000 blocks (-32602), so stay under it. */
const CHUNK = 1000n;

/** Bounded log reads from the deployment block. */
export async function readLogs<const E extends (typeof EVENTS)[keyof typeof EVENTS]>(client: PublicClient, address: Address, event: E, fromBlock: bigint, toBlock: bigint, args?: Record<string, unknown>) {
  const ranges: [bigint, bigint][] = [];
  for (let from = fromBlock; from <= toBlock; from += CHUNK) ranges.push([from, from + CHUNK - 1n > toBlock ? toBlock : from + CHUNK - 1n]);
  const get = ([from, to]: [bigint, bigint]) => client.getLogs({ address, event, fromBlock: from, toBlock: to, args: args as never });
  const out: Awaited<ReturnType<typeof get>> = [];
  // A few ranges at a time, kept in block order.
  for (let i = 0; i < ranges.length; i += 4) for (const part of await Promise.all(ranges.slice(i, i + 4).map(get))) out.push(...part);
  return out;
}

export async function verifyDrawOnChain(client: PublicClient, machine: Address, deploymentBlock: bigint, drawId: bigint): Promise<ChainVerification> {
  const head = await client.getBlockNumber();
  const empty = { checks: [], countsBefore: [], txs: {} };
  const configured = await readLogs(client, machine, EVENTS.configured, deploymentBlock, head);
  if (configured.length !== 1) return { ...empty, found: false, settled: false, ok: false, message: "No single Configured event found for this contract from its deployment block." };
  const cfg = configured[0].args;
  const counts = cfg.slots!.map((s) => Number(s.initialCount));

  const [requested, delivered, settledAll] = await Promise.all([
    readLogs(client, machine, EVENTS.requested, deploymentBlock, head, { drawId }),
    readLogs(client, machine, EVENTS.delivered, deploymentBlock, head, { drawId }),
    readLogs(client, machine, EVENTS.settled, deploymentBlock, head),
  ]);
  if (requested.length === 0) return { ...empty, found: false, settled: false, ok: false, message: `Draw ${drawId} was never requested on this contract.` };

  const ordered = settledAll.slice().sort((a, b) => Number(a.args.serial!) - Number(b.args.serial!));
  const target = ordered.find((l) => l.args.drawId === drawId);
  const txs = { request: requested[0].transactionHash, word: delivered[0]?.transactionHash, settle: target?.transactionHash };
  if (!target || delivered.length === 0) {
    return { ...empty, txs, found: true, settled: false, ok: false, provider: cfg.provider, message: delivered.length === 0 ? "The request exists but no random word has been delivered yet." : "A word was delivered but the draw is not finalized yet." };
  }

  // Rebuild the remaining counts just before the target draw.
  for (const l of ordered) {
    if (l.args.serial! >= target.args.serial!) break;
    counts[l.args.slot!] -= 1;
  }
  const before = counts.slice();
  const total = before.reduce((a, c) => a + c, 0);
  const word = delivered[0].args.word!;
  const index = Number(toIndex(word, BigInt(total)));
  const slot = selectSlot(before, index);
  const t = target.args;
  const checks: ChainCheck[] = [];
  const push = (label: string, expected: unknown, actual: unknown) => checks.push({ label, expected: String(expected), actual: String(actual), ok: String(expected).toLowerCase() === String(actual).toLowerCase() });
  push("Request id links request → word", requested[0].args.requestId, delivered[0].args.requestId);
  push("Exactly one word delivered", 1, delivered.length);
  push("Capsules remaining before draw", total, t.totalBefore);
  push("Inventory at request equals inventory at settlement", requested[0].args.totalRemaining, t.totalBefore);
  push("Index from word (unbiased range conversion)", index, t.index);
  push("Recomputed slot", slot, t.slot);
  push("Selected slot's count before draw", before[slot], t.slotCountBefore);
  push("Prize token is the slot's token", cfg.slots![slot].token, t.token);
  push("Prize amount is the slot's fixed amount", cfg.slots![slot].amountPerCapsule, t.amount);
  push("Winner is the requesting player", requested[0].args.player, t.player);
  return { found: true, settled: true, ok: checks.every((c) => c.ok), checks, countsBefore: before, txs, provider: cfg.provider, word, requestId: delivered[0].args.requestId };
}

/* ── InkSpinEntropy proof verification ─────────────────────────────────────────── */

export const ENTROPY_EVENTS = {
  committed: parseAbiItem("event Committed(bytes32 indexed head, uint64 length)"),
  requested: parseAbiItem("event Requested(uint256 indexed requestId, address indexed consumer, uint64 blockNumber)"),
  revealed: parseAbiItem("event Revealed(uint256 indexed requestId, bytes32 secret, bytes32 blockHash, uint256 word)"),
} as const;

const KIND_ABI = [{ type: "function", name: "PROVIDER_KIND", stateMutability: "pure", inputs: [], outputs: [{ type: "string" }] }] as const;

export async function providerKind(client: PublicClient, provider: Address): Promise<string | null> {
  try {
    return await client.readContract({ address: provider, abi: KIND_ABI, functionName: "PROVIDER_KIND" });
  } catch {
    return null;
  }
}

export interface ProofVerification {
  supported: boolean;
  ok: boolean;
  checks: ChainCheck[];
  message?: string;
}

async function entropyLogs<const E extends (typeof ENTROPY_EVENTS)[keyof typeof ENTROPY_EVENTS]>(client: PublicClient, address: Address, event: E, from: bigint, to: bigint, args?: Record<string, unknown>) {
  const out = [];
  for (let f = from; f <= to; f += CHUNK) {
    const t = f + CHUNK - 1n > to ? to : f + CHUNK - 1n;
    out.push(...(await client.getLogs({ address, event, fromBlock: f, toBlock: t, args: args as never })));
  }
  return out;
}

/**
 * Checks the commit-reveal proof for one request, from public data only:
 * the revealed value hashes to the previous commitment, the mixed-in block hash is the real
 * hash of the block after the request, and the word is exactly the documented function of them.
 */
export async function verifyEntropyProof(client: PublicClient, provider: Address, machine: Address, fromBlock: bigint, requestId: bigint, deliveredWord: bigint): Promise<ProofVerification> {
  if ((await providerKind(client, provider)) !== ENTROPY_KIND) return { supported: false, ok: false, checks: [], message: "This provider is not the InkSpin commit-reveal contract; its proof is not checked here." };
  const head = await client.getBlockNumber();
  const chainId = BigInt(await client.getChainId());
  const [committed, requested, revealed, previous] = await Promise.all([
    entropyLogs(client, provider, ENTROPY_EVENTS.committed, fromBlock > 20n ? fromBlock - 20n : 0n, head),
    entropyLogs(client, provider, ENTROPY_EVENTS.requested, fromBlock, head, { requestId }),
    entropyLogs(client, provider, ENTROPY_EVENTS.revealed, fromBlock, head, { requestId }),
    requestId > 1n ? entropyLogs(client, provider, ENTROPY_EVENTS.revealed, fromBlock, head, { requestId: requestId - 1n }) : Promise.resolve([]),
  ]);
  if (committed.length !== 1 || requested.length !== 1 || revealed.length !== 1 || (requestId > 1n && previous.length !== 1)) {
    return { supported: true, ok: false, checks: [], message: "The provider's commitment, request or reveal events could not be found exactly once." };
  }
  const rq = requested[0].args;
  const rv = revealed[0].args;
  const prevCommitment = requestId === 1n ? committed[0].args.head! : previous[0].args.secret!;
  const block = await client.getBlock({ blockNumber: BigInt(rq.blockNumber!) + 1n });
  const word = computeWord(rv.secret!, rv.blockHash!, requestId, machine, chainId, provider);
  const checks: ChainCheck[] = [];
  const push = (label: string, expected: unknown, actual: unknown) => checks.push({ label, expected: String(expected), actual: String(actual), ok: String(expected).toLowerCase() === String(actual).toLowerCase() });
  push("Hash-chain reveal matches the commitment", prevCommitment, H(rv.secret!));
  push("Request came from this machine", machine, rq.consumer);
  push("Mixed-in hash is the block after the request", block.hash, rv.blockHash);
  push("Word recomputed from reveal + block hash", word, rv.word);
  push("Word delivered to the machine", word, deliveredWord);
  return { supported: true, ok: checks.every((c) => c.ok), checks };
}
