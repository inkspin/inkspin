# Threat model (working document, not an audit)

## Assets
Prize tokens held by the machine; entry fees (escrowed, then revenue); settled-but-unclaimed
claims; the eligibility signer key; role keys (configurator, pauser, treasurer); players' trust
in the displayed odds.

## Actors and what they can do

| Actor | Can | Cannot (enforced in contract) |
| --- | --- | --- |
| Player | Pay the exact price and request one draw with a valid authorization; finalize; claim | Pick an outcome, retry a draw, draw past the wallet limit, reuse or transfer an authorization, draw against stale odds |
| Treasurer | Withdraw recognised revenue and true surplus; release undrawn stock after close; withdraw fee ETH | Touch escrowed fees, remaining prizes while open, or any unclaimed claim |
| Pauser | Pause/unpause new draws | Block claims, change odds, cancel a settled draw |
| Configurator | Call `open()` once funded | Change anything after deploy |
| Randomness provider | Deliver the one word for the pending request | Deliver twice, for another request, or synchronously |
| Anyone | Fund, finalize, claim for the winner, flag an overdue request, close after the end | Redirect a claim |

## Main risks and mitigations

1. **Provider chooses or withholds outcomes.** A malicious provider decides results; a
   withholding provider stalls the edition. Mitigation: one request, one word, no reroll, no
   refund path that could be abused as selective abort; stall is flagged on chain and halts new
   draws. Residual: fairness equals the provider's. *Mainnet stays blocked until a provider is
   verified, integrated, fork-tested and has a reviewed recovery and compensation policy.*
2. **Stalled paid draw locks a player's $5** and blocks `close()`. Contract keeps the fee
   escrowed. Needs an off-chain compensation policy before real use.
3. **Eligibility signer compromise** lets an attacker authorise fresh wallets up to the
   inventory (they still pay $5 each). Use a dedicated KMS key, short expiries, monitoring.
4. **Role key compromise.** Treasurer: revenue and fee ETH, never prizes or claims. Pauser:
   denial of new draws until `closesAt`. Use multisigs; two-step role handover exists.
5. **Token issuer powers** (pause, blacklist, upgrade: USDC, USDT0, kBTC). A frozen claim
   reverts and stays claimable; a blacklisted winner cannot be paid. Fee-on-transfer and rebasing
   tokens are rejected at funding / unsupported.
6. **Exact approval, not infinite.** UI requests exactly one entry price. A wallet that offers
   "unlimited" is the user's choice; support copy tells them to refuse. A failed request can
   leave one $5 allowance standing.
7. **Front-end compromise / phishing.** A hostile page could show false odds or request a large
   approval. Mitigations: static pages, CSP (`connect-src` allowlist, no third-party scripts),
   no telemetry, contract address shown before every prompt, on-chain revision check binds a
   request to the odds actually on chain, offline CLI verifier.
   Known gap: CSP uses `'unsafe-inline'` for scripts.
8. **RPC lies or lags.** The app confirms chain ID and the machine's bytecode hash before any
   write and derives state from the contract, not a cache. Reorgs self-heal on the next read.
9. **Play money storage tampering.** Play money data is local and worthless; a user can edit their own
   IndexedDB. /verify will show a mismatch but nothing of value is at stake.
10. **Regulatory.** Paid entry for chance-based prizes is gambling in many jurisdictions.
    Software gate requires a recorded legal basis, permitted jurisdictions, age and geo
    policies; the real control is legal review and an eligibility signer that enforces them.
11. **Local test keys.** Anvil's public keys are in the repo and the browser bundle for local
    mode. Every use asserts chain 31337; no public deployment script imports them.

## Out of scope / not done
Independent audit; formal verification; DoS on public RPCs; MEV analysis for a real provider;
server-side operator authentication (the operator page has no privileged action).
