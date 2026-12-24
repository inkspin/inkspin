# Operations guide

## Daily checks (any chain mode)
- `/operator`: status, capsules left, pending requests, alerts.
- `npm run funding:preview -- --network <n>`: every token must cover its protected liability;
  note escrowed fees, withdrawable revenue and the ETH fee budget.
- A pending draw older than the request timeout is an incident (below).

## Money flow (paid mode)
1. Player approves exactly the entry price and calls `requestDraw`. Fee → **escrow**.
2. On `finalize` the fee becomes **revenue**. Treasurer may `withdrawRevenue(to, amount)`.
3. Prizes: `remaining × amount` per token is protected while open; settled prizes are protected
   until claimed, forever. `withdrawSurplus` only ever releases balance above that.
4. After `closesAt` (or sell-out) with no pending request: anyone calls `close()`, treasurer
   calls `releaseInventory(token, to)` for undrawn stock.
The contract enforces collection and solvency. It does not know prices: profitability is the
cost-basis check on /operator (docs/FUNDING_WORKSHEET.md).

## Pausing
Pauser signs `pause()` (prepare the unsigned call on /operator). Stops new draws only. Claims,
finalization and revenue accounting continue. `unpause()` resumes.

## Incident: randomness request overdue
1. Signal: UI shows "overdue", or `pendingDrawId() != 0` past the draw's `deadline`.
2. Anyone calls `flagStalled(drawId)` → `halted = true`, `Stalled` + `Halted` events with the
   request ID. New draws are refused.
3. Contact the provider with the request ID. **Never** request a replacement word and never
   deploy a workaround that picks an outcome.
4. If the word arrives late it is accepted; call `finalize(drawId)`; the halt clears.
5. If it never arrives: the edition stays halted, `close()` is blocked, the player's fee stays in
   escrow and undrawn stock stays locked. Compensate the player off-chain under your published
   policy and announce the incident. All earlier claims remain payable throughout.
6. Record: draw ID, request ID, timestamps, provider correspondence, compensation.

## Incident: token frozen or balance deficient
- `deficientTokens()` non-empty → new draws are refused automatically. Top up with `fund`.
- A frozen/paused token makes `claim` revert; the claim is not consumed. Tell the player to
  retry later. A blacklisted winner cannot be paid; that amount stays locked.
- A freeze alone does not stop new draws: pause manually.

## Claim recovery (player cannot use the web app)
Claims are permissionless and pay only the bound winner:
```bash
cast call  <machine> "drawsOf(address)(uint256[])" <player> --rpc-url <rpc>
cast call  <machine> "getDraw(uint256)" <drawId> --rpc-url <rpc>      # status 3 = claimable
cast send  <machine> "claim(uint256)" <drawId> --rpc-url <rpc> --ledger
```
Works while paused, halted or closed. A failed claim can be retried.

## Verifying a draw
`npm run verify:draw -- --network <n> --draw <id>` or /verify. Both replay events and recompute
the slot; neither checks a provider proof.

## Keys
Never paste a private key into this repo, a shell history or an env file. Role holders are
multisigs; role transfer is two-step (`transferRole` then `acceptRole`). Rotate the eligibility
signer by deploying the next edition; it is immutable per edition.

## Token list upkeep
`npm run tokens:refresh` (proposal only, never rotates live slots) and `npm run tokens:verify`.
See docs/TOKEN_PIPELINE.md. An active edition's slots never change.
