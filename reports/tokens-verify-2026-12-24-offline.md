# InkSpin token evidence report — 2026-12-24

> Evidence for operator review. **Nothing here is an approval.** Every row is `pending-operator-review`. "Verified" does not mean safe.

> **OFFLINE RUN** replayed from saved fixtures (captured 2026-12-24T04:19:40.118Z). Every row is therefore **unverified**.

- Generated: 2026-12-24T04:19:47.408Z
- Chain: Ink (57073) · block 64587457 · seed edition `first-press-001`
- RPC: fixture of https://rpc-gel.inkonchain.com (primary), fixture of https://rpc-qnd.inkonchain.com (secondary)
- Fork transfer test: did not run — skipped: a fork needs the network and this run is offline
- Result: 0 verified · 14 unverified · 0 failed

| # | UI label | Address | Code | Onchain symbol | Onchain name | Dec (chain/manifest) | Proxy | Transfer test | Status | Approval |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | PURPLE | `0xd642b49d10cc6e1bc1c6945725667c35e0875f22` | yes (45 B) | PURPLE | Purple | 18/18 | eip1167-minimal | not-run | **unverified** | pending-operator-review |
| 2 | ANITA | `0x0606fc632ee812ba970af72f8489baaa443c4b98` | yes (45 B) | ANITA | ANITA INK | 18/18 | eip1167-minimal | not-run | **unverified** | pending-operator-review |
| 3 | BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | yes (45 B) | BEAST | Kraken Mascot | 18/18 | eip1167-minimal | not-run | **unverified** | pending-operator-review |
| 4 | BERT | `0x62c99fac20b33b5423fdf9226179e973a8353e36` | yes (45 B) | BERT | BERT | 18/18 | eip1167-minimal | not-run | **unverified** | pending-operator-review |
| 5 | LEWT | `0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38` | yes (3615 B) | LEWT | Lewt | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 6 | KRAKT | `0xebadb0ec09651afc67db9038393fc7d3fcba9668` | yes (429 B) | KRAKT | Krakt | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 7 | INKAT | `0x2478725cd920133ab3d52c81c3143a4353877c68` | yes (3470 B) | INKAT | inkat | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 8 | INKU | `0x48041f42f403dbb5def3da39f03f444fdf89c3b2` | yes (6435 B) | INKU | Inku the Cat | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 9 | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | yes (3615 B) | HKT | HOOKIT | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 10 | SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | yes (8995 B) | SENTRY | Sentry | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 11 | USDC | `0x2d270e6886d130d724215a266106e6832161eaed` | yes (1798 B) | USDC | USDC | 6/6 | zos-legacy | not-run | **unverified** | pending-operator-review |
| 12 | USDT0 | `0x0200c29006150606b650577bbe7b6248f58470c1` | yes (2227 B) | USD₮0 | USD₮0 | 6/6 | eip1967 | not-run | **unverified** | pending-operator-review |
| 13 | WETH | `0x4200000000000000000000000000000000000006` | yes (2865 B) | WETH | Wrapped Ether | 18/18 | none | not-run | **unverified** | pending-operator-review |
| 14 | kBTC | `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` | yes (1542 B) | kBTC | Kraken Wrapped Bitcoin | 8/8 | eip1967 | not-run | **unverified** | pending-operator-review |

## What the statuses mean

- "verified" means only: both RPCs report chain 57073; code exists and both RPCs agree on it; name/symbol/decimals were read and decimals equal the manifest; the proxy implementation (if any) was resolved and hashed; at least one independent market source lists the same identity and no source contradicts it; a canonical reference matched (fetched for USDC/USDT0/WETH/INKU, otherwise an operator-attested --references entry); and exact-delta transfers vault -> fresh -> onward passed on a local fork at this block.
- "verified" does NOT mean safe, endorsed, audited, immutable or approved. Privileged-power hints are heuristics. Upgradeable and issuer-controlled tokens can change after this block.
- "unverified" means a check could not be completed (offline, source unavailable, fork test not run). "failed" means a check produced contradicting evidence; exclude the token from any real reward configuration.
- Every row stays "pending-operator-review". This script never approves. Approval is a separate, human, dated decision and expires (default 24h) in the campaign gate.

## 1. PURPLE — unverified

- Address: `0xd642b49d10cc6e1bc1c6945725667c35e0875f22` · [explorer](https://explorer.inkonchain.com/token/0xd642b49d10cc6e1bc1c6945725667c35e0875f22) · [codex](https://scan.codex.io/ink/address/0xd642b49d10cc6e1bc1c6945725667c35e0875f22)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xbe8c5f891d0112ab51daf0e119c545b0ab66b6a9bc74ef418cc8adb4abe9b822` (secondary: agrees)
- Onchain: symbol "PURPLE" (string, vs UI label: exact) · name "Purple" · decimals 18 · totalSupply 999659039910240319151026027
- Proxy: eip1167-minimal · implementation `0x8f591dc906a619002d88f7f1e2680eb92c88b1a2` · impl code hash `0x7144f15bc9e2e448d694ca39aecce875ea47b17e2a61ed4403738fdeb7b3831a` · admin `n/a`
- Privileged-power hints (heuristic): probes owner()=0x0000000000000000000000000000000000000000; selector categories mint, ownership, trading-switch
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "PURPLE", name "Purple", decimals 18, coingecko id purple — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "PURPLE", name "Purple" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xd642b49d10cc6e1bc1c6945725667c35e0875f22
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xd642b49d10cc6e1bc1c6945725667c35e0875f22
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xd642b49d10cc6e1bc1c6945725667c35e0875f22
- Findings:
  - INFO `owner-zero`: owner() is the zero address (ownership appears renounced)
  - WARN `hint-trading-switch`: bytecode contains selector(s) suggesting "trading-switch" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): mint, trading-switch. Names matched: mint(address,uint256), enableTrading().
- Approval: `pending-operator-review`

## 2. ANITA — unverified

- Address: `0x0606fc632ee812ba970af72f8489baaa443c4b98` · [explorer](https://explorer.inkonchain.com/token/0x0606fc632ee812ba970af72f8489baaa443c4b98) · [codex](https://scan.codex.io/ink/address/0x0606fc632ee812ba970af72f8489baaa443c4b98)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x7561262782c2e736a5432c4685310c240c73dc8c549b7ba7381ceb012c88bed6` (secondary: agrees)
- Onchain: symbol "ANITA" (string, vs UI label: exact) · name "ANITA INK" · decimals 18 · totalSupply 999922709740540318090928505
- Proxy: eip1167-minimal · implementation `0xa085e80814d3a208d96e495889be7b7688629c69` · impl code hash `0x8c2abc453a1c251acffa28a3d4e583e5f815e6ccce2c90098779b0045b0e8868` · admin `n/a`
- Privileged-power hints (heuristic): probes owner()=0x0000000000000000000000000000000000000000; selector categories mint, ownership, trading-switch
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "ANITA", name "ANITA INK", decimals 18, coingecko id anita — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "ANITA", name "ANITA INK" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x0606fc632ee812ba970af72f8489baaa443c4b98
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x0606fc632ee812ba970af72f8489baaa443c4b98
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x0606fc632ee812ba970af72f8489baaa443c4b98
- Findings:
  - INFO `owner-zero`: owner() is the zero address (ownership appears renounced)
  - WARN `hint-trading-switch`: bytecode contains selector(s) suggesting "trading-switch" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): mint, trading-switch. Names matched: mint(address,uint256), enableTrading().
- Approval: `pending-operator-review`

## 3. BEAST — unverified

- Address: `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` · [explorer](https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a) · [codex](https://scan.codex.io/ink/address/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x7561262782c2e736a5432c4685310c240c73dc8c549b7ba7381ceb012c88bed6` (secondary: agrees)
- Onchain: symbol "BEAST" (string, vs UI label: exact) · name "Kraken Mascot" · decimals 18 · totalSupply 999759116032042997229362316
- Proxy: eip1167-minimal · implementation `0xa085e80814d3a208d96e495889be7b7688629c69` · impl code hash `0x8c2abc453a1c251acffa28a3d4e583e5f815e6ccce2c90098779b0045b0e8868` · admin `n/a`
- Privileged-power hints (heuristic): probes owner()=0x0000000000000000000000000000000000000000; selector categories mint, ownership, trading-switch
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "BEAST", name "Kraken Mascot", decimals 18, coingecko id beast — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "BEAST", name "Kraken Mascot" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a
- Findings:
  - INFO `owner-zero`: owner() is the zero address (ownership appears renounced)
  - WARN `hint-trading-switch`: bytecode contains selector(s) suggesting "trading-switch" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): mint, trading-switch. Names matched: mint(address,uint256), enableTrading().
- Approval: `pending-operator-review`

## 4. BERT — unverified

- Address: `0x62c99fac20b33b5423fdf9226179e973a8353e36` · [explorer](https://explorer.inkonchain.com/token/0x62c99fac20b33b5423fdf9226179e973a8353e36) · [codex](https://scan.codex.io/ink/address/0x62c99fac20b33b5423fdf9226179e973a8353e36)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x7561262782c2e736a5432c4685310c240c73dc8c549b7ba7381ceb012c88bed6` (secondary: agrees)
- Onchain: symbol "BERT" (string, vs UI label: exact) · name "BERT" · decimals 18 · totalSupply 1000000000126137616929176583
- Proxy: eip1167-minimal · implementation `0xa085e80814d3a208d96e495889be7b7688629c69` · impl code hash `0x8c2abc453a1c251acffa28a3d4e583e5f815e6ccce2c90098779b0045b0e8868` · admin `n/a`
- Privileged-power hints (heuristic): probes owner()=0x0000000000000000000000000000000000000000; selector categories mint, ownership, trading-switch
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "BERT", name "BERT", decimals 18, coingecko id bert — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "BERT", name "BERT" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x62c99fac20b33b5423fdf9226179e973a8353e36
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x62c99fac20b33b5423fdf9226179e973a8353e36
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x62c99fac20b33b5423fdf9226179e973a8353e36
- Findings:
  - INFO `owner-zero`: owner() is the zero address (ownership appears renounced)
  - WARN `hint-trading-switch`: bytecode contains selector(s) suggesting "trading-switch" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): mint, trading-switch. Names matched: mint(address,uint256), enableTrading().
- Approval: `pending-operator-review`

## 5. LEWT — unverified

- Address: `0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38` · [explorer](https://explorer.inkonchain.com/token/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38) · [codex](https://scan.codex.io/ink/address/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x056ae142130ff0f201e30a5003bd0338e072573e61470036ba751da3e61b5d8a` (secondary: agrees)
- Onchain: symbol "LEWT" (string, vs UI label: exact) · name "Lewt" · decimals 18 · totalSupply 972621452555061889292139361
- Privileged-power hints (heuristic): probes none answered; selector categories burn-from
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "LEWT", name "Lewt", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "LEWT", name "Lewt" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): burn-from. Names matched: burnFrom(address,uint256).
- Approval: `pending-operator-review`

## 6. KRAKT — unverified

- Address: `0xebadb0ec09651afc67db9038393fc7d3fcba9668` · [explorer](https://explorer.inkonchain.com/token/0xebadb0ec09651afc67db9038393fc7d3fcba9668) · [codex](https://scan.codex.io/ink/address/0xebadb0ec09651afc67db9038393fc7d3fcba9668)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xb9afa54224a00772ace6c273e09685337d70a8072183dc92a3982fc1186e1ba3` (secondary: agrees)
- Onchain: symbol "KRAKT" (string, vs UI label: exact) · name "Krakt" · decimals 18 · totalSupply 1000000000000000000000000000
- Privileged-power hints (heuristic): probes none answered; selector categories none
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "KRAKT", name "Krakt", decimals 18, coingecko id krakt — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "KRAKT", name "Krakt" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xebadb0ec09651afc67db9038393fc7d3fcba9668
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xebadb0ec09651afc67db9038393fc7d3fcba9668
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xebadb0ec09651afc67db9038393fc7d3fcba9668
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Approval: `pending-operator-review`

## 7. INKAT — unverified

- Address: `0x2478725cd920133ab3d52c81c3143a4353877c68` · [explorer](https://explorer.inkonchain.com/token/0x2478725cd920133ab3d52c81c3143a4353877c68) · [codex](https://scan.codex.io/ink/address/0x2478725cd920133ab3d52c81c3143a4353877c68)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x92026da99d926f58fd85260b5a4ec5f2137b0bd8e2ea64bf42d150e591d8002a` (secondary: agrees)
- Onchain: symbol "INKAT" (string, vs UI label: exact) · name "inkat" · decimals 18 · totalSupply 991690384056406701120788999
- Privileged-power hints (heuristic): probes none answered; selector categories burn-from
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "INKAT", name "inkat", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "INKAT", name "inkat" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x2478725cd920133ab3d52c81c3143a4353877c68
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x2478725cd920133ab3d52c81c3143a4353877c68
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x2478725cd920133ab3d52c81c3143a4353877c68
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): burn-from. Names matched: burnFrom(address,uint256).
- Approval: `pending-operator-review`

## 8. INKU — unverified

- Address: `0x48041f42f403dbb5def3da39f03f444fdf89c3b2` · [explorer](https://explorer.inkonchain.com/token/0x48041f42f403dbb5def3da39f03f444fdf89c3b2) · [codex](https://scan.codex.io/ink/address/0x48041f42f403dbb5def3da39f03f444fdf89c3b2)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xfca21c9c6e7349b3848cb190f75a49a6f928b4b6a919bea45289c3599b65eb93` (secondary: agrees)
- Onchain: symbol "INKU" (string, vs UI label: exact) · name "Inku the Cat" · decimals 18 · totalSupply 1000000000000000000000000000
- Privileged-power hints (heuristic): probes none answered; selector categories none
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "INKU", name "Inku the Cat", decimals 18, coingecko id inku-the-cat — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "INKU", name "Inku the Cat" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [match] GeckoTerminal reference pool (base token) (canonical) — pool base token is 0x48041f42f403dbb5def3da39f03f444fdf89c3b2 ("Inku the Cat"). The pool id itself is never a reward address. — https://www.geckoterminal.com/ink/pools/0x677d2a3036c46a2693ac0c564b2d4777d70aec8b42a2543590c38b5c1a5a423b
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x48041f42f403dbb5def3da39f03f444fdf89c3b2
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x48041f42f403dbb5def3da39f03f444fdf89c3b2
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Approval: `pending-operator-review`

## 9. HKT — unverified

- Address: `0xcf010ba185fd6ee6027b141e2c32614d673f8258` · [explorer](https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258) · [codex](https://scan.codex.io/ink/address/0xcf010ba185fd6ee6027b141e2c32614d673f8258)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xa0a9fb1ffea0a229a23fd531b381a948c4f4095975d8450dc4ab6bc47a3633df` (secondary: agrees)
- Onchain: symbol "HKT" (string, vs UI label: exact) · name "HOOKIT" · decimals 18 · totalSupply 912490577206176173928223054
- Privileged-power hints (heuristic): probes none answered; selector categories burn-from
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "HKT", name "HOOKIT", decimals 18, coingecko id hookit — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "HKT", name "HOOKIT" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0xcf010ba185fd6ee6027b141e2c32614d673f8258
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Bytecode selector hints (heuristic): burn-from. Names matched: burnFrom(address,uint256).
- Approval: `pending-operator-review`

## 10. SENTRY — unverified

- Address: `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` · [explorer](https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8) · [codex](https://scan.codex.io/ink/address/0x33fff28d963ecd1af7bfcffd271b688a137d46b8)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x0d13b87809c98ee8dc8adf98661aeb730ad736f47924b8e72b621cfa5f81d803` (secondary: agrees)
- Onchain: symbol "SENTRY" (string, vs UI label: exact) · name "Sentry" · decimals 18 · totalSupply 1000000000000000000000000000
- Privileged-power hints (heuristic): probes owner()=0xffc93474d99f07e8d0f1c7c8c5b93baa2feddd07; selector categories ownership
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "SENTRY", name "Sentry", decimals 18 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "SENTRY", name "Sentry" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Project's own reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x33fff28d963ecd1af7bfcffd271b688a137d46b8
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - owner() is 0xffc93474d99f07e8d0f1c7c8c5b93baa2feddd07: an owner account exists; its powers depend on the contract (see selector hints).
- Approval: `pending-operator-review`

## 11. USDC — unverified

- Address: `0x2d270e6886d130d724215a266106e6832161eaed` · [explorer](https://explorer.inkonchain.com/token/0x2d270e6886d130d724215a266106e6832161eaed) · [codex](https://scan.codex.io/ink/address/0x2d270e6886d130d724215a266106e6832161eaed)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xb75df630ebbd1e0defee38b09288c536b18f5b3f17b1ac8e25d91ac4f79adf67` (secondary: agrees)
- Onchain: symbol "USDC" (string, vs UI label: exact) · name "USDC" · decimals 6 · totalSupply 48834982186396
- Proxy: zos-legacy · implementation `0xdd588d02e5df74d112f9c167cdea0b8ba5382369` · impl code hash `0xac3ddd8c3008f2fe72deb685982652765784cd3380166c995986a7480b1e27b4` · admin `0x1f91b0a56562d5bbb43a4c0cfacc11613550bf22`
  - Upgrade scan: 0 event(s) in blocks 64584458–64587457. Only the last 3000 blocks were scanned (public RPC limits log ranges to 1000 blocks). Full upgrade history must be read on the explorer.
- Privileged-power hints (heuristic): probes owner()=0xdcbc62e27d51ad0116178600839f71e60f3e1f8a, paused()=false, pauser()=0xd2904f604b339ffc8d0b64ca0c4c71c1f7fbfe00, blacklister()=0x2163ed19c381a39cf9c564ee73badc35a95d7417, masterMinter()=0xa3cd1b5234819f9f3e4eba4d29760aaba1ed8525; selector categories blacklist, mint, ownership, pause, rescue
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "USDC", name "USDC", decimals 6, coingecko id usd-coin — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "USDC", name "USDC" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [match] Circle USDC contract addresses (canonical) — address appears in the row labelled "Ink" (native USDC, mainnet list) — https://developers.circle.com/stablecoins/usdc-contract-addresses
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x2d270e6886d130d724215a266106e6832161eaed
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x2d270e6886d130d724215a266106e6832161eaed
- Findings:
  - INFO `name-differs`: onchain name "USDC" differs from the design label "USD Coin"
  - WARN `hint-blacklist`: bytecode contains selector(s) suggesting "blacklist" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Upgradeable proxy (zos-legacy): whoever controls 0x1f91b0a56562d5bbb43a4c0cfacc11613550bf22 can replace the token logic after this review.
  - owner() is 0xdcbc62e27d51ad0116178600839f71e60f3e1f8a: an owner account exists; its powers depend on the contract (see selector hints).
  - pauser() is 0xd2904f604b339ffc8d0b64ca0c4c71c1f7fbfe00: transfers can be paused by that account.
  - blacklister() is 0x2163ed19c381a39cf9c564ee73badc35a95d7417: individual addresses (including a reward vault or a winner) can be frozen.
  - masterMinter() is 0xa3cd1b5234819f9f3e4eba4d29760aaba1ed8525: supply can be minted by configured minters.
  - Bytecode selector hints (heuristic): blacklist, mint, pause, rescue. Names matched: mint(address,uint256), configureMinter(address,uint256), pause(), unpause(), paused(), blacklist(address), unBlacklist(address), isBlacklisted(address), rescueERC20(address,address,uint256).
  - Issuer-controlled asset: redemption, freezing and upgrade policy are set by the issuer and can change.
- Approval: `pending-operator-review`

## 12. USDT0 — unverified

- Address: `0x0200c29006150606b650577bbe7b6248f58470c1` · [explorer](https://explorer.inkonchain.com/token/0x0200c29006150606b650577bbe7b6248f58470c1) · [codex](https://scan.codex.io/ink/address/0x0200c29006150606b650577bbe7b6248f58470c1)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x4d9be648c5bf39973670d9f8b481d5d0b971e6a2db2deccc6b98cde21c5dd83e` (secondary: agrees)
- Onchain: symbol "USD₮0" (string, vs UI label: unicode-variant) · name "USD₮0" · decimals 6 · totalSupply 67145923328061
- Proxy: eip1967 · implementation `0x06d886ff518b5e642e7e6aad3ce797b7dabd8e9a` · impl code hash `0x61466328a9d17e782f4a37d32db189f981ce32e45de6a4668c3f7bb1cd8d49ae` · admin `0x5be536efb28c8efbd2da6894996f5df88347d8b2`
  - Upgrade scan: 0 event(s) in blocks 64584458–64587457. Only the last 3000 blocks were scanned (public RPC limits log ranges to 1000 blocks). Full upgrade history must be read on the explorer.
- Privileged-power hints (heuristic): probes owner()=0xc95de55ce5e93f788a1faab2a9c9503f51a5dae2; selector categories mint, ownership
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "USD₮0", name "USD₮0", decimals 6, coingecko id usdt0 — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "USD₮0", name "USD₮0" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [match] Ink docs contract list (canonical) — address appears on the Ink docs contracts page — https://docs.inkonchain.com/useful-information/ink-contracts
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x0200c29006150606b650577bbe7b6248f58470c1
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x0200c29006150606b650577bbe7b6248f58470c1
- Findings:
  - INFO `symbol-variant`: onchain symbol "USD₮0" is a unicode-variant of the UI label "USDT0"; the UI label stays "USDT0"
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Upgradeable proxy (eip1967): whoever controls 0x5be536efb28c8efbd2da6894996f5df88347d8b2 can replace the token logic after this review.
  - owner() is 0xc95de55ce5e93f788a1faab2a9c9503f51a5dae2: an owner account exists; its powers depend on the contract (see selector hints).
  - Bytecode selector hints (heuristic): mint. Names matched: mint(address,uint256).
  - Issuer-controlled asset: redemption, freezing and upgrade policy are set by the issuer and can change.
- Approval: `pending-operator-review`

## 13. WETH — unverified

- Address: `0x4200000000000000000000000000000000000006` · [explorer](https://explorer.inkonchain.com/token/0x4200000000000000000000000000000000000006) · [codex](https://scan.codex.io/ink/address/0x4200000000000000000000000000000000000006)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0xd0f1614c5dacfbd34f1c6f500f397009e4c9a8bfd4e02db353edb2253d9a8012` (secondary: agrees)
- Onchain: symbol "WETH" (string, vs UI label: exact) · name "Wrapped Ether" · decimals 18 · totalSupply 8574797442501679663572
- Privileged-power hints (heuristic): probes none answered; selector categories none
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "WETH", name "Wrapped Ether", decimals 18, coingecko id ink-bridged-weth-ink — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "WETH", name "Wrapped Ether" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [match] OP Stack WETH predeploy address (canonical) — candidate equals 0x4200000000000000000000000000000000000006 — https://docs.inkonchain.com/useful-information/ink-contracts
  - [match] Ink docs contract list (canonical) — address appears on the Ink docs contracts page — https://docs.inkonchain.com/useful-information/ink-contracts
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x4200000000000000000000000000000000000006
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x4200000000000000000000000000000000000006
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Issuer-controlled asset: redemption, freezing and upgrade policy are set by the issuer and can change.
- Approval: `pending-operator-review`

## 14. kBTC — unverified

- Address: `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` · [explorer](https://explorer.inkonchain.com/token/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98) · [codex](https://scan.codex.io/ink/address/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98)
- Checked: 2026-12-24T04:19:47.408Z at block 64587457 · chain id primary 57073 / secondary 57073
- Code hash: `0x16635108f90afd9cdb297f51523ac789da0b30f15318d89e602bed6bf49bdbe9` (secondary: agrees)
- Onchain: symbol "kBTC" (string, vs UI label: exact) · name "Kraken Wrapped Bitcoin" · decimals 8 · totalSupply 142023374072
- Proxy: eip1967 · implementation `0x0804028ba25f807e3f2381117f70e0766718f7db` · impl code hash `0x35f485ec5e0b1912322df77f1d4a6b4d87809dd45a97aacb965b72f36188e753` · admin `0x836263ae83750cd981aa9594002cd045bea08173`
  - Upgrade scan: 0 event(s) in blocks 64584458–64587457. Only the last 3000 blocks were scanned (public RPC limits log ranges to 1000 blocks). Full upgrade history must be read on the explorer.
- Privileged-power hints (heuristic): probes owner()=0xe8b1eb881a75543fbe6b250804cdc72adbfaab4d, paused()=false; selector categories blacklist, burn-from, mint, ownership, pause, roles
- Transfer test: **not-run** — transfer test not run (use --fork)
- Identity:
  - [match] GeckoTerminal token record (market) — listed as symbol "kBTC", name "Kraken Wrapped Bitcoin", decimals 8, coingecko id kraken-wrapped-btc — https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc6…
  - [match] DEX Screener pair record (market) — listed as symbol "kBTC", name "Kraken Wrapped Bitcoin" — https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489ba…
  - [manual-review] Issuer reference (manual) — no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references — https://explorer.inkonchain.com/token/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98
  - [manual-review] Ink explorer (Blockscout) (manual) — open and compare; the explorer API sits behind a browser challenge and is not fetched by this script — https://explorer.inkonchain.com/token/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98
  - [manual-review] Codex Scan (manual) — open and compare; no documented public API was used — https://scan.codex.io/ink/address/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98
- Findings:
  - WARN `hint-blacklist`: bytecode contains selector(s) suggesting "blacklist" controls (heuristic; confirm in verified source and with the fork transfer test)
- Why unverified:
  - offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain
- Residual risks for the approver:
  - Upgradeable proxy (eip1967): whoever controls 0x836263ae83750cd981aa9594002cd045bea08173 can replace the token logic after this review.
  - owner() is 0xe8b1eb881a75543fbe6b250804cdc72adbfaab4d: an owner account exists; its powers depend on the contract (see selector hints).
  - Bytecode selector hints (heuristic): blacklist, burn-from, mint, pause, roles. Names matched: mint(address,uint256), burnFrom(address,uint256), pause(), unpause(), paused(), isBlacklisted(address), addToBlacklist(address), grantRole(bytes32,address).
  - Issuer-controlled asset: redemption, freezing and upgrade policy are set by the issuer and can change.
- Approval: `pending-operator-review`

## Reference sources read

- ok (fixture, 2026-12-24T04:13:14.281Z) https://api.geckoterminal.com/api/v2/networks/ink/tokens/multi/0xd642b49d10cc6e1bc1c6945725667c35e0875f22%2C0x0606fc632ee812ba970af72f848…
- ok (fixture, 2026-12-24T04:13:15.090Z) https://api.dexscreener.com/tokens/v1/ink/0xd642b49d10cc6e1bc1c6945725667c35e0875f22,0x0606fc632ee812ba970af72f8489baaa443c4b98,0xd95b9a5…
- ok (fixture, 2026-12-24T04:13:20.398Z) https://api.geckoterminal.com/api/v2/networks/ink/pools/0x677d2a3036c46a2693ac0c564b2d4777d70aec8b42a2543590c38b5c1a5a423b?include=base_t…
- ok (fixture, 2026-12-24T04:13:21.172Z) https://developers.circle.com/stablecoins/usdc-contract-addresses.md
- ok (fixture, 2026-12-24T04:13:21.832Z) https://docs.inkonchain.com/useful-information/ink-contracts
