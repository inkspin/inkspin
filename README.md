# InkSpin

**Live site (play money, no real tokens):** https://inkspin.vercel.app
Pushes to `main` deploy automatically.

A playable capsule machine for discovering tokens on Ink. **First Press · 001**: 5 tokens (HKT, SENTRY, BEAST, WIRED, QUOTRON),
200 capsules, one Inkbook. Each spin costs $5.

- **Play money (default):** play-money $5 spins, stored in the browser. No wallet, no RPC, no keys.
- **Local chain:** Anvil + mock tokens + the real machine contract + a built-in test wallet.
- **Ink Sepolia / Ink mainnet:** prepared, **not deployed and not active**. Paid spins for
  chance-based prizes are regulated gambling in many places; see `docs/RUNBOOK_MAINNET.md`.

Unaudited software. Nothing here is live on any public network. See `docs/STATUS.md` for an
honest table of what is simulated, locally tested, externally verified and blocked.

## Start it

```bash
npm install
npm run dev
```

Open http://localhost:3000. That is everything the play-money mode needs.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` / `npm run build` / `npm start` | Next.js dev server, production build, production server |
| `npm run lint` · `npm run typecheck` | ESLint, `tsc --noEmit` |
| `npm run test:unit` | Vitest: domain math, play-money mode ledger, economics, activation gate, token pipeline |
| `npm run test:integration` | Vitest against a seeded local chain (skips itself if none is running) |
| `npm run test:e2e:install` then `npm run test:e2e` | Playwright browser tests (play-money mode always; local-chain tests skip without a chain) |
| `npm run contracts:install` · `contracts:build` · `contracts:test` | Foundry deps, build + ABI export, 129 tests |
| `npm run chain:up` | Start Anvil (if needed), seed First Press, run the randomness revealer |
| `npm run chain:start` · `chain:seed` · `chain:provider` | The same three steps separately |
| `npm run verify:draw -- --draw N` | Offline CLI verifier (replays events, recomputes the selection) |
| `npm run funding:preview -- --network local` | Required inventory, balances, shortfalls, revenue, fee budget |
| `npm run preflight -- --network ink` | Lists every reason activation is refused |
| `npm run tokens:refresh` · `tokens:verify` (`:offline` variants) | Read-only market ranking and token evidence reports in `reports/` |
| `npm run randomness:commit` · `randomness:reveal` | Generate the operator's hash-chain commitment (secret never printed); run the revealer |
| `npm run brand:build` | Regenerate logo SVGs, favicon, avatar and social card |

Node 22+ (developed on 24). Foundry for contracts and the local chain.

## Local chain walkthrough

```bash
cp .env.example .env.local        # then set NEXT_PUBLIC_ENABLE_LOCAL_CHAIN=1
npm run contracts:install && npm run contracts:build
npm run chain:up                # leave running
npm run dev                       # in a second terminal
```

In the app: **Wallet → Local chain → Connect InkSpin Local Test Wallet → Spin · $5**. Approve the
exact $5 (mock USDC) and the request, wait a second or two for the revealer, open the capsule, claim.
If port 8545 is taken: `INKSPIN_LOCAL_RPC=http://127.0.0.1:8546 npm run chain:up`.
Full steps: `docs/RUNBOOK_LOCAL.md`.

## Layout

```
src/domain      manifest, inventory + odds math, range conversion, replay, funding, economics
src/adapters    play money (IndexedDB ledger) and chain engines behind one small interface
src/machine     MachineStage (SVG + physics), CapsuleReveal
src/art         14-cell panorama, stamps, logo, Pip
src/components  pages and UI
src/lib/chain   networks, deployment manifest schema, generated ABIs, activation gate, test wallet
contracts       Foundry project (InkSpinMachine, mocks, tests, deploy script)
scripts         local chain tools, verifier, funding preview, preflight, token pipelines, brand
e2e · tests     Playwright and Vitest
docs            status, threat model, decisions, operations, runbooks, randomness, token pipeline
reports         dated token refresh and verification reports
```

## Hosting

Static-first Next.js app; deploys to Vercel with no environment variables for the play-money mode. No
secret is ever read by client code (`src/lib/env.ts` only reads `NEXT_PUBLIC_*`). Do not set
`NEXT_PUBLIC_ENABLE_LOCAL_CHAIN` on a public host.

## Docs

`docs/STATUS.md` · `docs/DECISIONS.md` · `docs/THREAT_MODEL.md` · `docs/OPERATIONS.md` ·
`docs/RUNBOOK_LOCAL.md` · `docs/RUNBOOK_SEPOLIA.md` · `docs/RUNBOOK_MAINNET.md` ·
`docs/FUNDING_WORKSHEET.md` · `docs/RANDOMNESS.md` · `docs/TOKEN_PIPELINE.md` · `contracts/README.md`

InkSpin is independent and not affiliated with or endorsed by Ink, Kraken or any token issuer.
