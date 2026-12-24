# InkSpin contracts

One non-upgradeable `InkSpinMachine` per edition: a prefunded capsule machine that draws a finite
bag of ERC-20 prizes **without replacement**. An edition is either **paid** (every spin pulls a fixed
`entryPrice` of `entryToken` from the player, e.g. 5 USDC = `5000000`) or **free** (`entryPrice == 0`). Machine and reward-vault accounting live in the same
contract. No proxy, no factory, no owner bypass.

> Status: locally tested only. **Not audited. Not deployed anywhere.** No third-party randomness
> provider has been verified for Ink or Ink Sepolia in this repository. Two providers exist: a local
> test mock, and `InkSpinEntropy`, an in-house operator-run commit-reveal provider (read its trust
> model below before using it with real value). The deploy script refuses Ink mainnet until an
> operator explicitly attests a reviewed provider.

## Pinned toolchain

| Tool | Version |
| --- | --- |
| Foundry (forge) | 1.8.3 |
| solc | 0.8.39 (exact, `foundry.toml`) |
| EVM target | cancun |
| OpenZeppelin Contracts | v5.7.0 (`lib/openzeppelin-contracts`) |
| forge-std | v1.18.0 (`lib/forge-std`) |

## Commands (run inside `contracts/`)

```sh
export PATH="$HOME/.foundry/bin:$PATH"

# 1. install dependencies (only needed if lib/ is missing; no git submodules are used)
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.7.0 foundry-rs/forge-std@v1.18.0

# 2. build
forge build

# 3. test (unit + fuzz + stateful invariants + 200-capsule run + shared vectors + deploy preflight)
forge test

# 4. regenerate the shared Solidity/TypeScript selection vectors (no transactions)
forge script script/GenerateVectors.s.sol        # writes test/vectors/selection.json

# 5. regenerate the TypeScript bindings used by the web app
node script/export-abi.mjs                       # writes ../src/lib/chain/generated.ts
```

`forge install` must be run from `contracts/` **after** `foundry.toml` exists, otherwise forge installs
into the parent git repository's `lib/`.

### Deploying (local Anvil or Ink Sepolia only, by an operator)

```sh
INKSPIN_CONFIG=config/<your-file>.json \
  forge script script/Deploy.s.sol --rpc-url <rpc> --account <keystore-name> --broadcast
```

* The config must live under `contracts/config/` (the only directory the script may read). See
  `config/example.json`. Amounts are decimal strings in token base units.
* `entryToken` and `entryPrice` are required keys. Paid: a token contract and a positive price in that
  token's base units. Free: the zero address and `"0"`. Any other combination is rejected on-chain.
* No key is embedded or read from the config; the signer comes from the forge CLI.
* `"provider"` is either the address of a deployed adapter or the string `"entropy"`. With `"entropy"`
  the script deploys `InkSpinEntropy` from the `entropy` block (`chainHead`, `chainLength`, `fee`,
  `admin`; see `config/example.entropy.json`), then the machine. The entropy admin must then call
  `bindConsumer(machine)`; the script does it only if the broadcaster is that admin, otherwise it
  prints the call. **The chain seed must never be put in a config file**, only its head.
* Refused before any transaction: chain ids other than 31337 / 763373 / 57073, a provider without code,
  a provider reporting `IS_MOCK()` on 57073, and 57073 without `INKSPIN_MAINNET_PROVIDER_REVIEWED=true`
  (this attestation is required for the entropy provider too).
* The script only deploys (state `Draft`). Funding (`fund`, `fundFees`) and `open()` are separate steps.

## Layout

```
src/InkSpinMachine.sol                 machine + vault accounting
src/SelectionLib.sol                   canonical word -> index -> slot mapping
src/interfaces/IRandomnessAdapter.sol  provider boundary + callback interface
src/InkSpinEntropy.sol                 in-house commit-reveal provider (hash chain + next block hash)
src/mocks/MockRandomnessProvider.sol   TEST-ONLY asynchronous provider (IS_MOCK)
src/mocks/MockERC20.sol                TEST-ONLY token, configurable decimals, open mint
script/Deploy.s.sol                    generic deploy with chain / mock refusals
script/GenerateVectors.s.sol           writes test/vectors/selection.json
script/export-abi.mjs                  writes ../src/lib/chain/generated.ts
test/                                  unit, fuzz, invariant, full-run, vector and deploy tests
test/vectors/selection.json            shared vectors (committed)
```

## Lifecycle

```
Draft --fund(token, amount) x N, fundFees()--> open() [configurator; every slot fully prefunded]
Open  --requestDraw [pulls entryPrice into escrow] -> fulfillRandomness (provider)
        -> finalize (anyone) [escrow -> revenue] -> claim (anyone, pays player)
any   --withdrawRevenue(to, amount) [treasurer; recognised revenue only]
Open  --close() [anyone; after closesAt or when the bag is empty; never with an unresolved request]
Closed--releaseInventory(token, to) [treasurer]; claims stay payable forever
```

* **Configuration is the constructor.** Slots, provider, eligibility signer, per-wallet limit,
  `closesAt`, `requestTimeout`, `entryToken` and `entryPrice` are final at deployment and committed in
  `configHash` (`keccak256(abi.encode(chainId, machine, editionId, provider, eligibilitySigner,
  perWalletLimit, closesAt, requestTimeout, slots, entryToken, entryPrice))`, a flat eleven-value
  encoding with `slots` in the ninth position; `computeConfigHash` recomputes it).
* **Roles** (each with two-step `transferRole` / `acceptRole`): `configurator` can only `open()`;
  `pauser` can only pause/unpause **new** draws; `treasurer` can withdraw recognised entry revenue,
  surplus above the protected amount, unused provider-fee ETH, and undistributed inventory after close.
* **Eligibility**: EIP-712 `DrawAuthorization(address player,bytes32 editionId,uint256 nonce,uint64 expiry)`
  under domain `("InkSpinMachine","1",chainId,machine)`, signed by the immutable `eligibilitySigner`.
  One use, bound to `msg.sender`; contains no prize input. The per-wallet limit is enforced on-chain.
* **Paid entries**: `requestDraw` runs every eligibility / state / solvency / fee-budget check first,
  then pulls exactly `entryPrice` with `safeTransferFrom` and an exact balance-delta check
  (fee-on-transfer tokens revert with `EntryDeltaMismatch`). The player approves exactly one price;
  no infinite approval is needed. If the pull fails the whole request reverts and the authorization
  nonce is not consumed. The fee sits in `escrowedEntries` until that draw is finalized, then moves to
  `revenueAvailable`, which only the treasurer can withdraw (`withdrawRevenue`).
  **There is no refund or cancel function**: aborting an accepted draw would be a selective-abort /
  reroll path. A request that is never fulfilled keeps its fee escrowed forever (no role can take it);
  compensating that player is an off-chain incident-policy decision.
* **One in-flight request per machine.** `requestDraw(expectedRevision, …)` reverts if the inventory
  revision changed, so a player always gets the odds they accepted.
* **Randomness**: only the immutable provider, only the exact pending request id, only once. The word
  (zero included) is stored; no token moves in the callback; it works while paused or halted.
* **Selection** (`SelectionLib`): `index = toIndex(word, totalRemaining)` using rejection sampling with
  `threshold = 2^256 mod n` and deterministic rehash `word = keccak256(abi.encode(word))` while
  `word < threshold`; then the first slot whose cumulative remaining count is strictly greater than
  the index.
* **No reroll.** After `deadline`, anyone may `flagStalled(drawId)`: new draws halt and `Stalled` /
  `Halted` are emitted. The same request may still be fulfilled later; `finalize` then clears the halt.
* **Accounting**: `protected(token) = remaining × amountPerCapsule + unclaimed` while Draft/Open and
  `unclaimed` after close; for `entryToken`, in every state, plus `escrowedEntries + revenueAvailable`
  (the entry token may also be a prize token; prize inventory, unclaimed prizes, escrow and revenue
  are then tracked separately on one balance). `withdrawSurplus` never goes below it. Provider fees are a separate ETH
  balance (`fundFees`, `feeBalance`). If any slot token's balance is below its protected amount,
  `requestDraw` reverts with `TokenDeficient` while existing claims stay payable.

## InkSpinEntropy (in-house commit-reveal randomness)

`constructor(bytes32 chainHead, uint64 chainLength, uint256 fee, address admin)`

1. Off-chain, the operator picks a secret `seed` and computes `link[i] = H^i(seed)` with
   `H(x) = keccak256(abi.encode(x))`. `chainHead = link[N]` is published; request `k` (1-based) is
   answered with `link[N - k]`. `N` must be at least the number of capsules.
2. `requestRandomness()` (bound machine only, exact fee) records the request block `B`.
3. `pin(requestId)` (anyone) stores `blockhash(B + 1)` once that block exists.
4. `reveal(requestId, secret)` (anyone who knows the secret; strictly in order) checks
   `H(secret) == commitment`, pins if needed, computes
   `word = keccak256(abi.encode(secret, blockhash(B+1), requestId, consumer, chainId, provider))`
   and calls `machine.fulfillRandomness`. `computeWord` and the `Revealed` event let anyone recompute it.

Trust model, stated plainly:

* The operator cannot pick or change an outcome alone: its secret was committed before the request
  and the block hash did not exist yet.
* The operator **can withhold** a reveal after seeing what the outcome would be. That stalls and halts
  its own machine for good (reveals are ordered), keeps a paid entry escrowed and blocks closing; it
  never yields a different outcome.
* Whoever builds block `B + 1` influences the hash. Ink has a single sequencer; a sequencer colluding
  with the seed holder could bias results. Players add no entropy (the adapter interface has no seed
  argument).
* A leaked seed makes every future word predictable as soon as its block hash exists.
* **Liveness window:** `blockhash` reaches back 256 blocks only. Each request must be pinned (or
  revealed) within 256 blocks of `B + 1`, which is only a few minutes at L2 block times. If nobody does,
  that request can never be fulfilled and the provider and its machine are stuck permanently. There is
  deliberately no fallback without the block hash. Run a revealer/pinner that reacts within seconds,
  and remember `pin` is permissionless so the web client can also do it.
* This is not a VRF and not an independent oracle, and it is unaudited.

## Shared vectors (`test/vectors/selection.json`)

Flat keys: `seed`, `initialCounts`, `runWords`, `runIndexes`, `runSlots`, `rangeWords`, `rangeNs`,
`rangeIndexes`.

* `runWords[0] = keccak256(abi.encode(seed))`, `runWords[i] = keccak256(abi.encode(runWords[i-1]))`,
  with `seed = keccak256(utf8("inkspin-first-press"))`.
* `runIndexes[i] = toIndex(runWords[i], 200 - i)`; `runSlots[i] = selectSlot(remainingBeforeDraw_i, runIndexes[i])`.
* `rangeNs` and `rangeIndexes` are **decimal strings** (some exceed 2^53; parse with `BigInt`).
  `initialCounts`, `runIndexes`, `runSlots` are JSON numbers; words are 32-byte hex strings.

`test/Vectors.t.sol` re-reads the file, recomputes every value and also asserts that the file equals
what the generator produces now. `test/FullRun.t.sol` drives the real contract with `runWords` and
checks that the on-chain slots equal `runSlots`.

## Known limitations and risks (read before any real use)

* **The contract does not make an edition profitable.** It guarantees that every fee is collected
  exactly and that prizes are fully prefunded; whether 200 × price exceeds the cost of the prizes plus
  provider fees and gas is a pricing decision made off-chain. Prizes are fixed token amounts, so their
  market value can move after funding. Unsold capsules mean prefunded prizes come back but revenue is
  lower than planned.
* Charging a price for a chance-based prize can be regulated as gambling or a lottery in many
  jurisdictions. Nothing here addresses that; it needs legal review before any public paid edition.
* A stalled paid draw leaves the player's fee escrowed with no on-chain refund (see above).

* Unaudited. Needs independent review before holding real value.
* The mock provider lets its fulfiller choose every outcome. It exists only for local tests.
* A real provider integration (fees, callback gas, liveness, recovery) is not implemented or verified.
* If a request is never fulfilled, the machine stays halted, cannot close, and the undistributed
  inventory stays locked. This is the deliberate "no discretionary reroll / no owner bypass" trade-off
  and needs a reviewed provider-specific recovery policy before activation.
* The eligibility signer decides who may draw. Compromise of that key lets an attacker mint
  authorizations for any wallets (bounded by inventory and the per-wallet limit per wallet).
* Token freezes or blacklists cannot be detected on-chain; a frozen claim simply reverts and remains
  claimable. Balance deficiencies are detected and stop new requests. Rebasing or fee-on-transfer
  tokens are unsupported (fee-on-transfer is rejected by `fund`).
* The pauser can stop new draws until `closesAt`, after which the treasurer can recover undistributed
  inventory. Settled rewards can never be redirected.
