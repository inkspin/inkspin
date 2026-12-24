# What is real, what is simulated, what is blocked

Checked on 2026-12-24. **On Ink mainnet (deployed by the founder, 2026-12-24): the live starter edition is machine `0x091e7820d7EDf4dea5a945d5889048D51f589d5F` with randomness `0xc01185Bb43c148E04cd67cfd7225c1c51dBd1733` (10 capsules, block 64,592,348), in Draft — unfunded and not open. An earlier 200-capsule machine `0xdb0240e80aF79Eb7a05CC35f9B554fa80e9a99f7` is unused.** "Locally tested" means the command was run on this machine and passed.
Nothing here has been independently audited.

| Area | Simulated | Locally tested | Externally verified | Blocked / not done |
| --- | --- | --- | --- | --- |
| Play-money mode (play-money $5 spins, IndexedDB ledger, Inkbook, exports) | Quantities, balances and prizes are simulated | 59 unit tests + 20 browser tests | n/a | — |
| Machine artwork, physics, reveal, sound | Hopper physics is decorative only | Screenshots at 390/768/1440 inspected | n/a | Night palette only spot-checked |
| Slot selection + range conversion | — | TypeScript ↔ Solidity shared vectors (200-draw run, 68 range cases) | n/a | — |
| Contracts (`InkSpinMachine`, paid entry, vault accounting, `InkSpinEntropy`) | Mock tokens | 129 Foundry tests incl. fuzz and invariants; mutation checks | **Not audited** | Independent review required |
| Local chain flow (approve $5 → request → pin → reveal → finalize → claim) | Test tokens, public test secret | 3 integration tests + 3 browser tests with exact balance deltas | n/a | — |
| Receipt verifier (/verify and CLI) | — | Reproduces local draws from events | n/a | Does not check any provider proof (by design; it says so) |
| Token identities (5 candidates chosen by the founder: HKT, SENTRY, BEAST, WIRED, QUOTRON) | Play money/local never touch them | `tokens:verify --fork` on 2026-12-24: code present and decimals match for all 5; automated transfer test passed for HKT, SENTRY, BEAST; WIRED and QUOTRON passed the real-holder re-test (`npm run tokens:retest`) | None matched to an issuer reference | All 5 need issuer references and your approval; QUOTRON has an owner and a pause function; WIRED is an upgradeable proxy with a supply under 200 |
| "Top Ink tokens" refresh | — | Live + offline runs, 71 tests | Data from GeckoTerminal + DEX Screener public APIs (sampled universe) | Proposal only; 3 seed tokens fail the 7-day history filter today |
| Randomness: in-house `InkSpinEntropy` commit-reveal | — | 22 Foundry tests + local chain end to end; proof re-checked by /verify and the CLI | **Not reviewed by anyone independent** | Fork test on Ink state, secret custody, revealer redundancy, stalled-draw compensation policy |
| Ink Sepolia mode | — | UI path exists, shows "no deployment" | — | No deployment, no provider |
| Ink mainnet paid mode | — | Activation gate refuses (12 blockers); 16 negative tests | — | Licence/legal basis, age + geo checks, provider, audit, token approvals, funding, your signature |
| Eligibility signing service | Local route signs for 7 test wallets | Local route tested; production route `/api/authorization` typechecks only | — | Needs your signer key, wallet list, permitted countries; it is not KYC |
| Legal pages | Drafts | — | — | Need a lawyer |
| WalletConnect | — | — | — | Not bundled |
| Operator page | Read-only, prepares unsigned calldata | Covered by overflow/browser smoke tests | — | No server-side operator auth (none needed: it has no privileged action) |
| Website | Play money only, no real tokens | Live site checked at phone and desktop sizes | https://inkspin.vercel.app, deployed from `main` | Paid spins switched off |
