# InkSpin token evidence report — 2026-12-24

> Evidence for operator review. **Nothing here is an approval.** Every row is `pending-operator-review`. "Verified" does not mean safe.

- Generated: 2026-12-24T04:59:30.780Z
- Chain: Ink (57073) · block 64589954 · seed edition `first-press-001`
- RPC: https://rpc-gel.inkonchain.com (primary), https://rpc-qnd.inkonchain.com (secondary)
- Fork transfer test: ran — local anvil fork of Ink at block 64589954; no public network received a transaction
- Result: 0 verified · 3 unverified · 2 failed

| # | UI label | Address | Code | Onchain symbol | Onchain name | Dec (chain/manifest) | Proxy | Transfer test | Status | Approval |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | yes (3615 B) | HKT | HOOKIT | 18/18 | none | passed | **unverified** | pending-operator-review |
| 2 | SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | yes (8995 B) | SENTRY | Sentry | 18/18 | none | passed | **unverified** | pending-operator-review |
| 3 | BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | yes (45 B) | BEAST | Kraken Mascot | 18/18 | eip1167-minimal | passed | **unverified** | pending-operator-review |
| 4 | WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | yes (793 B) | WIRED | WIRED | 18/18 | eip1967 | failed | **failed** | pending-operator-review |
| 5 | QUOTRON | `0xfe858a0dd13db45cc11e89902b44e139865e2012` | yes (14520 B) | QUOTRON | QUOTRONS | 18/18 | none | failed | **failed** | pending-operator-review |

## What the statuses mean

- "verified" means only: both RPCs report chain 57073; code exists and both RPCs agree on it; name/symbol/decimals were read and decimals equal the manifest; the proxy implementation (if any) was resolved and hashed; at least one independent market source lists the same identity and no source contradicts it; a canonical reference matched (fetched for USDC/USDT0/WETH/INKU, otherwise an operator-attested --references entry); and exact-delta transfers vault -> fresh -> onward passed on a local fork at this block.
- "verified" does NOT mean safe, endorsed, audited, immutable or approved. Privileged-power hints are heuristics. Upgradeable and issuer-controlled tokens can change after this block.
- "unverified" means a check could not be completed (offline, source unavailable, fork test not run). "failed" means a check produced contradicting evidence; exclude the token from any real reward configuration.
- Every row stays "pending-operator-review". This script never approves. Approval is a separate, human, dated decision and expires (default 24h) in the campaign gate.

## 1. HKT — unverified

- Address: `0xcf010ba185fd6ee6027b141e2c32614d673f8258` · [explorer](https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258) · [codex](https://scan.codex.io/ink/address/0xcf010ba185fd6ee6027b141e2c32614d673f8258)
- Checked: 2026-12-24T04:59:30.780Z at block 64589954 · chain id primary 57073 / secondary 57073
- Code hash: `0xa0a9fb1ffea0a229a23fd531b381a948c4f4095975d8450dc4ab6bc47a3633df` (secondary: agrees)
- Onchain: symbol "HKT" (string, vs UI label: exact) · name "HOOKIT" · decimals 18 · totalSupply 912457253788683459634191428
- Privileged-power hints (heuristic): probes none answered; selector categories burn-from
- Transfer test: **passed** · funded via anvil_setStorageAt (solidity mapping at slot 3) · amounts 250000000000000000000 then 125000000000000000000 (base units) — exact-delta transfers vault -> fresh -> onward succeeded on the fork at the test amounts. Caps above the test amount, per-address rules and future admin actions are not covered.
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "HKT", name "HOOKIT", decimals 18, coingecko id hookit — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28…
  - [match] DEX Screener pair record (market) — listed as symbol "HKT", name "HOOKIT" — https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b68…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xcf010ba185fd6ee6027b141e2c32614d673f8258
- Why unverified:
  - no issuer or canonical project reference was matched (automatic references exist only for USDC, USDT0, WETH and INKU; supply --references for the rest)
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): burn-from. Names matched: burnFrom(address,uint256).
- Approval: `pending-operator-review`

## 2. SENTRY — unverified

- Address: `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` · [explorer](https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8) · [codex](https://scan.codex.io/ink/address/0x33fff28d963ecd1af7bfcffd271b688a137d46b8)
- Checked: 2026-12-24T04:59:30.780Z at block 64589954 · chain id primary 57073 / secondary 57073
- Code hash: `0x0d13b87809c98ee8dc8adf98661aeb730ad736f47924b8e72b621cfa5f81d803` (secondary: agrees)
- Onchain: symbol "SENTRY" (string, vs UI label: exact) · name "Sentry" · decimals 18 · totalSupply 1000000000000000000000000000
- Privileged-power hints (heuristic): probes owner()=0xffc93474d99f07e8d0f1c7c8c5b93baa2feddd07; selector categories ownership
- Transfer test: **passed** · funded via anvil_setStorageAt (solidity mapping at slot 0) · amounts 250000000000000000000 then 125000000000000000000 (base units) — exact-delta transfers vault -> fresh -> onward succeeded on the fork at the test amounts. Caps above the test amount, per-address rules and future admin actions are not covered.
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "SENTRY", name "Sentry", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28…
  - [match] DEX Screener pair record (market) — listed as symbol "SENTRY", name "Sentry" — https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b68…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
- Why unverified:
  - no issuer or canonical project reference was matched (automatic references exist only for USDC, USDT0, WETH and INKU; supply --references for the rest)
- Residual risks for the approver:
  - owner() is 0xffc93474d99f07e8d0f1c7c8c5b93baa2feddd07: an owner account exists; its powers depend on the contract (see selector hints).
- Approval: `pending-operator-review`

## 3. BEAST — unverified

- Address: `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` · [explorer](https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a) · [codex](https://scan.codex.io/ink/address/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a)
- Checked: 2026-12-24T04:59:30.780Z at block 64589954 · chain id primary 57073 / secondary 57073
- Code hash: `0x7561262782c2e736a5432c4685310c240c73dc8c549b7ba7381ceb012c88bed6` (secondary: agrees)
- Onchain: symbol "BEAST" (string, vs UI label: exact) · name "Kraken Mascot" · decimals 18 · totalSupply 999759116032042997229362316
- Proxy: eip1167-minimal · implementation `0xa085e80814d3a208d96e495889be7b7688629c69` · impl code hash `0x8c2abc453a1c251acffa28a3d4e583e5f815e6ccce2c90098779b0045b0e8868` · admin `n/a`
- Privileged-power hints (heuristic): probes owner()=0x0000000000000000000000000000000000000000; selector categories mint, ownership, trading-switch
- Transfer test: **passed** · funded via anvil_setStorageAt (OpenZeppelin v5 namespaced ERC20 storage) · amounts 250000000000000000000 then 125000000000000000000 (base units) — exact-delta transfers vault -> fresh -> onward succeeded on the fork at the test amounts. Caps above the test amount, per-address rules and future admin actions are not covered.
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "BEAST", name "Kraken Mascot", decimals 18, coingecko id beast — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28…
  - [match] DEX Screener pair record (market) — listed as symbol "BEAST", name "Kraken Mascot" — https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b68…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
- Findings:
  - INFO `owner-zero`: owner() is the zero address (ownership appears renounced)
  - WARN `hint-trading-switch`: bytecode contains selector(s) suggesting "trading-switch" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - no issuer or canonical project reference was matched (automatic references exist only for USDC, USDT0, WETH and INKU; supply --references for the rest)
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): mint, trading-switch. Names matched: mint(address,uint256), enableTrading().
- Approval: `pending-operator-review`

## 4. WIRED — failed

- Address: `0xc7d264d906b488ef6660005af5450c979f58006c` · [explorer](https://explorer.inkonchain.com/token/0xc7d264d906b488ef6660005af5450c979f58006c) · [codex](https://scan.codex.io/ink/address/0xc7d264d906b488ef6660005af5450c979f58006c)
- Checked: 2026-12-24T04:59:30.780Z at block 64589954 · chain id primary 57073 / secondary 57073
- Code hash: `0x7fea59257e28bfe4f2949fa6e0caa12cb4542a70b024eecd844d15b26213423f` (secondary: agrees)
- Onchain: symbol "WIRED" (string, vs UI label: exact) · name "WIRED" · decimals 18 · totalSupply 196000000000000000000
- Proxy: eip1967 · implementation `0xe2f8d7be0f19a6f00bf4dd8ada9422ef617d8806` · impl code hash `0x8ccce897804fc056f618641cae9f54d480e53cbee13a691a3e63b23d117a36ea` · admin `0xe9f791b498a07374fc4d8ad87dc181fa9a534863`
  - Upgrade scan: 0 event(s) in blocks 64586955–64589954. Only the last 3000 blocks were scanned (public RPC limits log ranges to 1000 blocks). Full upgrade history must be read on the explorer.
- Privileged-power hints (heuristic): probes none answered; selector categories none
- Transfer test: **failed** · funded via anvil_setStorageAt (OpenZeppelin v5 namespaced ERC20 storage) · amounts 250000000000000000000 then 125000000000000000000 (base units) — non-standard or failing transfer behaviour on the fork — exclude from any real reward configuration
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "WIRED", name "WIRED", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28…
  - [match] DEX Screener pair record (market) — listed as symbol "WIRED", name "WIRED" — https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b68…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xc7d264d906b488ef6660005af5450c979f58006c
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xc7d264d906b488ef6660005af5450c979f58006c
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xc7d264d906b488ef6660005af5450c979f58006c
- Findings:
  - FAIL `transfer-reverted`: vault -> fresh transfer failed (transaction reverted) — paused, blacklisted, anti-bot or trading-disabled behaviour
- Why failed:
  - vault -> fresh transfer failed (transaction reverted) — paused, blacklisted, anti-bot or trading-disabled behaviour
- Residual risks for the approver:
  - Upgradeable proxy (eip1967): whoever controls 0xe9f791b498a07374fc4d8ad87dc181fa9a534863 can replace the token logic after this review.
- Approval: `pending-operator-review`

## 5. QUOTRON — failed

- Address: `0xfe858a0dd13db45cc11e89902b44e139865e2012` · [explorer](https://explorer.inkonchain.com/token/0xfe858a0dd13db45cc11e89902b44e139865e2012) · [codex](https://scan.codex.io/ink/address/0xfe858a0dd13db45cc11e89902b44e139865e2012)
- Checked: 2026-12-24T04:59:30.780Z at block 64589954 · chain id primary 57073 / secondary 57073
- Code hash: `0xefe0c247483a2d0f88ec86b430821ef0624b3ec6d6e4f4665f71e80eda7d3559` (secondary: agrees)
- Onchain: symbol "QUOTRON" (string, vs UI label: exact) · name "QUOTRONS" · decimals 18 · totalSupply 916000000000000000000
- Privileged-power hints (heuristic): probes owner()=0x7171e64e979265aed6588577d1c6b60a701d7866, paused()=false; selector categories ownership, pause
- Transfer test: **failed** · funded via anvil_setStorageAt (solidity mapping at slot 1) · amounts 250000000000000000000 then 125000000000000000000 (base units) — non-standard or failing transfer behaviour on the fork — exclude from any real reward configuration
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "QUOTRON", name "QUOTRONS", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28…
  - [match] DEX Screener pair record (market) — listed as symbol "QUOTRON", name "QUOTRONS" — https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b68…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xfe858a0dd13db45cc11e89902b44e139865e2012
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xfe858a0dd13db45cc11e89902b44e139865e2012
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xfe858a0dd13db45cc11e89902b44e139865e2012
- Findings:
  - FAIL `transfer-reverted`: vault -> fresh transfer failed (transaction reverted) — paused, blacklisted, anti-bot or trading-disabled behaviour
- Why failed:
  - vault -> fresh transfer failed (transaction reverted) — paused, blacklisted, anti-bot or trading-disabled behaviour
- Residual risks for the approver:
  - owner() is 0x7171e64e979265aed6588577d1c6b60a701d7866: an owner account exists; its powers depend on the contract (see selector hints).
  - Bytecode selector hints (heuristic): pause. Names matched: paused().
- Approval: `pending-operator-review`

## Reference sources read

- ok (network, 2026-12-24T04:59:32.750Z) https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xcf010ba185fd6ee6027b141e2c32614d673f8258%2C0x33fff28d963ecd1af7bfcffd271…
- ok (network, 2026-12-24T04:59:33.646Z) https://api.dexscreener.com/tokens/v1/ink/0xcf010ba185fd6ee6027b141e2c32614d673f8258,0x33fff28d963ecd1af7bfcffd271b688a137d46b8,0xd95b9a5…
- ok (network, 2026-12-24T04:59:39.059Z) https://api.geckoterminal.com/api/v2/networks/ink/pools/0x677d2a3036c46a2693ac0c564b2d4777d70aec8b42a2543590c38b5c1a5a423b?include=base_t…
- ok (network, 2026-12-24T04:59:39.203Z) https://developers.circle.com/stablecoins/usdc-contract-addresses.md
- ok (network, 2026-12-24T04:59:39.470Z) https://docs.inkonchain.com/useful-information/ink-contracts

---

## Addendum: real-holder re-test (2026-12-24, fork of Ink at block 64,589,743)

The automated transfer test above funds a fake vault by writing a 250-unit balance into
storage. That exceeds WIRED's total supply (196) and is over a quarter of QUOTRON's (916), so
its "failed" result for those two rows is an artefact of the test, not of the tokens.
Re-tested with `npm run tokens:retest` (`scripts/tokens/retest-holder.ts`), which impersonates
a real holder on a local fork and moves a realistic amount holder → contract vault → fresh
wallet → onward, checking exact balance changes at each hop and again after 24 hours. No public
transaction was sent.

| Token | Holder used (EOA) | Amount | Result |
| --- | --- | ---: | --- |
| WIRED | `0x65BcB6AF736a33CE1C588dC9055801eF29cc17Eb` | 0.1 | passed, exact at every hop |
| QUOTRON | `0x426035cB5cf51221D137c026E0eEd5C6bb2484e0` | 1 | passed, exact at every hop |

Ordinary transfers work today at these sizes. Issuer risk remains: QUOTRON has an owner and a
pause function, and WIRED is an upgradeable proxy. All rows remain `pending-operator-review`,
and none has an issuer reference yet.
