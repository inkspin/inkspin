# Verifiable randomness on Ink — provider research

Checked on **2026-12-24** against each provider's own documentation, registries and the chains
themselves (read-only `eth_chainId`, `eth_getCode`, `eth_call`, `eth_getStorageAt`). A price feed, or
the same vendor's randomness product on another chain, was not counted as evidence.

## Conclusion

| Network | Verifiable provider today | Status |
| --- | --- | --- |
| **Ink mainnet (57073)** | **Pyth Entropy** — listed in Pyth's contract registry, contract has code on Ink, default provider matches the docs, the provider's API serves Ink. | Technically integrable. **Not yet sufficient to activate** (see "Still missing"). |
| **Ink Sepolia (763373)** | **None found.** Pyth has no Entropy deployment there; Gelato VRF, the only product Ink's docs name, appears to be discontinued. | No public-testnet path with a real provider. |

**Recommendation: mainnet activation stays blocked.** The mainnet build should keep refusing
activation with a specific diagnostic until every item under "Still missing" is closed and recorded.
Chainlink VRF, Supra dVRF, API3 QRNG, Randamu/dcipher and Witnet do not list Ink at all.

## Pyth Entropy

**Ink mainnet: listed and live.**

- Registry (primary source, fetched today):
  `https://raw.githubusercontent.com/pyth-network/pyth-crosschain/main/contract_manager/src/store/contracts/EvmEntropyContracts.json`
  contains an `EvmEntropyContract` entry for chain `kraken_ink_mainnet`, and
  `.../store/chains/EvmChains.json` maps `kraken_ink_mainnet` to network id 57073.
- Published Entropy address on Ink mainnet: `0xD458261E832415CFd3BAE5E416FdF3230ce6F134`.
- Confirmed on chain today via `https://rpc-gel.inkonchain.com` (chain id 57073, block ≈ 64,587,800):
  - code present (177 bytes — an ERC-1967 proxy);
  - implementation slot → `0x5f3c61944ceb01b3eaef861251fb1e0f14b848fb`;
  - `version()` → `"2.0.0"`;
  - `getDefaultProvider()` → `0x52DeaA1c84233F7bb8C8A45baeDE41091c616506`, the mainnet default
    provider named in Pyth's docs;
  - `getFeeV2()` → 20463785800000 wei (≈ 0.0000205 ETH) at that moment. An earlier call the same day
    returned 16353098200000 wei: **the fee moves; always read it on chain.**
- Provider liveness: `https://fortuna.dourolabs.app/v1/chains` lists `kraken-ink`. Its request log for
  Ink showed a request revealed about 3 blocks after it was made, shortly before the check.
- Docs pages `docs.pyth.network/entropy/contract-addresses` and `/entropy/chainlist` load, but their
  per-chain tables are rendered client-side and could not be read by fetch. **The rendered Ink row
  (reveal delay, default gas limit) was not seen**; values here come from the registry and the chain.

**Ink Sepolia: not available.** `kraken_ink_testnet` (763373) exists in `EvmChains.json` but has no
entry in `EvmEntropyContracts.json`; Fortuna's staging chain list has no Ink entry; `eth_getCode` at
the mainnet address on Ink Sepolia returns empty. No testnet address is published.

| Aspect | Finding |
| --- | --- |
| Fee model | Per request, paid in native ETH as `msg.value`. No subscription. Docs: use `getFeeV2()` on chain. Provider fee + Pyth protocol fee; a larger custom callback gas limit raises the fee. |
| Request | `IEntropyV2.requestV2{value: fee}()` (overloads accept a gas limit, provider and user randomness) returns a `uint64` sequence number. |
| Callback | Consumer extends `IEntropyConsumer` (`@pythnetwork/entropy-sdk-solidity`), implements `entropyCallback(uint64 sequenceNumber, address provider, bytes32 randomNumber)` and `getEntropy()`. The external `_entropyCallback` requires `msg.sender == entropy`: the caller is the Entropy contract, not a keeper. The callback lands on the requesting contract. Provider default gas limit read on Ink: 500,000. |
| Trust model | Commit–reveal between the user contribution and the provider's hash chain. Docs: providers are trusted to reveal regardless of outcome. A provider that also controls the requester's input, or selectively withholds, is the residual risk. |
| Liveness / recovery | `revealWithCallback(provider, sequenceNumber, userContribution, providerContribution)` is public: anyone holding the provider's revelation (served by Fortuna at `/v1/chains/kraken-ink/revelations/{sequence}`) can complete the same request. If the callback reverts under a gas limit the request is marked callback-failed and stays retryable. **If the provider never reveals there is no on-chain timeout, refund or fallback.** |
| Fit with InkSpin's rules | Compatible with "store the word in a minimal callback, finalize permissionlessly, never request a replacement word": recovery re-delivers the *same* sequence number. A withheld reveal must lead to "halt new draws and raise an incident", exactly as section 08 requires — not to a reroll. |

Risk noted during research: Pyth has been retiring Entropy on some chains in 2026 (forum notices named
several chains; Ink was not among them). The registry still lists retired chains, so **registry
presence alone does not prove liveness**; the Ink evidence above rests on the chain and Fortuna.

## Gelato VRF

- Ink's own docs (`https://docs.inkonchain.com/tools/vrf`) still describe Gelato VRF with "Ink Mainnet,
  Ink Sepolia" as supported networks. That page's "get started" link was removed in June 2026 and it
  points at a Gelato URL that now redirects to a homepage with no VRF product.
- `docs.gelato.cloud` did not serve documentation today (expired certificate / deployment not found).
  Archived copies show Ink (mainnet and testnet) on the VRF network list in January 2026 and no VRF
  section at all in the docs navigation by June–August 2026.
- No coordinator address was ever published: Gelato VRF used a per-consumer dedicated sender, drand
  randomness, a `GelatoVRFConsumerBase` callback and prepaid balance, with fulfilment by Gelato's own
  automation and no permissionless fulfilment.
- No official end-of-life statement was found. Discontinuation is an **inference**.
- That Gelato operates an Ink RPC endpoint (`rpc-gel`) says nothing about VRF.

**Not usable**: no current primary documentation, no published address, no verifiable liveness.

## Others

| Provider | Primary page checked | Ink 57073 | Ink Sepolia 763373 |
| --- | --- | --- | --- |
| Chainlink VRF v2.5 | `https://docs.chain.link/vrf/v2-5/supported-networks` | Not listed | Not listed |
| Supra dVRF | `https://docs.supra.com/dvrf/learn-supra-dvrf/networks` | Not listed | Not listed |
| API3 QRNG | Current docs have no QRNG section; legacy chain list (`old-docs.api3.org/qrng/reference/chains.html`) has no Ink row | Not listed (product appears retired) | Not listed |
| Randamu / dcipher | `https://docs.randa.mu/networks` | Not listed | Not listed |
| Witnet | Supported-chains and randomness address pages | Not listed | Not listed |
| Switchboard, Orakl, Band VRF, RedStone VRF, Proof of Play VRF, drand evmnet | Pages unreachable or no VRF page located | **Not verified** — no evidence of Ink support found | **Not verified** |

Chainlink, API3 and Pyth price feeds on Ink are irrelevant to this question.

## Still missing before mainnet activation

1. **The rendered Pyth docs row for Ink** (open `docs.pyth.network/entropy/chainlist` in a browser):
   record the listed address, reveal delay and default gas limit and confirm they match the registry
   and the chain values above.
2. **A statement of continued support** for Entropy on Ink from Pyth, given this year's chain retirements.
3. **A reproducible integration test** against the real contract: a mainnet-fork test (anvil fork of
   57073) that requests, fetches the revelation from Fortuna, calls `revealWithCallback`, and settles —
   plus the callback-failure and delayed-reveal paths. Nothing has been integrated or fork-tested yet.
4. **Interface confirmation at the deployed implementation**: pin the proxy and implementation code
   hashes in the deployment manifest and have preflight refuse a mismatch (the proxy is upgradeable by
   Pyth; an upgrade changes the trust assumptions).
5. **A fee and callback-gas budget**: `getFeeV2(gasLimit)` for the chosen callback gas, a funded fee
   reserve kept separate from reward balances, and behaviour when the fee rises between quote and request.
6. **A written, independently reviewed recovery policy** for a withheld reveal (halt, incident, no
   reroll), including who monitors Fortuna and how a stuck sequence number is surfaced.
7. **A public-testnet story.** With no provider on Ink Sepolia, the Sepolia build can only use the local
   asynchronous mock (clearly labelled, never exported to mainnet paths) or be tested on another
   testnet where Entropy exists. Either must be an explicit decision, not an accident.

Until then the adapter boundary, local provider, contract tests and UI can be completed, and the
mainnet build must refuse activation naming the unmet items.

## Evidence log

| What | How | Result (2026-12-24) |
| --- | --- | --- |
| Ink mainnet chain id | `eth_chainId` on `rpc-gel.inkonchain.com` | 57073 |
| Ink Sepolia chain id | `eth_chainId` on `rpc-gel-sepolia.inkonchain.com` | 763373 |
| Entropy code, mainnet | `eth_getCode 0xD458261E832415CFd3BAE5E416FdF3230ce6F134` | 177 bytes |
| Entropy code, Sepolia | same address | 0 bytes |
| Implementation | ERC-1967 slot | `0x5f3c61944ceb01b3eaef861251fb1e0f14b848fb` |
| Default provider | `getDefaultProvider()` | `0x52DeaA1c84233F7bb8C8A45baeDE41091c616506` |
| Fee | `getFeeV2()` | 20463785800000 wei (varies) |
| Version | `version()` | `2.0.0` |
| Registry | pyth-crosschain `EvmEntropyContracts.json` | `kraken_ink_mainnet` present; no `kraken_ink_testnet` |
| Provider API | `fortuna.dourolabs.app/v1/chains` | includes `kraken-ink` |

Addresses above are copied from the provider's registry and confirmed on chain; none were inferred.

---

## In-house randomness: InkSpinEntropy (added 2026-12-24 at the founder's instruction)

`contracts/src/InkSpinEntropy.sol` is InkSpin's own commit-reveal randomness contract. It
replaces the test mock in local mode and is the provider prepared for Ink. **It is a custom
design, written in one day, and has not been independently reviewed.**

### How it works
1. Before deployment the operator generates a secret and commits to a hash chain:
   `head = H^N(secret)`, `H(x) = keccak256(abi.encode(x))` (`npm run randomness:commit`).
   Only `head` and `N` go on chain.
2. The machine requests a word. The contract records the request's block number.
3. After the next block exists, anyone can `pin` its hash. The `blockhash` opcode reaches back
   256 blocks; past that, the contract reads the EIP-2935 history contract, which Ink runs and
   which serves 8191 blocks (about 2.3 hours on Ink). `pinWindow()` reports the window.
4. The revealer submits `x_k = H^(N-k)(secret)`. The contract checks `H(x_k)` equals the
   previous commitment, then delivers
   `word = keccak256(abi.encode(x_k, blockHash, requestId, machine, chainId, provider))`.
5. Anyone can re-check all of this from public data: /verify and `npm run verify:draw` do.

### What it guarantees, and what it does not
| Property | Holds? |
| --- | --- |
| Operator cannot choose or change an outcome after committing | Yes: fixed chain + a block hash unknown at request time |
| A player cannot predict or influence their outcome | Yes, unless they are the operator and also control block production |
| Anyone can verify a settled draw | Yes: hash-chain link, block hash and word are all public |
| Operator cannot refuse an outcome it dislikes | **No.** It can withhold the reveal. That stalls and halts its own machine, the player's fee stays escrowed, and `close()` is blocked — a strong deterrent, not a prevention |
| Safe if the operator colludes with Ink's block producer | **No** |
| Survives loss of the secret | **No.** A lost secret stalls the edition permanently |
| Survives a missed pin window (8191 blocks on Ink, 256 where EIP-2935 is absent) | **No.** There is deliberately no fallback without the block hash: one would let the operator wait out the window and know outcomes in advance. The site reveals within seconds, a scheduled job retries every few minutes, and anyone can pin |
| No player-supplied seed | The adapter interface takes no arguments. A player seed would remove the block-producer assumption for the player's benefit; adding it means changing the machine contract |

### Operating it
- `npm run randomness:commit -- --network ink --length 256` on the machine that will hold the
  secret. The secret is written to `.secrets/` (git-ignored, mode 600) and never printed.
- Put the printed `chainHead` and `chainLength` in the deploy config (`"provider": "entropy"`).
- After deploying, the admin calls `bindConsumer(machine)` once. Only that machine can request.
- Run exactly one revealer: `INKSPIN_NETWORK=ink INKSPIN_REVEALER_KEY=… npm run randomness:reveal`.
  The revealer key only pays gas. The service refuses to start if the secret does not match the
  on-chain commitment.
- Monitor: a pending draw older than ~30 s means the revealer is down. You have the pin window
  (`pinWindow()` blocks: about 2.3 hours on Ink) to pin, which anyone can do; after a pin the
  reveal has no deadline at the randomness contract.

### Incident, 2026-12-25 (edition 3)
Edition 3's randomness contract predates the EIP-2935 fallback (256-block window). The site read
logs in 5,000-block chunks, which Ink's RPC refuses (limit 1,000), so the page never saw the first
draw as pending and never asked the server to reveal. The window passed and draw 1 can never be
fulfilled: the machine cannot take spins, cannot close, and its prize inventory and the 5 USDC
entry stay locked. Fixed since: 1,000-block log chunks, log reads that cannot block the reveal, a
reveal request right after each spin, a scheduled reveal job, and the history fallback above for
new randomness contracts.

### Still required before real money
Independent review of this contract and the machine; a fork test on Ink mainnet state;
a decision on whether to add a player seed; a hardened home for the secret (HSM/KMS-wrapped,
with an offline backup); redundancy for the revealer that cannot double-reveal; and a published
compensation policy for stalled draws.
