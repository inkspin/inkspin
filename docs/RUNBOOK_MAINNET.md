# Runbook: Ink mainnet (chain 57073)

**Status: prepared, disabled, not deployed.** `npm run preflight -- --network ink` currently
refuses (see the list it prints). Read-only token discovery (odds, contracts, links) works today.

Paid spins for chance-based prizes are treated as gambling or a regulated prize competition in
many jurisdictions. Do not activate on the basis of this software alone.

## Founder decisions and evidence required (all of them)

1. **Legal basis.** Licence or written legal opinion per permitted jurisdiction; published terms;
   age verification and geo-blocking that the eligibility signer actually enforces;
   responsible-play policy; tax treatment.
2. **Randomness.** The in-house `InkSpinEntropy` contract is built and locally tested
   (docs/RANDOMNESS.md). Before real money it still needs an independent review, a fork test,
   a safe home for the secret, a second pin-only watchdog, and a published compensation policy
   for a stalled paid draw. The mock provider can never be used here.
3. **Independent contract review** of `contracts/src` at the exact commit you deploy.
4. **Tokens.** Five prize tokens: HKT, SENTRY, BEAST, WIRED, QUOTRON. All five pass a fork
   transfer test (WIRED and QUOTRON only via the real-holder re-test, `npm run tokens:retest`).
   None has an issuer reference and none is approved. QUOTRON has an owner who can pause it,
   WIRED is an upgradeable proxy with a supply under 200, and SENTRY's pair was a day old.
   Supply references, approve each row yourself, and repeat verification just before funding.
   The entry-fee token (native USDC) must be verified separately; it is no longer in the list.
5. **Economics.** On /operator enter a cost basis for all 5 tokens and size units per capsule
   until the strict no-loss rule holds (each capsule ≤ $5 less your margin).
6. **Keys.** Multisigs for configurator, pauser and treasurer; a dedicated KMS eligibility signer.
7. **Eligibility service.** Build and operate the production authorization endpoint (not included).

## Steps once every item above exists

0. `npm run randomness:commit -- --network ink --length 256` on the machine that will run the
   revealer. Copy the printed `chainHead` into the config. Back the secret file up offline.
1. `contracts/config/ink.json` (start from `contracts/config/example.entropy.json`): `"provider": "entropy"`, role addresses, `entryToken` = verified
   native USDC, `entryPrice` `"5000000"`, slots with exact base-unit amounts, `closesAt`.
2. Dry run: `cd contracts && INKSPIN_CONFIG=config/ink.json INKSPIN_MAINNET_PROVIDER_REVIEWED=true forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com` (no `--broadcast`).
3. You review and sign the deployment yourself (hardware wallet or multisig).
4. Verify source on the explorer. Record addresses, deployment block, runtime bytecode hashes,
   ABI version, campaign ID and config hash in `deployments/ink.json`.
5. `npm run funding:preview -- --network ink --unsigned` → review each unsigned `fund()`; you
   sign `approve` + `fund` per token, then `fundFees`.
6. Record attestations in `deployments/ink.activation.json` (keys: `providerVerifiedForInk`,
   `legal`, `eligibility`, `independentReviewReference`, `paidEntry`, `economics`).
7. `NEXT_PUBLIC_MAINNET_REWARDS=1 npm run preflight -- --network ink` must print no blockers.
8. Admin signs `bindConsumer(machine)` on the entropy contract. Start the revealer
   (`INKSPIN_NETWORK=ink INKSPIN_REVEALER_KEY=… npm run randomness:reveal`) and, on another
   machine, the watchdog (`INKSPIN_PIN_ONLY=1`). Publish `deployments/ink.eligible.json` and set
   `INKSPIN_ELIGIBILITY_SIGNER_KEY` and `INKSPIN_ALLOWED_COUNTRIES` on the host.
9. You sign `open()`. Only then set `NEXT_PUBLIC_MAINNET_REWARDS=1` on the host.

Edition settings are frozen at deploy. There is no function to change prizes, odds or price.
