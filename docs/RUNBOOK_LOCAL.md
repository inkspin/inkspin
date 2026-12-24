# Runbook: local chain (Anvil, chain 31337)

Everything here uses disposable Anvil test keys and mock tokens. No real value.

1. Install once: `npm install`, `npm run contracts:install`, `npm run contracts:build`.
2. `.env.local`: `NEXT_PUBLIC_ENABLE_LOCAL_CHAIN=1`.
3. `npm run chain:up` — starts Anvil if nothing answers on the RPC, deploys 14 mock tokens, the
   InkSpinEntropy commit-reveal randomness contract and the machine; funds every slot exactly; gives test players
   200 mock USDC; opens the edition; writes `deployments/local.json`; then runs the randomness revealer.
   - Different port: `INKSPIN_LOCAL_RPC=http://127.0.0.1:8546 npm run chain:up`.
   - Slower randomness: `INKSPIN_PROVIDER_DELAY_MS=8000`.
4. `npm run dev`, open http://localhost:3000.
5. Wallet → **Local chain** → **Connect InkSpin Local Test Wallet** (accounts #1–#7 are eligible,
   30 draws each).
6. **Spin · $5**: approve the exact 5 mUSDC, approve the request. Status shows
   "Draw accepted. Waiting for the randomness provider." The revealer pins the next block hash, reveals and finalizes within a couple of seconds.
7. **Open capsule**, then **Claim**. Check the receipt and **Verify draw**.
8. CLI check: `npm run verify:draw -- --draw 1` and `npm run funding:preview`.

## Simulating failures
- **Rejected request:** press Reject in the test wallet prompt. Nothing is consumed.
- **Wrong network:** Wallet → "Simulate wrong network", then "Switch network".
- **Provider timeout:** stop the bot, run `INKSPIN_PROVIDER_PAUSED=1 npm run chain:provider`,
  seed with `INKSPIN_REQUEST_TIMEOUT=60`, spin, wait a minute: the UI offers
  "Flag the overdue request" and new draws halt. Restart the bot normally: the late word is
  accepted, the draw settles and the halt clears.
- **Chain restarted:** the app reports a bytecode mismatch. Re-run `npm run chain:up`, reload.

## Tests
`npm run test:integration` and `npx playwright test e2e/local.spec.ts` (both need step 3 running).
