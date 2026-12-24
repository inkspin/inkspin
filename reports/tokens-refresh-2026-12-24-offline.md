# InkSpin token refresh — 2026-12-24

> **Proposal only.** Read-only report for operator review. Nothing is rotated automatically. These filters do not establish safety.

> **OFFLINE RUN** from saved fixtures (real captured responses, trimmed; captured 2026-12-24T04:19:40.118Z). Figures are not current.

- Generated: 2026-12-24T04:19:46.898Z
- Data as of: 2026-12-24T04:19:40.118Z
- Chain: Ink (57073) · seed edition `first-press-001`
- Universe: **sampled universe**
  - GeckoTerminal keyless access is capped at 10 pages x 20 pools; pools below that cut are not observed
  - per-token pool lookups cover the 14 seed rows and the top 20 other tokens only; lower-ranked tokens are represented solely by pools in the GeckoTerminal sample
- Pools used: 450 (geckoterminal 198, dexscreener 252); duplicate pool reports dropped: 115
- Tokens ranked: 221; eligible as community assets: 16

## Sources

| Provider | Docs | Requests | Failed | Pools kept |
| --- | --- | ---: | ---: | ---: |
| GeckoTerminal public API (v2) | https://docs.coingecko.com/ (GeckoTerminal API guide now redirects here) | 10 | 0 | 198 |
| DEX Screener API | https://docs.dexscreener.com/api/reference | 34 | 0 | 252 |

## Review filters

- History ≥ 7 days · aggregate liquidity ≥ $10,000 · 24h volume ≥ $5,000 · provenance required: yes
- Heuristic flags: turnover > 25x liquidity, > 30 trades per trader, ≥ 50% of volume in pools under $5,000, one pool ≥ 90% of volume. Flags do not exclude a token.

- Rank = trailing-24h USD DEX volume on Ink, summed over the distinct pools a token appears in, as base OR quote (a pool's volume counts in full for each of its two tokens).
- Tiebreaker = aggregate USD liquidity of those pools (provider-reported total pool value, both sides), then address.
- Each pool id is taken from exactly one provider (priority: GeckoTerminal, then DEX Screener). Provider token-level totals are never added to pool sums.
- History = age of the oldest observed pool. It is a proxy for trading history, not contract age.
- Provenance = provider listing metadata (CoinGecko coin id, project website/socials) or an operator-supplied reference. It is a hint that a project is identifiable, not proof of who controls the contract.
- Transfer tests are NOT part of this report. Run tokens:verify --fork for every proposed address.

## Proposed community assets (10 of 10)

| # | Symbol (provider) | Address | Rank | 24h volume | Liquidity | History | In seed | Flags |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| 1 | USDG | `0xe343167631d89b6ffc58b88d6b7fb0228795491d` | 5 | $1,089,726 | $1,527,565 | 580 d | no | symbol collision: 2 distinct contracts in this universe present as "USDG" — identify by address only; pegged/wrapped-asset heuristic: symbol suggests a stablecoin or wrapped major rather than a community asset — operator decision |
| 2 | wSPYx | `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` | 6 | $1,023,056 | $2,033,909 | 123 d | no | 1 pool(s) had no 24h volume figure and contributed 0 |
| 3 | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | 9 | $648,052 | $423,194 | 93 d | yes (HKT) | concentration: one pool carries 94% of observed volume; 5 pool(s) had no 24h volume figure and contributed 0 |
| 4 | WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | 14 | $449,512 | $291,572 | 72 d | no | concentration: one pool carries 99% of observed volume; 3 pool(s) had no 24h volume figure and contributed 0 |
| 5 | kHYPE | `0xad09cd20e513e4d8cb78036f77ab9afde8555929` | 16 | $378,089 | $232,430 | 104 d | no | providers disagree on symbol: kHYPE / khype |
| 6 | GM | `0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc` | 24 | $197,973 | $485,019 | 98 d | no | recency: 52% of volume comes from pools younger than 7 days |
| 7 | BERT | `0x62c99fac20b33b5423fdf9226179e973a8353e36` | 29 | $125,535 | $62,766 | 505 d | yes (BERT) | 3 pool(s) had no 24h volume figure and contributed 0 |
| 8 | OCTO | `0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f` | 31 | $105,246 | $40,083 | 94 d | no | concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "OCTO" — identify by address only; 4 pool(s) had no 24h volume figure and contributed 0 |
| 9 | KRAKT | `0xebadb0ec09651afc67db9038393fc7d3fcba9668` | 33 | $92,862 | $101,162 | 7.0 d | yes (KRAKT) | concentration: one pool carries 96% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 10 | ANITA | `0x0606fc632ee812ba970af72f8489baaa443c4b98` | 36 | $87,588 | $133,645 | 536 d | yes (ANITA) | concentration: one pool carries 93% of observed volume; 4 pool(s) had no 24h volume figure and contributed 0 |

## Reserved majors (added to every proposal)

| Slot | Address | Observed | 24h volume | Liquidity | Provider symbol | Notes |
| --- | --- | --- | ---: | ---: | --- | --- |
| USDC | `0x2d270e6886d130d724215a266106e6832161eaed` | yes | $6,078,069 | $65,281,131 | USDC | 26 pool(s) had no 24h volume figure and contributed 0 |
| USDT0 | `0x0200c29006150606b650577bbe7b6248f58470c1` | yes | $10,725,752 | $3,385,958 | USD₮0 | 10 pool(s) had no 24h volume figure and contributed 0 |
| WETH | `0x4200000000000000000000000000000000000006` | yes | $8,692,947 | $4,387,896 | WETH | 6 pool(s) had no 24h volume figure and contributed 0 |
| kBTC | `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` | yes | $3,021,346 | $3,812,551 | kBTC | 5 pool(s) had no 24h volume figure and contributed 0 |

## Differences from the design seed

| Change | Seed symbol | Provider symbol | Address | Seed # | Proposed # | Rank | 24h volume | Liquidity | History | Eligible | Reason |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| DROP | PURPLE | PURPLE | `0xd642b49d10cc6e1bc1c6945725667c35e0875f22` | 1 | — | 72 | $29,278 | $31,387 | 703 d | yes | eligible but ranked below the top 10 eligible assets |
| KEEP | ANITA | ANITA | `0x0606fc632ee812ba970af72f8489baaa443c4b98` | 2 | 10 | 36 | $87,588 | $133,645 | 536 d | yes | in seed and in the proposed top set |
| DROP | BEAST | BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | 3 | — | 40 | $73,604 | $109,962 | 594 d | yes | eligible but ranked below the top 10 eligible assets |
| KEEP | BERT | BERT | `0x62c99fac20b33b5423fdf9226179e973a8353e36` | 4 | 7 | 29 | $125,535 | $62,766 | 505 d | yes | in seed and in the proposed top set |
| DROP | LEWT | LEWT | `0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38` | 5 | — | 70 | $31,698 | $35,174 | 9.4 d | yes | eligible but ranked below the top 10 eligible assets |
| KEEP | KRAKT | KRAKT | `0xebadb0ec09651afc67db9038393fc7d3fcba9668` | 6 | 9 | 33 | $92,862 | $101,162 | 7.0 d | yes | in seed and in the proposed top set |
| DROP | INKAT | INKAT | `0x2478725cd920133ab3d52c81c3143a4353877c68` | 7 | — | 26 | $157,795 | $100,200 | 5.2 d | no | oldest observed pool is 5.2 days old (< 7) |
| DROP | INKU | INKU | `0x48041f42f403dbb5def3da39f03f444fdf89c3b2` | 8 | — | 17 | $364,088 | $99,358 | 3.3 d | no | oldest observed pool is 3.3 days old (< 7) |
| KEEP | HKT | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | 9 | 3 | 9 | $648,052 | $423,194 | 93 d | yes | in seed and in the proposed top set |
| DROP | SENTRY | SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | 10 | — | 11 | $582,421 | $658,172 | 1.2 d | no | oldest observed pool is 1.2 days old (< 7) |
| ADD | — | USDG | `0xe343167631d89b6ffc58b88d6b7fb0228795491d` | — | 1 | 5 | $1,089,726 | $1,527,565 | 580 d | yes | ranked in the proposed top set, not in the design seed |
| ADD | — | wSPYx | `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` | — | 2 | 6 | $1,023,056 | $2,033,909 | 123 d | yes | ranked in the proposed top set, not in the design seed |
| ADD | — | WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | — | 4 | 14 | $449,512 | $291,572 | 72 d | yes | ranked in the proposed top set, not in the design seed |
| ADD | — | kHYPE | `0xad09cd20e513e4d8cb78036f77ab9afde8555929` | — | 5 | 16 | $378,089 | $232,430 | 104 d | yes | ranked in the proposed top set, not in the design seed |
| ADD | — | GM | `0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc` | — | 6 | 24 | $197,973 | $485,019 | 98 d | yes | ranked in the proposed top set, not in the design seed |
| ADD | — | OCTO | `0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f` | — | 8 | 31 | $105,246 | $40,083 | 94 d | yes | ranked in the proposed top set, not in the design seed |
| RESERVED | USDC | USDC | `0x2d270e6886d130d724215a266106e6832161eaed` | 11 | — | 3 | $6,078,069 | $65,281,131 | 450 d | no | reserved major slot, carried over unchanged |
| RESERVED | USDT0 | USD₮0 | `0x0200c29006150606b650577bbe7b6248f58470c1` | 12 | — | 1 | $10,725,752 | $3,385,958 | 706 d | no | reserved major slot, carried over unchanged |
| RESERVED | WETH | WETH | `0x4200000000000000000000000000000000000006` | 13 | — | 2 | $8,692,947 | $4,387,896 | 737 d | no | reserved major slot, carried over unchanged |
| RESERVED | kBTC | kBTC | `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` | 14 | — | 4 | $3,021,346 | $3,812,551 | 640 d | no | reserved major slot, carried over unchanged |

## Ranking (top 40 ERC-20s in this universe)

| Rank | Symbol | Address | 24h volume | Liquidity | History | Pools | Eligible | Exclusions / flags |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| 1 | USD₮0 | `0x0200c29006150606b650577bbe7b6248f58470c1` | $10,725,752 | $3,385,958 | 706 d | 41 | no | EXCLUDED: reserved major slot (USDT0) — added separately, never ranked as a community asset; 10 pool(s) had no 24h volume figure and contributed 0 |
| 2 | WETH | `0x4200000000000000000000000000000000000006` | $8,692,947 | $4,387,896 | 737 d | 68 | no | EXCLUDED: reserved major slot (WETH) — added separately, never ranked as a community asset; 6 pool(s) had no 24h volume figure and contributed 0 |
| 3 | USDC | `0x2d270e6886d130d724215a266106e6832161eaed` | $6,078,069 | $65,281,131 | 450 d | 96 | no | EXCLUDED: reserved major slot (USDC) — added separately, never ranked as a community asset; 26 pool(s) had no 24h volume figure and contributed 0 |
| 4 | kBTC | `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` | $3,021,346 | $3,812,551 | 640 d | 31 | no | EXCLUDED: reserved major slot (kBTC) — added separately, never ranked as a community asset; 5 pool(s) had no 24h volume figure and contributed 0 |
| 5 | USDG | `0xe343167631d89b6ffc58b88d6b7fb0228795491d` | $1,089,726 | $1,527,565 | 580 d | 31 | yes | symbol collision: 2 distinct contracts in this universe present as "USDG" — identify by address only; pegged/wrapped-asset heuristic: symbol suggests a stablecoin or wrapped major rather than a community asset — operator decision |
| 6 | wSPYx | `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` | $1,023,056 | $2,033,909 | 123 d | 18 | yes | 1 pool(s) had no 24h volume figure and contributed 0 |
| 7 | LOCKINK | `0x957a31cd31d606bea442fbd3f789d8e38dabf2d8` | $846,641 | $91 | 1.1 d | 2 | no | EXCLUDED: oldest observed pool is 1.1 days old (< 7); EXCLUDED: aggregate liquidity $91 < $10000; EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); wash-trading heuristic: 24h volume is 9255.5x aggregate liquidity (> 25x); thin liquidity: 100% of volume comes from pools with < $5000 liquidity; concentration: one pool carries 100% of observed volume |
| 8 | QINK | `0x53d3c6e921b114ab2abab25989154d9e8b87557a` | $811,370 | $29,091 | 0.8 d | 2 | no | EXCLUDED: oldest observed pool is 0.8 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); wash-trading heuristic: 24h volume is 27.9x aggregate liquidity (> 25x); concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 9 | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | $648,052 | $423,194 | 93 d | 32 | yes | concentration: one pool carries 94% of observed volume; 5 pool(s) had no 24h volume figure and contributed 0 |
| 10 | INKY | `0x5b4a505c5cd2122c7baafb98d36506ab067e8e50` | $634,337 | $1,535 | 1.4 d | 4 | no | EXCLUDED: oldest observed pool is 1.4 days old (< 7); EXCLUDED: aggregate liquidity $1535 < $10000; wash-trading heuristic: 24h volume is 413.2x aggregate liquidity (> 25x); thin liquidity: 100% of volume comes from pools with < $5000 liquidity; concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 11 | SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | $582,421 | $658,172 | 1.2 d | 17 | no | EXCLUDED: oldest observed pool is 1.2 days old (< 7); 6 pool(s) had no 24h volume figure and contributed 0 |
| 12 | PRIM | `0x7747667409567632a95a3b09f860966d0ed6b92e` | $455,899 | $91,328 | 0.1 d | 20 | no | EXCLUDED: oldest observed pool is 0.1 days old (< 7); concentration: one pool carries 98% of observed volume; 8 pool(s) had no 24h volume figure and contributed 0 |
| 13 | DEEPEN | `0x5e83005af5d13d1b90a427c9a33eb0451f7cdcb6` | $451,946 | $128,789 | 1.4 d | 8 | no | EXCLUDED: oldest observed pool is 1.4 days old (< 7); concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 14 | WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | $449,512 | $291,572 | 72 d | 13 | yes | concentration: one pool carries 99% of observed volume; 3 pool(s) had no 24h volume figure and contributed 0 |
| 15 | wNVDAx | `0xa8ddb5cd96b5222afe198316e9a57caa642850d5` | $381,400 | $349,175 | 123 d | 5 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference) |
| 16 | kHYPE | `0xad09cd20e513e4d8cb78036f77ab9afde8555929` | $378,089 | $232,430 | 104 d | 6 | yes | providers disagree on symbol: kHYPE / khype |
| 17 | INKU | `0x48041f42f403dbb5def3da39f03f444fdf89c3b2` | $364,088 | $99,358 | 3.3 d | 2 | no | EXCLUDED: oldest observed pool is 3.3 days old (< 7); concentration: one pool carries 100% of observed volume; symbol collision: 3 distinct contracts in this universe present as "INKU" — identify by address only |
| 18 | NIO | `0x079639b8160cd3d4af1226cb7dd4b984f39b7cb7` | $337,244 | $49 | 1.0 d | 2 | no | EXCLUDED: oldest observed pool is 1.0 days old (< 7); EXCLUDED: aggregate liquidity $49 < $10000; EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); wash-trading heuristic: 24h volume is 6866.2x aggregate liquidity (> 25x); thin liquidity: 100% of volume comes from pools with < $5000 liquidity; concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 19 | MONEO | `0x19749e37b56f02af5fb52b4975be4d2caf8fa758` | $323,133 | $15,740 | 0.5 d | 4 | no | EXCLUDED: oldest observed pool is 0.5 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 20 | KUTTLE | `0x2c01dcb5bf722eb5f0eccac1924e84f8fb003824` | $317,853 | $44 | 0.4 d | 4 | no | EXCLUDED: oldest observed pool is 0.4 days old (< 7); EXCLUDED: aggregate liquidity $44 < $10000; wash-trading heuristic: 24h volume is 7235.4x aggregate liquidity (> 25x); thin liquidity: 100% of volume comes from pools with < $5000 liquidity; concentration: one pool carries 100% of observed volume; 2 pool(s) had no 24h volume figure and contributed 0 |
| 21 | PWO | `0x78efb694fe7707ee711380e849890e2bcc64d64d` | $244,952 | $27,869 | 1.4 d | 2 | no | EXCLUDED: oldest observed pool is 1.4 days old (< 7); concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "PWO" — identify by address only; 1 pool(s) had no 24h volume figure and contributed 0 |
| 22 | INKAT | `0x83018ce7a8549bb7a4fa80e9acaafd282e4693fa` | $222,271 | $12,498 | 0.5 d | 2 | no | EXCLUDED: oldest observed pool is 0.5 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "INKAT" — identify by address only; 1 pool(s) had no 24h volume figure and contributed 0 |
| 23 | WSTRAT | `0x93bee34ba77eae7fec44c12d22691a3a3fb1f3b6` | $209,886 | $44,954 | 0.0 d | 2 | no | EXCLUDED: oldest observed pool is 0.0 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "WSTRAT" — identify by address only; 1 pool(s) had no 24h volume figure and contributed 0 |
| 24 | GM | `0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc` | $197,973 | $485,019 | 98 d | 4 | yes | recency: 52% of volume comes from pools younger than 7 days |
| 25 | wSPCXx | `0x8e2eed8b8b5e13ea7bf38e50d7821d2c57309072` | $188,179 | $267,360 | 123 d | 5 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference) |
| 26 | INKAT | `0x2478725cd920133ab3d52c81c3143a4353877c68` | $157,795 | $100,200 | 5.2 d | 9 | no | EXCLUDED: oldest observed pool is 5.2 days old (< 7); concentration: one pool carries 95% of observed volume; symbol collision: 2 distinct contracts in this universe present as "INKAT" — identify by address only |
| 27 | QUOTRON | `0xfe858a0dd13db45cc11e89902b44e139865e2012` | $149,994 | $274,653 | 36 d | 1 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token |
| 28 | SQUID | `0xd2041d0186daa6d7f0452b53e2b0fc4f3daaa857` | $138,561 | $13,510 | 1.3 d | 5 | no | EXCLUDED: oldest observed pool is 1.3 days old (< 7); concentration: one pool carries 100% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 29 | BERT | `0x62c99fac20b33b5423fdf9226179e973a8353e36` | $125,535 | $62,766 | 505 d | 9 | yes | 3 pool(s) had no 24h volume figure and contributed 0 |
| 30 | wQQQx | `0x4c1ae29c159838fc1b224636e28e086eb69101f7` | $116,110 | $517,655 | 77 d | 1 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token |
| 31 | OCTO | `0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f` | $105,246 | $40,083 | 94 d | 8 | yes | concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "OCTO" — identify by address only; 4 pool(s) had no 24h volume figure and contributed 0 |
| 32 | PRINK | `0x2e95c65e87b4d1dbc48ab0f640f043e3791c1886` | $95,995 | $11,110 | 0.4 d | 3 | no | EXCLUDED: oldest observed pool is 0.4 days old (< 7); concentration: one pool carries 100% of observed volume; 2 pool(s) had no 24h volume figure and contributed 0 |
| 33 | KRAKT | `0xebadb0ec09651afc67db9038393fc7d3fcba9668` | $92,862 | $101,162 | 7.0 d | 6 | yes | concentration: one pool carries 96% of observed volume; 1 pool(s) had no 24h volume figure and contributed 0 |
| 34 | EQUI | `0xf257a83124d3c874900b1d55f5a0a06b65986b68` | $92,661 | $27,611 | 0.4 d | 2 | no | EXCLUDED: oldest observed pool is 0.4 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: one pool carries 100% of observed volume; symbol collision: 2 distinct contracts in this universe present as "EQUI" — identify by address only; 1 pool(s) had no 24h volume figure and contributed 0 |
| 35 | CALAMARI | `0x9ea7eecd0cddcdd0d287cd37f6c6ad6e320d9c9d` | $89,425 | $18,401 | 58 d | 1 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token; symbol collision: 2 distinct contracts in this universe present as "CALAMARI" — identify by address only |
| 36 | ANITA | `0x0606fc632ee812ba970af72f8489baaa443c4b98` | $87,588 | $133,645 | 536 d | 13 | yes | concentration: one pool carries 93% of observed volume; 4 pool(s) had no 24h volume figure and contributed 0 |
| 37 | INKCHAN | `0x32247faf039069b5dddf15100d6a5957a01657b8` | $81,761 | $19,761 | 1.8 d | 1 | no | EXCLUDED: oldest observed pool is 1.8 days old (< 7); EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token; symbol collision: 3 distinct contracts in this universe present as "INKCHAN" — identify by address only |
| 38 | wANTx | `0xabec6aeab037b77c09a2a99264f9c81a35b02649` | $80,323 | $166,740 | 34 d | 1 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token |
| 39 | wMSTRx | `0x30987adf0b11dc698438a99ba04ec3a1ab2c7eab` | $74,213 | $246,622 | 78 d | 1 | no | EXCLUDED: no identifiable provenance (no provider listing metadata and no operator reference); concentration: only one pool observed for this token |
| 40 | BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | $73,604 | $109,962 | 594 d | 6 | yes | concentration: one pool carries 99% of observed volume |

Full ranking (221 tokens) with per-pool detail is in the JSON report.

## Not ranked

- `0x0000000000000000000000000000000000000000` (ETH): native-asset placeholder, not an ERC-20 contract; pool volume touching it $8,662,783

## Pools behind the proposal

**USD₮0** `0x0200c29006150606b650577bbe7b6248f58470c1` — [explorer](https://explorer.inkonchain.com/token/0x0200c29006150606b650577bbe7b6248f58470c1) · [codex](https://scan.codex.io/ink/address/0x0200c29006150606b650577bbe7b6248f58470c1)
- `0x63469b9532e95c3a269d3070a31cf9f5c23204e7` aero-slipstream-ink · quote · geckoterminal · vol $4,396,585 · liq $205,230 · age 63 d
- `0xa7b947ffe3b14e71be2c60e316ea315a24ccc73c` aero-slipstream-ink · quote · geckoterminal · vol $3,306,951 · liq $107,893 · age 63 d
- `0xbeb76cc0…8430c6` uniswap-v4-ink · quote · geckoterminal · vol $1,144,729 · liq $1,199,240 · age 80 d
- `0xfff506f6…bd1805` uniswap-v4-ink · quote · geckoterminal · vol $794,361 · liq $65,231 · age 99 d
- `0x2c73736a…07957f` uniswap-v4-ink · quote · geckoterminal · vol $488,701 · liq $1,132,550 · age 80 d
- `0xf3c750ea813ee9e71f801d68a668fcf9f980f5f4` aero-slipstream-ink · quote · geckoterminal · vol $414,137 · liq $196,739 · age 63 d
- … 35 more in JSON

**WETH** `0x4200000000000000000000000000000000000006` — [explorer](https://explorer.inkonchain.com/token/0x4200000000000000000000000000000000000006) · [codex](https://scan.codex.io/ink/address/0x4200000000000000000000000000000000000006)
- `0x63469b9532e95c3a269d3070a31cf9f5c23204e7` aero-slipstream-ink · base · geckoterminal · vol $4,396,585 · liq $205,230 · age 63 d
- `0xbeb76cc0…8430c6` uniswap-v4-ink · base · geckoterminal · vol $1,144,729 · liq $1,199,240 · age 80 d
- `0x5697efeb…1b5ed3` uniswap-v4-ink · quote · geckoterminal · vol $911,749 · liq $586,693 · age 80 d
- `0x73e9f7eca69d7f2f93477757c4a8f34b8f088d0c` aero-slipstream-ink · quote · geckoterminal · vol $478,054 · liq $31,442 · age 63 d
- `0x63a8a790…094bce` uniswap-v4-ink · quote · geckoterminal · vol $446,001 · liq $287,499 · age 72 d
- `0x65b19904…7aa494` uniswap-v4-ink · quote · geckoterminal · vol $317,841 · liq n/a · age 0.4 d
- … 62 more in JSON

**USDC** `0x2d270e6886d130d724215a266106e6832161eaed` — [explorer](https://explorer.inkonchain.com/token/0x2d270e6886d130d724215a266106e6832161eaed) · [codex](https://scan.codex.io/ink/address/0x2d270e6886d130d724215a266106e6832161eaed)
- `0xa7b947ffe3b14e71be2c60e316ea315a24ccc73c` aero-slipstream-ink · base · geckoterminal · vol $3,306,951 · liq $107,893 · age 63 d
- `0xfff506f6…bd1805` uniswap-v4-ink · base · geckoterminal · vol $794,361 · liq $65,231 · age 99 d
- `0x92775802…4676c1` uniswap-v4-ink · quote · geckoterminal · vol $620,453 · liq $787,146 · age 80 d
- `0xf58608d5…07eb06` uniswap-v4-ink · quote · geckoterminal · vol $330,119 · liq $62,137 · age 86 d
- `0xdeb0e93e…348200` uniswap-v4-ink · quote · geckoterminal · vol $293,764 · liq $192,062 · age 104 d
- `0xa440c7fd…f8350a` uniswap-v4-ink · quote · geckoterminal · vol $239,144 · liq $172,434 · age 80 d
- … 90 more in JSON

**kBTC** `0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98` — [explorer](https://explorer.inkonchain.com/token/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98) · [codex](https://scan.codex.io/ink/address/0x73e0c0d45e048d25fc26fa3159b0aa04bfa4db98)
- `0x5697efeb…1b5ed3` uniswap-v4-ink · base · geckoterminal · vol $911,749 · liq $586,693 · age 80 d
- `0x92775802…4676c1` uniswap-v4-ink · base · geckoterminal · vol $620,453 · liq $787,146 · age 80 d
- `0x2c73736a…07957f` uniswap-v4-ink · base · geckoterminal · vol $488,701 · liq $1,132,550 · age 80 d
- `0x73e9f7eca69d7f2f93477757c4a8f34b8f088d0c` aero-slipstream-ink · base · geckoterminal · vol $478,054 · liq $31,442 · age 63 d
- `0xf3c750ea813ee9e71f801d68a668fcf9f980f5f4` aero-slipstream-ink · base · geckoterminal · vol $414,137 · liq $196,739 · age 63 d
- `0x9d4445e5…b5b092` uniswap · quote · dexscreener · vol $34,078 · liq $12,276 · age 1.5 d
- … 25 more in JSON

**USDG** `0xe343167631d89b6ffc58b88d6b7fb0228795491d` — [explorer](https://explorer.inkonchain.com/token/0xe343167631d89b6ffc58b88d6b7fb0228795491d) · [codex](https://scan.codex.io/ink/address/0xe343167631d89b6ffc58b88d6b7fb0228795491d)
- `0xf58608d5…07eb06` uniswap-v4-ink · base · geckoterminal · vol $330,119 · liq $62,137 · age 86 d
- `0x06fb000fe9c6505eb3b2cdf52445d8c7d5690f47` reservoir-v3-ink · quote · geckoterminal · vol $253,139 · liq $59,962 · age 123 d
- `0x329bbd02…004c62` uniswap · quote · dexscreener · vol $127,286 · liq $522,311 · age 80 d
- `0x3070bc6d…2f2442` uniswap · quote · dexscreener · vol $116,110 · liq $517,655 · age 77 d
- `0xb7bc626637dc18113c3031d9578791e1bfa9c1d6` aero-slipstream-ink · base · geckoterminal · vol $87,878 · liq $9,168 · age 63 d
- `0x31826a86cd62c6fa12a0a8441ec4c8bcfee8a453` velodrome-finance-slipstream-ink · base · geckoterminal · vol $67,840 · liq $28,620 · age 580 d
- … 25 more in JSON

**wSPYx** `0xe7e553cd128f0011777323a0b44a7b96ea1cb540` — [explorer](https://explorer.inkonchain.com/token/0xe7e553cd128f0011777323a0b44a7b96ea1cb540) · [codex](https://scan.codex.io/ink/address/0xe7e553cd128f0011777323a0b44a7b96ea1cb540)
- `0x06fb000fe9c6505eb3b2cdf52445d8c7d5690f47` reservoir-v3-ink · base · geckoterminal · vol $253,139 · liq $59,962 · age 123 d
- `0xab844d6a…d96834` uniswap · quote · dexscreener · vol $186,257 · liq $198,253 · age 78 d
- `0x65e3c7aa…802cd3` uniswap · quote · dexscreener · vol $136,024 · liq $201,350 · age 78 d
- `0x329bbd02…004c62` uniswap · base · dexscreener · vol $127,286 · liq $522,311 · age 80 d
- `0x2640d292…7074ee` uniswap · quote · dexscreener · vol $80,323 · liq $166,740 · age 34 d
- `0x0754e0ca…1519dc` uniswap · quote · dexscreener · vol $74,213 · liq $246,622 · age 78 d
- … 12 more in JSON

**HKT** `0xcf010ba185fd6ee6027b141e2c32614d673f8258` — [explorer](https://explorer.inkonchain.com/token/0xcf010ba185fd6ee6027b141e2c32614d673f8258) · [codex](https://scan.codex.io/ink/address/0xcf010ba185fd6ee6027b141e2c32614d673f8258)
- `0xdc2f8c6d…b3ad59` uniswap-v4-ink · base · geckoterminal · vol $607,681 · liq $272,626 · age 93 d
- `0x5a660713…d94cd3` uniswap · quote · dexscreener · vol $11,964 · liq $32,471 · age 3.3 d
- `0xf3722a29…4eb726` uniswap-v4-ink · quote · geckoterminal · vol $6,643 · liq $2,578 · age 0.1 d
- `0xf0b0751f…16dbed` uniswap-v4-ink · base · geckoterminal · vol $4,402 · liq $3,849 · age 0.0 d
- `0xd8dde755…af5646` uniswap · quote · dexscreener · vol $3,098 · liq $25,794 · age 3.1 d
- `0x83c74a8c…6e9065` uniswap · quote · dexscreener · vol $3,023 · liq $43,229 · age 4.4 d
- … 26 more in JSON

**SENTRY** `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` — [explorer](https://explorer.inkonchain.com/token/0x33fff28d963ecd1af7bfcffd271b688a137d46b8) · [codex](https://scan.codex.io/ink/address/0x33fff28d963ecd1af7bfcffd271b688a137d46b8)
- `0x646984d7…8994af` calamari · base · geckoterminal · vol $253,537 · liq $121,726 · age 1.2 d
- `0xb1fe633983660875b96b7e890674544cca05b886` uniswap · base · dexscreener · vol $212,828 · liq $38,890 · age 0.8 d
- `0x0251d48e…6b5782` calamari · quote · dexscreener · vol $103,469 · liq $467,708 · age 0.5 d
- `0x229f8fdd…18c05b` uniswap-v4-ink · base · geckoterminal · vol $5,755 · liq $51 · age 1.0 d
- `0xb0119ed2…87c17a` uniswap · base · dexscreener · vol $5,499 · liq $29,407 · age 0.1 d
- `0x0540d722…81d5a1` uniswap · base · dexscreener · vol $757 · liq n/a · age 0.2 d
- … 11 more in JSON

**WIRED** `0xc7d264d906b488ef6660005af5450c979f58006c` — [explorer](https://explorer.inkonchain.com/token/0xc7d264d906b488ef6660005af5450c979f58006c) · [codex](https://scan.codex.io/ink/address/0xc7d264d906b488ef6660005af5450c979f58006c)
- `0x63a8a790…094bce` uniswap-v4-ink · base · geckoterminal · vol $446,001 · liq $287,499 · age 72 d
- `0x2c644b4e…6be9f5` uniswap · base · dexscreener · vol $1,390 · liq $1,236 · age 1.1 d
- `0x236e65e3…cfe5d5` uniswap · base · dexscreener · vol $1,138 · liq n/a · age 0.7 d
- `0x2aa7255e…ec32f8` uniswap · base · dexscreener · vol $887 · liq $2,540 · age 0.2 d
- `0x7f9f0093…5ce90d` uniswap · base · dexscreener · vol $39 · liq $22 · age 28 d
- `0x971c034c…2a86ca` uniswap · base · dexscreener · vol $26 · liq $61 · age 0.1 d
- … 7 more in JSON

**kHYPE** `0xad09cd20e513e4d8cb78036f77ab9afde8555929` — [explorer](https://explorer.inkonchain.com/token/0xad09cd20e513e4d8cb78036f77ab9afde8555929) · [codex](https://scan.codex.io/ink/address/0xad09cd20e513e4d8cb78036f77ab9afde8555929)
- `0xdeb0e93e…348200` uniswap-v4-ink · base · geckoterminal · vol $293,764 · liq $192,062 · age 104 d
- `0x55b5f9cb…b23783` uniswap · quote · dexscreener · vol $81,761 · liq $19,761 · age 1.8 d
- `0x2cbe192a…3e1f70` uniswap · quote · dexscreener · vol $2,278 · liq $5,111 · age 0.5 d
- `0x45b5654e…481264` uniswap · quote · dexscreener · vol $243 · liq $5,155 · age 0.4 d
- `0x4a70b4eb…388e4a` uniswap · quote · dexscreener · vol $27 · liq $5,123 · age 0.3 d
- `0x28f8ff14…a1efb6` uniswap · quote · dexscreener · vol $16 · liq $5,218 · age 1.8 d

**INKU** `0x48041f42f403dbb5def3da39f03f444fdf89c3b2` — [explorer](https://explorer.inkonchain.com/token/0x48041f42f403dbb5def3da39f03f444fdf89c3b2) · [codex](https://scan.codex.io/ink/address/0x48041f42f403dbb5def3da39f03f444fdf89c3b2)
- `0x677d2a30…5a423b` uniswap-v4-ink · base · geckoterminal · vol $364,084 · liq $99,321 · age 3.3 d
- `0x3d08179e…570188` uniswap · base · dexscreener · vol $4 · liq $38 · age 3.3 d

**GM** `0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc` — [explorer](https://explorer.inkonchain.com/token/0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc) · [codex](https://scan.codex.io/ink/address/0x1d6a5f9e7f00f89b764262a776fcf27159a6a0cc)
- `0x0251d48e…6b5782` calamari · base · dexscreener · vol $103,469 · liq $467,708 · age 0.5 d
- `0x62e1beee…5c0a46` calamari · quote · geckoterminal · vol $75,230 · liq n/a · age 98 d
- `0x3f1c8ad1…d39034` calamari · base · dexscreener · vol $19,253 · liq $17,311 · age 97 d
- `0x77a21bc21c73e2b38b075cb30c6e803610b999c4` uniswap · base · dexscreener · vol $21 · liq $0 · age 0.5 d

**INKAT** `0x2478725cd920133ab3d52c81c3143a4353877c68` — [explorer](https://explorer.inkonchain.com/token/0x2478725cd920133ab3d52c81c3143a4353877c68) · [codex](https://scan.codex.io/ink/address/0x2478725cd920133ab3d52c81c3143a4353877c68)
- `0x74eef6a5…0d659a` uniswap · base · dexscreener · vol $149,339 · liq $94,133 · age 5.2 d
- `0x62b4bba6…b22d7a` uniswap-v4-ink · base · geckoterminal · vol $4,269 · liq $3,119 · age 0.9 d
- `0x2affae79…18a9be` uniswap-v4-ink · base · geckoterminal · vol $3,271 · liq $801 · age 2.0 d
- `0xa06992fd…9e215f` uniswap · base · dexscreener · vol $373 · liq n/a · age 1.0 d
- `0x183bcd0f…bc31a7` uniswap · base · dexscreener · vol $266 · liq $1,499 · age 0.0 d
- `0x6f414f31…fc280d` uniswap · base · dexscreener · vol $135 · liq n/a · age 0.1 d
- … 3 more in JSON

**BERT** `0x62c99fac20b33b5423fdf9226179e973a8353e36` — [explorer](https://explorer.inkonchain.com/token/0x62c99fac20b33b5423fdf9226179e973a8353e36) · [codex](https://scan.codex.io/ink/address/0x62c99fac20b33b5423fdf9226179e973a8353e36)
- `0xbe5f0cdf57fc2f9186a3187e59dedb1b7a02476b` inkyswap · base · geckoterminal · vol $94,909 · liq $50,482 · age 505 d
- `0xa5663e05d7f2d01aebbc1c097b6e8930f481f951` reservoir-v3-ink · base · geckoterminal · vol $29,899 · liq $12,234 · age 3.2 d
- `0x5ad7ac2c…e7b88e` uniswap · base · dexscreener · vol $716 · liq n/a · age 1.2 d
- `0x43bc75e2…b6ff2f` uniswap · base · dexscreener · vol $8 · liq $38 · age 101 d
- `0xe2d4c56c…68cb27` uniswap · base · dexscreener · vol $2 · liq $12 · age 3.4 d
- `0x12c17b64…dc42ad` uniswap · base · dexscreener · vol $0 · liq $1 · age 172 d
- … 3 more in JSON

**OCTO** `0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f` — [explorer](https://explorer.inkonchain.com/token/0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f) · [codex](https://scan.codex.io/ink/address/0x3cb52df6c7e75943f00f413f768c8a7c5875bf3f)
- `0x235d0cfd…560754` uniswap-v4-ink · base · geckoterminal · vol $104,945 · liq $39,940 · age 94 d
- `0xaa61cdf7…2e1dc5` uniswap · base · dexscreener · vol $278 · liq $48 · age 16 d
- `0x1381016b…43f756` uniswap · base · dexscreener · vol $22 · liq $41 · age 93 d
- `0x30be6ec9…9fca37` uniswap · base · dexscreener · vol $0 · liq $1 · age 92 d
- `0x5656f780…d7d4dc` uniswap · base · dexscreener · vol n/a · liq $46 · age 0.7 d
- `0x57cbae51…205e92` uniswap · base · dexscreener · vol n/a · liq n/a · age 0.7 d
- … 2 more in JSON

**KRAKT** `0xebadb0ec09651afc67db9038393fc7d3fcba9668` — [explorer](https://explorer.inkonchain.com/token/0xebadb0ec09651afc67db9038393fc7d3fcba9668) · [codex](https://scan.codex.io/ink/address/0xebadb0ec09651afc67db9038393fc7d3fcba9668)
- `0x73c562ba…4a8274` uniswap-v4-ink · base · geckoterminal · vol $89,051 · liq $49,294 · age 7.0 d
- `0x6459acfb…1cba81` uniswap · base · dexscreener · vol $2,097 · liq $490 · age 1.1 d
- `0xc4273165…de0901` uniswap · base · dexscreener · vol $1,614 · liq $1,203 · age 2.9 d
- `0x16141db7…ca6020` uniswap · quote · dexscreener · vol $62 · liq $44,681 · age 1.7 d
- `0xa5802b08…b0a924` uniswap · quote · dexscreener · vol $38 · liq $5,493 · age 4.6 d
- `0x35a01277…1edaa4` uniswap · base · dexscreener · vol n/a · liq $0 · age 0.0 d

**ANITA** `0x0606fc632ee812ba970af72f8489baaa443c4b98` — [explorer](https://explorer.inkonchain.com/token/0x0606fc632ee812ba970af72f8489baaa443c4b98) · [codex](https://scan.codex.io/ink/address/0x0606fc632ee812ba970af72f8489baaa443c4b98)
- `0x716ddc8df376488660e85eefda8df74f447c453a` inkyswap · base · geckoterminal · vol $81,680 · liq $127,337 · age 536 d
- `0x264e85c174e3db83a61c626a56112a8c3bc312fe` velodrome · base · dexscreener · vol $2,049 · liq $973 · age n/a
- `0x3f74efcb…585a15` uniswap · base · dexscreener · vol $1,583 · liq $640 · age 2.1 d
- `0x022fbb90…4fbc52` uniswap · quote · dexscreener · vol $1,199 · liq $3,463 · age 2.6 d
- `0xfe9186aa…f82348` uniswap · base · dexscreener · vol $878 · liq $1,199 · age 2.9 d
- `0x9e776a4d…6c0912` uniswap · base · dexscreener · vol $196 · liq n/a · age 2.9 d
- … 7 more in JSON

**BEAST** `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` — [explorer](https://explorer.inkonchain.com/token/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a) · [codex](https://scan.codex.io/ink/address/0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a)
- `0xd3230d19e1f2b9ea8b54cb8e16edc58b89fd004e` inkyswap · base · geckoterminal · vol $72,917 · liq $108,884 · age 594 d
- `0x90f64c86…9a8d65` uniswap · base · dexscreener · vol $457 · liq $871 · age 2.7 d
- `0xf132fbbd83d66e374b495036ff6719ad78045a64` uniswap · base · dexscreener · vol $135 · liq $149 · age 103 d
- `0xff5ec5d1…d69394` uniswap · base · dexscreener · vol $72 · liq n/a · age 2.9 d
- `0x8e1ffad6…80004b` uniswap · base · dexscreener · vol $24 · liq $56 · age 173 d
- `0xf1875468301e8a59a45a8560ed3c40b2abd4eb90` velodrome · base · dexscreener · vol $0 · liq $2 · age n/a

**LEWT** `0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38` — [explorer](https://explorer.inkonchain.com/token/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38) · [codex](https://scan.codex.io/ink/address/0xfa86d16e2158b0c4d4c9ea04cec093cf9477cd38)
- `0x0608489e…17ce8d` uniswap-v4-ink · base · geckoterminal · vol $31,545 · liq $34,970 · age 9.4 d
- `0xe9c1e844…7f6fc8` uniswap · base · dexscreener · vol $153 · liq $203 · age 5.9 d
- `0xc38806d2…4bf1d9` uniswap · base · dexscreener · vol $0 · liq $1 · age 3.9 d

**PURPLE** `0xd642b49d10cc6e1bc1c6945725667c35e0875f22` — [explorer](https://explorer.inkonchain.com/token/0xd642b49d10cc6e1bc1c6945725667c35e0875f22) · [codex](https://scan.codex.io/ink/address/0xd642b49d10cc6e1bc1c6945725667c35e0875f22)
- `0x05407d2bcef84ebaedd54dba1c0a868e1686caa7` inkyswap · base · geckoterminal · vol $29,240 · liq $31,232 · age 703 d
- `0x66bbba2705b84d644a933496201405caf49ccd55` uniswap · base · dexscreener · vol $17 · liq $16 · age 701 d
- `0xdaccc280…0e9a40` uniswap · base · dexscreener · vol $9 · liq $111 · age 3.4 d
- `0x93faae28…b17a6e` uniswap · base · dexscreener · vol $9 · liq $22 · age 3.4 d
- `0xa6f5de8abb0681504f2650022187cbb2607a8ea7` inkyswap · base · dexscreener · vol $2 · liq $4 · age 673 d
- `0xc615f41a91894f49f613d5010d2a6dad505326a8` squidswap · base · dexscreener · vol $1 · liq $2 · age 703 d
- … 6 more in JSON

## Disclaimers

- This report is a proposal for operator review. Nothing is rotated, substituted or reweighted automatically.
- The review filters do not establish that any token is safe, legitimate or endorsed.
- Rankings describe one observation window of a sampled set of pools, not a permanent top ten.
- All market figures are copied from the named providers; none are estimated or invented.
