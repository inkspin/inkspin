# First Press · 001 funding worksheet (design seed)

Required inventory for a token = initial capsules × raw units per capsule. Bigint only.
These are the **play-money quantities** used in play-money and local mode: the founder's five
tokens (HKT, SENTRY, BEAST, WIRED, QUOTRON), sized to roughly $4 per capsule at the DEX Screener
prices shown on 2026-12-24. The entry fee is paid in USDC, which is no longer a prize. They are
not an approved campaign: every contract must pass `npm run tokens:verify` and your review.

| # | Token | Candidate contract (Ink 57073) | Decimals | Capsules | Units per capsule | Raw per capsule | Required units | Required raw |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | 18 | 60 | 650 | 650000000000000000000 | 39,000 | 39000000000000000000000 |
| 2 | SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | 18 | 60 | 750 | 750000000000000000000 | 45,000 | 45000000000000000000000 |
| 3 | BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | 18 | 45 | 1,750 | 1750000000000000000000 | 78,750 | 78750000000000000000000 |
| 4 | WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | 18 | 25 | 0.0006 | 600000000000000 | 0.015 | 15000000000000000 |
| 5 | QUOTRON | `0xfe858a0dd13db45cc11e89902b44e139865e2012` | 18 | 10 | 0.0011 | 1100000000000000 | 0.011 | 11000000000000000 |

Regenerate: `npx tsx scripts/funding-worksheet.ts`. Live balances and shortfalls for a
deployment: `npm run funding:preview -- --network <local|sepolia|ink>`. Editable draft with
JSON/CSV export: the /operator page.

## Paid entry: $5 per spin

- 200 capsules × $5 = **$1,000** revenue at sell-out (5 USDC, 6 decimals, raw `5000000` per spin).
- **Strict no-loss rule (the default gate):** every single capsule's prize must cost you at most
  $5 × (1 − margin). At a 10% margin that is **$4.50 per capsule**. When this holds you cannot be
  behind after any spin, in any order, even if the edition never sells out.
- These quantities were sized from one indicative price snapshot, and Until you enter a cost basis for all 5
  tokens on /operator, the result is "unknown", and unknown is never treated as zero. Expect to
  lower the units per capsule for any token whose capsule would cost more than the cap.
- Not covered by the rule: gas, randomness fees (budgeted separately in ETH via `fundFees`),
  falling market value of unsold stock, tax and licensing costs.
- Randomness budget: Pyth Entropy on Ink quoted about 0.00002 ETH per request when checked on
  2026-12-24 (see docs/RANDOMNESS.md); 200 requests ≈ 0.004 ETH plus headroom. Unverified for
  production use.
