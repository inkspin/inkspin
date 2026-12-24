# Token pipelines: `tokens:refresh` and `tokens:verify`

Two read-only commands and one pure gate. They produce evidence and proposals for a human operator.
They never rotate a slot, never approve a token, and never send a transaction to a public network.

> **These filters and checks do not establish safety.** A token that ranks well and passes every
> automated check can still be a bad reward. Approval is a separate human decision.

## Run

Node 22+ (Node 24 used here). No extra dependencies (`viem`, `zod`, `tsx`, `vitest` only).

```sh
# ranking + proposal (≈1.5–2 min online: the GeckoTerminal calls are deliberately slow)
npx tsx scripts/tokens/refresh.ts                 # -> reports/tokens-refresh-YYYY-MM-DD.{json,md}
npx tsx scripts/tokens/refresh.ts --offline       # -> reports/tokens-refresh-YYYY-MM-DD-offline.{json,md}

# evidence report for the 14 seed rows
npx tsx scripts/tokens/verify.ts --fork           # -> reports/tokens-verify-YYYY-MM-DD.{json,md}
npx tsx scripts/tokens/verify.ts --offline        # -> ...-offline.{json,md}, every row "unverified"

npx vitest run tests/tokens                       # 71 tests, no network
```

Suggested `package.json` scripts:

```json
"tokens:refresh": "tsx scripts/tokens/refresh.ts",
"tokens:refresh:offline": "tsx scripts/tokens/refresh.ts --offline",
"tokens:verify": "tsx scripts/tokens/verify.ts --fork",
"tokens:verify:offline": "tsx scripts/tokens/verify.ts --offline",
"test:tokens": "vitest run tests/tokens"
```

### `refresh` flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--offline` | off | Use only `fixtures/tokens/http/`. No network. |
| `--out DIR` | `reports/` | Output directory. |
| `--min-history-days N` | 7 | Oldest observed pool must be at least this old. |
| `--min-liquidity-usd N` | 10000 | Aggregate pool liquidity. |
| `--min-volume-usd N` | 5000 | Trailing-24h volume. |
| `--no-provenance` | off | Do not require provenance hints. |
| `--exclude-flagged` | off | Turn wash-trading / thin-liquidity / concentration flags into exclusions. |
| `--community-slots N` | 10 | Size of the community proposal. |
| `--config FILE` | – | JSON with any `ReviewFilters` field, including `excludeAddresses` and `provenance` maps (lowercase address → reason / URL). |
| `--gt-pages N` | 10 | GeckoTerminal pages to read (max 10 without a key). |
| `--enrich-top N` | 20 | Non-seed tokens that get a per-token DEX Screener lookup. |
| `--save-fixtures` | off | Save this run's responses (trimmed) as offline fixtures. |
| `--no-cache`, `--date` | – | Skip the disk cache; override the date in the file name. |

### `verify` flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--rpc URL` | `https://rpc-gel.inkonchain.com` | Primary RPC. Secondary defaults to `https://rpc-qnd.inkonchain.com` (`--rpc-secondary`). |
| `--fork` | off | Start a local `anvil --fork-url` at the pinned block and run transfer tests there. |
| `--offline` | off | Replay `fixtures/tokens/rpc` + `fixtures/tokens/http`. Every row is `unverified`. |
| `--references FILE` | – | JSON `{ "0xaddress": { "url": "https://…", "note": "…" } }`: issuer/project publications the operator personally compared. Recorded as an attestation. |
| `--holder SYMBOL=0x…` | – | A holder to impersonate **on the fork** if a balance cannot be set by storage. |
| `--upgrade-scan-chunks N` | 3 | 1000-block windows scanned for `Upgraded` events on proxies. |
| `--anvil PATH`, `--save-fixtures`, `--out`, `--date` | – | As named. |

## Data sources, as found on 2026-12-24

| Source | Endpoints used | Terms / limits observed | Notes |
| --- | --- | --- | --- |
| GeckoTerminal public API | `GET api.geckoterminal.com/api/v2/networks/ink/pools?page=N&sort=h24_volume_usd_desc&include=…`, `/networks/ink/pools/{id}`, `/networks/ink/tokens/multi/{addresses}` | Keyless. The old API guide (`apiguide.geckoterminal.com`) now redirects to `docs.coingecko.com`. `page=11` returns HTTP 401 "exceeds the allowed max number for page (10)". No current keyless rate limit could be read from the docs (JS-rendered); the marketing page mentions 10 calls/min for the free on-chain tier, and a burst produced HTTP 429 during development. | The script spaces calls 6.5 s apart (< 10/min), retries 429 with back-off, and stops paging on failure. At most 200 pools ⇒ **always a sampled universe**. |
| DEX Screener API | `GET api.dexscreener.com/token-pairs/v1/ink/{token}`, `/tokens/v1/ink/{addresses}` | Reference: `docs.dexscreener.com/api/reference`. The reference states 60 requests/min for profile-type endpoints and gives no number for these two. API Terms (last updated 2023-08-18): limited, revocable licence; no reselling; no building a product that competes with DEX Screener; commercial use permitted within the terms. | 1 request per 1.1 s. `/tokens/v1` returned only one pair per token in practice, so ranking uses `/token-pairs/v1` per token. |
| Ink RPC | `rpc-gel.inkonchain.com` (primary), `rpc-qnd.inkonchain.com` (secondary) | Public endpoints; `eth_getLogs` is limited to 1000 blocks per call. | ≤ 3 rows in parallel. State-changing methods are refused by the client. |
| Circle | `developers.circle.com/stablecoins/usdc-contract-addresses.md` | Public documentation page. | USDC must appear in the row labelled exactly `Ink`. |
| Ink docs | `docs.inkonchain.com/useful-information/ink-contracts` | Public documentation page. | Lists the USDT0 and WETH addresses. It does not list USDC or kBTC. |
| Ink explorer, Codex Scan | links only | `explorer.inkonchain.com/api/v2/*` answered with a Cloudflare browser challenge; it is **not** fetched or bypassed. No documented Codex API was used. | Links are generated for every row for manual comparison. |

All responses are treated as untrusted: parsed with zod, unknown keys dropped, malformed items skipped
and counted, labels stripped of control/bidi/markup characters, URLs reduced to an https host name,
bodies capped at 4 MB, 15 s timeout, no redirects followed.

Cache: `scripts/tokens/.cache/` (git-ignored), fresh for 15 minutes. If a provider fails and an older
copy exists it is used and the report is headed **STALE DATA**. Offline fixtures are real captured
responses trimmed to the fields the parsers read (`fixtures/tokens/http/index.json` records
`synthetic: false` and the capture time). Refresh them with `--save-fixtures` on both commands.

## How the ranking works

1. Read GeckoTerminal's Ink pools sorted by 24h volume (up to 10 pages × 20).
2. For the 14 seed tokens and the 20 highest-volume other tokens, read every pool from DEX Screener.
3. **One provider per pool id** (GeckoTerminal first, then DEX Screener); duplicates are listed in the
   JSON. Provider token-level totals are never added to pool sums.
4. A pool's 24h USD volume counts in full for **both** of its tokens, whether base or quote.
5. Rank ERC-20s by summed volume; tiebreak by summed pool liquidity; then by address.
6. The native-ETH placeholder (`0x000…0`) is not an ERC-20 and is listed under "Not ranked".
7. The four reserved majors (USDC, USDT0, WETH, kBTC — by address) are never community candidates.
8. The proposal is the ten highest-ranked eligible assets plus the four majors, with a diff table
   against the design seed (`KEEP` / `DROP` + reason / `ADD` / `RESERVED`).
9. Fewer than ten eligible ⇒ the report says **SHORTFALL** and proposes fewer. Thresholds are never lowered.

### What is heuristic

- **History** is the age of the oldest *observed* pool, not the contract's age.
- **Liquidity** is the provider's total USD value of each pool (both sides), summed.
- **Provenance** means "a listing carries a CoinGecko id or project website/socials, or the operator
  supplied a reference". It does not prove who controls the contract.
- **Flags** (turnover > 25× liquidity, > 30 trades per unique trader, ≥ 50% of volume from pools under
  $5k, one pool ≥ 90% of volume, single pool, volume mostly from young pools, ticker collisions,
  pegged/wrapped-looking symbols) are prompts for a human. By default they do not exclude.
- **Pegged / wrapped / tokenised-equity assets** (e.g. USDG, wSPYx, kHYPE in today's run) rank as
  "community" candidates because nothing mechanical separates them. Whether they belong in an edition
  is an operator decision; use `excludeAddresses` to remove them and rerun.
- The refresh report does **not** run transfer tests. Run `tokens:verify --fork` on any proposed address.

## What `tokens:verify` checks

Per row, at one pinned block (tip − 5):

- `eth_chainId == 57073` on both RPCs; non-empty code; code hash; both RPCs must return identical code.
- `name()`, `symbol()`, `decimals()`, `totalSupply()`. Strings may be ABI `string` or `bytes32`. The raw
  hex and a display-safe copy are stored under `onchain`; the UI label from the manifest is never
  replaced (`USDT0` stays `USDT0` while the chain says `USD₮0`, recorded as `unicode-variant`).
- Proxies: EIP-1967 implementation/admin/beacon slots, the legacy zOS slots used by Circle's
  FiatTokenProxy, and EIP-1167 minimal proxies; implementation code hash; `Upgraded` events in the last
  3000 blocks only (the full history must be read on the explorer).
- Privileged-power **hints**: `owner()`, `getOwner()`, `paused()`, `pauser()`, `blacklister()`,
  `masterMinter()` probes, and a scan of the (implementation) bytecode for `PUSH4` selectors of ~40
  mint / pause / blacklist / fee / cap / anti-bot / rebase / upgrade functions. A hit can be a
  coincidence and a power can hide under another name.
- Identity: GeckoTerminal token record and DEX Screener pair record (independent market sources) must
  agree with the onchain symbol and decimals. Canonical references: Circle's list (USDC), the Ink docs
  contract list (USDT0, WETH), the OP-Stack predeploy address (WETH), the base token of GeckoTerminal
  pool `0x677d…423b` (INKU). For kBTC and the other nine community rows no issuer/project publication
  is fetched: pass `--references` after comparing by hand.
- `--fork`: on a local anvil fork (node must identify as `anvil/…` on 127.0.0.1 before any write) a
  fake vault is funded by `anvil_setStorageAt` (several balance layouts are probed) or, failing that,
  by impersonating a pool that holds the token. Then vault → fresh account → onward account, each with
  exact sender/recipient deltas and unchanged `totalSupply`, then +24h with unchanged balances.
  Taxes, burns, reflections, rebasing, paused or blocked transfers fail the row.

### Status

| Status | Meaning |
| --- | --- |
| `verified` | Every check above completed and agreed, a canonical reference matched, and the fork transfer test passed. |
| `unverified` | Something could not be completed: offline run, source unavailable, no canonical reference, fork test not run or inconclusive. |
| `failed` | Contradicting evidence: wrong chain, no code, RPCs disagree, decimals or symbol mismatch, identity mismatch, `paused() == true`, or a failing transfer test. Exclude from any real reward configuration. |

`verified` does **not** mean safe, audited, endorsed, immutable or approved. It says nothing about:
caps above the test amounts (1000 units funded, 250 then 125 moved), per-address rules that do not
hit fresh accounts, contract-recipient restrictions (test accounts are EOAs), future admin actions,
upgrades after the checked block, issuer freezes, liquidity, or legal status. Residual risks are listed
per row for the approver.

Every row is written with `approval: "pending-operator-review"`. No flag changes that.

## Campaign gate

`scripts/tokens/lib/campaign-gate.ts` exports the pure functions
`assertCampaignManifest(input)` (throws `CampaignGateError` with `.diagnostics`) and
`checkCampaignManifest(input)` (returns the diagnostics), plus `campaignInputFromEvidence(report, approvals, now)`.

```ts
assertCampaignManifest({
  chainId: 57073,
  now: Date.now(),                 // required; the gate has no clock
  // expectedChainId: 57073, requiredDistinctEntries: 14, maxReviewAgeMs: 24h (defaults)
  entries: [{ slug, symbol, address, chainId, decimals,
    review:   { status, address, chainId, checkedAt, onchainDecimals, onchainSymbol, codeHash },
    approval: { status: "approved", approvedBy, approvedAt, decimals, codeHash } }],
});
```

It refuses, listing every problem at once:

| Code | Refusal |
| --- | --- |
| `TOO_FEW_ENTRIES` | Fewer than 14 distinct valid addresses. |
| `DUPLICATE_ADDRESS`, `DUPLICATE_SLUG` | Same address (any case) or slug twice. |
| `CONFLICTING_IDENTITY` | Two contracts sharing a ticker (UI label or raw onchain symbol, Unicode-folded — e.g. the two INKU assets), or a review performed on another address. |
| `INVALID_ADDRESS` | Not a 20-byte address, zero address, or a 32-byte pool id. |
| `UNCERTAIN_ROUTING` | Manifest, entry or review not on the expected chain; no code hash. |
| `MISSING_REVIEW`, `NOT_VERIFIED` | No review, or status other than `verified`. |
| `NOT_APPROVED` | Approval missing, pending, rejected, unnamed, undated or older than the review. |
| `DECIMALS_UNAPPROVED`, `DECIMALS_MISMATCH` | Decimals not read, not stated in the approval, or different from the chain. |
| `STALE_REVIEW` | Review older than 24h (configurable), future-dated or undated. |
| `CODE_CHANGED` | Approved code hash differs from the reviewed one. |

Approvals come only from a separate operator-authored map; a verify report can never satisfy the gate
by itself. Run the gate again immediately before funding, with a fresh `tokens:verify --fork` report.

## Layout

```
scripts/tokens/refresh.ts, verify.ts     CLIs
scripts/tokens/lib/                      http (timeouts, cache, fixtures), providers (zod), ranking (pure),
                                         refresh-run, rpc, onchain, fork, verify-run, campaign-gate, symbols, seed
fixtures/tokens/http, fixtures/tokens/rpc   captured responses for --offline and tests
tests/tokens/*.test.ts                   ranking, providers, onchain, offline end-to-end, campaign gate
reports/                                 dated operator reports
```
