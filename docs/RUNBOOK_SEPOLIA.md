# Runbook: Ink Sepolia (chain 763373) — test assets only

**Status: not deployed. Blocked on randomness.** No verifiable randomness provider was found
on Ink Sepolia on 2026-12-24 (docs/RANDOMNESS.md). The only option today is the test-only mock
provider, which must be conspicuously labelled and used for isolated QA only.

You sign and send every transaction yourself. Nobody else should hold your key.

1. Fund a fresh test deployer with Sepolia test ETH. Never reuse a mainnet key.
2. Deploy test ERC-20s (the repo's `MockERC20`) for the 14 slots and for the entry token.
   Mainnet token addresses must not appear in a Sepolia config.
3. Deploy `MockRandomnessProvider` with your own fulfiller address.
4. Write `contracts/config/sepolia.json` from `contracts/config/example.json`:
   your addresses, `entryToken`, `entryPrice` `"5000000"`, a dedicated test `eligibilitySigner`.
5. Dry run, no broadcast:
   `cd contracts && INKSPIN_CONFIG=config/sepolia.json forge script script/Deploy.s.sol --rpc-url https://rpc-gel-sepolia.inkonchain.com`
6. Review the printed addresses and config hash. To deploy, re-run with `--broadcast` and your
   own signer flag (`--ledger`, `--account <keystore>`). Do not paste a private key into a shell.
7. Fund each slot (`approve` then `fund`), `fundFees`, `open`. Use `npm run funding:preview -- --network sepolia --unsigned` for exact amounts.
8. Write `deployments/sepolia.json` (same schema as `deployments/local.json`:
   `network: "sepolia"`, `chainId: 763373`, `providerIsMock: true`, `mock: true` tokens,
   runtime bytecode hashes from `cast keccak $(cast code <addr>)`).
9. `npm run preflight -- --network sepolia`, then set `NEXT_PUBLIC_ENABLE_SEPOLIA=1`.
10. Not built yet: an eligibility signing endpoint for Sepolia. The app will say
    "No eligibility service is configured for this network" until you add one.
