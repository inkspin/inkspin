# Decision log

| # | Decision | Why |
| --- | --- | --- |
| 1 | npm, not pnpm | Neither pnpm nor corepack was installed; npm with `package-lock.json` is the existing tool. |
| 2 | Next.js 16 App Router, React 19, Tailwind 4, TypeScript 5 strict | Current stable set from `create-next-app`. `cacheComponents` left off: every page is a static shell with client state. |
| 3 | No Motion library | CSS keyframes, the Web Animations API and one rAF loop cover every animation; removing it keeps the play-money mode bundle small. |
| 4 | wagmi core actions (no React hooks/provider), no TanStack Query in the bundle | Wallet code is loaded only when a chain mode is selected, so the machine opens without it. |
| 5 | WalletConnect not bundled | Needs a real project ID and an extra dependency. Injected wallets via EIP-6963 are supported. |
| 6 | Built-in "Local Test Wallet" (EIP-1193 + EIP-6963), chain 31337 only | Lets the full wallet flow be played and tested with no extension. Uses Anvil's public keys; refuses any other chain. |
| 7 | One machine contract per edition, constructor-configured, no proxy | Smallest surface. Nothing about an edition can change after deploy. |
| 8 | Unbiased range conversion by rejection + rehash | `while (word < 2^256 mod n) word = keccak256(word); index = word % n`. Exact, cheap, identical in TypeScript and Solidity (shared vectors). |
| 9 | One in-flight draw per machine | Every accepted player gets exactly the odds shown. Costs throughput; the UI says "Draw in progress". |
| 10 | EIP-712 one-use eligibility authorization | Binds wallet, chain, contract, edition, nonce and expiry; carries no prize input. |
| 11 | No refund/cancel/reroll on a stalled request | A refund path would let a provider (or a colluding player) abort bad outcomes. A stall halts new draws and is handled by an incident policy instead. |
| 12 | **Paid entry ($5/spin) added at the founder's instruction** (reverses the original free-only brief) | Fee is pulled inside `requestDraw` with an exact approval, escrowed until settlement, then becomes treasurer-withdrawable revenue. Free mode still works with price 0. |
| 13 | "Don't lose money" = strict per-capsule cost cap, enforced by the activation gate | Only rule that holds for every draw order and without a sell-out. The edition-level budget and worst-case exposure are shown as well. |
| 14 | Play money uses $1,000 of play money, $5 per spin | Mirrors the paid loop with no real value. Exactly enough for all 200 capsules. |
| 15 | Play money randomness: Web Crypto + rejection sampling | No forced outcomes, no query-string overrides anywhere in the UI. Tests inject a picker at the store boundary only. |
| 16 | Stamps are crops of one 7 × 2 panorama, drawn as code | Fully local, deterministic, no external art API, and every stamp really is a piece of the picture. |
| 17 | CSP allows `'unsafe-inline'` scripts | Next.js inlines bootstrap scripts; a nonce policy would force dynamic rendering. Documented in the threat model. |
| 18 | Mainnet "verified" requires an issuer/project reference, not just metadata | Ten community tokens stay `unverified` until the operator supplies references. |
| 19 | Local chain tooling defaults to port 8545 but honours `INKSPIN_LOCAL_RPC` | Development here used 8546 because another Anvil was already on 8545. |
| 20 | **In-house commit-reveal randomness (`InkSpinEntropy`)** at the founder's instruction, instead of a third-party VRF | Operator hash chain + hash of the block after the request. Verifiable by anyone; operator can withhold but not choose. No fallback without the block hash, no reroll. Unaudited. |
| 21 | Ten community slots replaced with the top ten from dexscreener.com/ink (Trending, captured 2026-12-24, block 64,588,912) | Founder's instruction. Snapshot only; slots never rotate automatically. Several of the ten are days or hours old. |
| 22 | "Demo" wording removed; the simulated mode is labelled "Play money · No real tokens" | Founder's instruction. The label stays explicit that nothing real is paid or won there. |
| 23 | Play-money quantities sized to roughly $4 per capsule at captured prices; USDC/USDT0 capsules cut from 5 to 4 units | Keeps every priced capsule under the $5 entry price less a 10% margin. WETH and kBTC amounts are still unpriced. |
| 24 | Production eligibility endpoint (`/api/authorization`) is allowlist + country based | The brief's "finite preauthorised list". It refuses on mainnet unless permitted countries are configured. It is not KYC. |
| 25 | Edition cut to five tokens (HKT, SENTRY, BEAST, WIRED, QUOTRON) at the founder's instruction; the four majors removed as prizes | "Start small." 200 capsules split 60/60/45/25/10 (common, common, rare, epic, legendary) — a design choice that is easy to change in `src/domain/manifest.ts`. USDC stays as the entry-fee token only. The Inkbook picture is now five pieces in one row. |
| 26 | Launch re-planned as a 10-capsule starter edition for a $50 total budget (founder's instruction); later editions are funded from revenue | The 200-capsule machine deployed earlier needs about $800 of stock and is left unused in Draft. Prizes stay fully prefunded: a contract that paid winners out of later players' fees could strand a winner. `npm run edition:plan` sizes each edition from live prices. |
