# InkSpin prize pool

The pool replaced the fixed capsule editions on 25 December 2026, after edition 3 was locked by a
missed randomness reveal (see [RANDOMNESS.md](RANDOMNESS.md)). The model follows Robacha's: pay ETH,
spin 1, 3 or 5 times in one transaction, fixed published odds, a restockable pool, refunds when
randomness is missed.

## Contracts

- `contracts/src/InkSpinPool.sol`: prize table (token, amount, weight, tier), price in ETH, spins,
  settlement, refunds, revenue, restocking. Unaudited.
- `contracts/src/InkSpinRandom.sol`: commit-reveal randomness with one commitment per request, so a
  missed reveal blocks only that request. Reveal window 7,200 blocks (about 2 hours on Ink), inside
  the 8,191-block EIP-2935 history window. After the window, anyone can report the miss: the request
  fails, the player is refunded in full, and a penalty is paid from the operator's bond.

Key rules, all enforced on chain:

- Odds are `weight / totalWeight` per pull and can only change when no spin is in flight.
- A spin is accepted only if every prize token covers its largest prize for every pull in flight
  plus the new ones. So a 5-spin needs at least 5 of each prize in stock.
- The spin's ETH is escrowed until it settles (revenue) or is refunded. The owner can withdraw only
  recognised revenue, and only prize tokens above what pulls in flight need.

## Server

One server key (`INKSPIN_REVEALER_KEY` or `INKSPIN_ELIGIBILITY_SIGNER_KEY`) signs spin permissions
after the country check, publishes commitments, and runs the keeper. Seeds are derived from
`INKSPIN_ENTROPY_SECRET` (`src/lib/server/seeds.ts`).

- `GET /api/pool/authorize`: five-minute, one-use spin permission.
- `POST /api/pool/keeper`: one keeper pass (commit if low, reveal, settle, refund). Players' pages
  call it after each spin; `.github/workflows/reveal.yml` calls it every 5 minutes.
- `GET /api/pool/deployment`, `/api/pool/server`, `/api/pool/plan`, `/api/pool/price`.

The site reads everything with plain contract calls, never `eth_getLogs` (Ink's RPC caps log
ranges at 1,000 blocks; that cap is what hid edition 3's pending draw).

## Launching

1. `/operator` → Deploy pool (four signatures: randomness contract, pool, link, bond).
2. Publish the record: `deployments/ink-pool.json` (download it from the console, or build it from
   the pool address), commit, deploy the site.
3. `/operator` → Publish this table (priced from live KyberSwap quotes, ≈ 77% return to players).
4. Quote & buy each token, then Send to pool. Choose how many spins at once to stock for.
5. The keeper publishes commitments on its first pass; spins open.

Rehearse first on a fork: `anvil --fork-url https://rpc-gel.inkonchain.com --port 8548`, then
`npm run pool:rehearse -- --stock 3`. On 25 December 2026 at ETH ≈ $1,608 and $1 spins: stock for
3 spins at once ≈ $18 including a recoverable $2.40 bond; for 5 at once ≈ $30.

## Local

`npm run chain:up` seeds a local pool (`deployments/local-pool.json`). Run the site with
`NEXT_PUBLIC_ENABLE_LOCAL_CHAIN=1 NEXT_PUBLIC_DEFAULT_MODE=local NEXT_PUBLIC_LOCAL_RPC=<rpc>`.
Tests: `npx vitest run tests/integration/pool-local.test.ts`, `npx playwright test e2e/pool.spec.ts`.
