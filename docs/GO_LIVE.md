# Go-live steps for Ink mainnet (your signatures only)

Prepared 2026-12-24. Nothing below has been run against Ink mainnet. The same deployment and
the funding of WIRED and QUOTRON were rehearsed on a local fork of Ink and succeeded
(deployment ≈ 7.6M gas, about 0.0001 ETH at that moment's gas price).

**You are deploying unaudited contracts with in-house randomness that take real money for a
chance-based prize. Read docs/RANDOMNESS.md, docs/THREAT_MODEL.md and docs/RUNBOOK_MAINNET.md
first. Opening the edition (step 6) is the point of no return for players' money.**

## 0. What you need
- A wallet with a little ETH on Ink for gas. Use a hardware wallet (`--ledger`) or a Foundry
  keystore you create yourself: `cast wallet import inkspin-deployer --interactive`
  (you type the key into your own terminal; never paste it into a chat, a file or an env var).
- Public addresses for five roles: entropy admin, configurator, pauser, treasurer and the
  eligibility signer. One address can hold several roles to start; multisigs are better.
- The prize stock in the funding wallet: 39,000 HKT, 45,000 SENTRY, 78,750 BEAST, 0.015 WIRED,
  0.011 QUOTRON (about $800 at the 24 Dec prices; re-check prices first).
- `.secrets/entropy-ink.json` (already generated on this machine, never shown). Back it up
  offline now. If it is lost the edition stalls permanently; if it leaks, outcomes can be
  predicted.

## 1. Fill in the config
Edit `contracts/config/ink.json`: replace the five `REPLACE_ME_…` values with your public
addresses. Everything else is set: five slots, 200 capsules, $5 entry in native USDC,
10 draws per wallet, closes 2027-01-31 00:00 UTC, 1 h request timeout, randomness commitment
`0x64f4…7498` (256 values). These are frozen at deploy; change them now or never.

## 2. Dry run (sends nothing)
```bash
cd contracts && INKSPIN_CONFIG=config/ink.json INKSPIN_MAINNET_PROVIDER_REVIEWED=true forge script script/Deploy.s.sol --rpc-url https://rpc-gel.inkonchain.com --account inkspin-deployer
```
`INKSPIN_MAINNET_PROVIDER_REVIEWED=true` is **your** statement that you accept the randomness
contract as it is. Nobody independent has reviewed it.

## 3. Deploy (you sign)
Same command with `--broadcast` appended. Note the printed machine and entropy addresses, the
config hash and the runtime code hash. If the deployer is not the entropy admin, the admin
then sends `bindConsumer(<machine>)` to the entropy contract.

## 4. Fund every prize (funding wallet signs two transactions per token)
```bash
cast send <token> "approve(address,uint256)" <machine> <raw> --rpc-url https://rpc-gel.inkonchain.com --account inkspin-deployer
cast send <machine> "fund(address,uint256)" <token> <raw> --rpc-url https://rpc-gel.inkonchain.com --account inkspin-deployer
```
| Token | Contract | Raw amount |
| --- | --- | --- |
| HKT | `0xcf010ba185fd6ee6027b141e2c32614d673f8258` | `39000000000000000000000` |
| SENTRY | `0x33fff28d963ecd1af7bfcffd271b688a137d46b8` | `45000000000000000000000` |
| BEAST | `0xd95b9a5fa7c2708fd4fe0e07e59bde1ef35b194a` | `78750000000000000000000` |
| WIRED | `0xc7d264d906b488ef6660005af5450c979f58006c` | `15000000000000000` |
| QUOTRON | `0xfe858a0dd13db45cc11e89902b44e139865e2012` | `11000000000000000` |

## 5. Record the deployment and start the services
- Tell Claude the machine and entropy addresses (public) and it will write
  `deployments/ink.json`, run `npm run funding:preview -- --network ink` and the preflight.
- Start the revealer on the machine that holds the secret:
  `INKSPIN_NETWORK=ink INKSPIN_REVEALER_KEY=<a gas-only key you set yourself> npm run randomness:reveal`
  and a pin-only watchdog elsewhere (`INKSPIN_PIN_ONLY=1`).
- On the host: `INKSPIN_ELIGIBILITY_SIGNER_KEY`, `INKSPIN_ALLOWED_COUNTRIES`,
  `deployments/ink.eligible.json` (the wallets allowed to play).

## 6. Open (configurator signs) — real money from here
```bash
cast send <machine> "open()" --rpc-url https://rpc-gel.inkonchain.com --account inkspin-deployer
```
Then set `NEXT_PUBLIC_MAINNET_REWARDS=1` on the host and deploy the site.

## Still open, and yours to decide
- No licence or legal basis is recorded for paid, chance-based prizes.
- No independent review of either contract.
- No issuer reference for any of the five tokens (you approved them on 2026-12-24; see
  `deployments/ink.approvals.json`). QUOTRON's owner can pause it.
- Native USDC as the fee token has not been re-verified in the current report.
- No compensation policy for a stalled paid draw.
