#!/usr/bin/env bash
# Funds the prizes of the edition recorded in deployments/ink.json into its machine on Ink
# mainnet. It does NOT buy anything and does NOT open the edition. It only moves tokens that
# are already in your wallet into your machine contract, using exact approvals.
#   bash scripts/fund-ink.sh            check balances only (sends nothing)
#   bash scripts/fund-ink.sh --send     approve + fund each token (asks for the keystore password)
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/.."
RPC="https://rpc-gel.inkonchain.com"
ACCOUNT="inkspin-deployer"
WALLET="0x40D4A0C9526e50E5FcA7E1AFc91BC7A44bdEBd4A"
DEP="deployments/ink.json"
[ -f "$DEP" ] || { echo "No $DEP. Deploy first."; exit 1; }
MACHINE=$(python3 -c "import json;print(json.load(open('$DEP'))['machine'])")
MACHINE_CODE_HASH=$(python3 -c "import json;print(json.load(open('$DEP'))['bytecodeHashes']['machine'])")
# one line per token: SYMBOL ADDRESS RAW_NEEDED
TOKENS=$(python3 -c "
import json
for t in json.load(open('$DEP'))['tokens']:
    print(t['symbol'], t['address'], int(t['amountPerCapsule']) * t['initialCount'])")
num() { cast call "$@" --rpc-url "$RPC" | awk '{print $1}'; }

[ "$(cast chain-id --rpc-url "$RPC")" = "57073" ] || { echo "Not Ink mainnet. Stopping."; exit 1; }
[ "$(cast keccak "$(cast code "$MACHINE" --rpc-url "$RPC")")" = "$MACHINE_CODE_HASH" ] || { echo "Machine bytecode is not what was deployed. Stopping."; exit 1; }
[ "$(num "$MACHINE" 'state()(uint8)')" = "0" ] || { echo "Machine is not in Draft. Stopping."; exit 1; }

echo "machine $MACHINE"
short=0
echo "token    in wallet (raw) / still needed in machine (raw)"
while read -r sym token total; do
  have=$(num "$token" 'balanceOf(address)(uint256)' "$WALLET")
  in_machine=$(num "$token" 'balanceOf(address)(uint256)' "$MACHINE")
  need=$(python3 -c "print(max(0, $total - $in_machine))")
  ok=$(python3 -c "print('ok' if $have >= $need else 'SHORT by ' + str($need - $have))")
  printf "%-8s %s / %s  %s\n" "$sym" "$have" "$need" "$ok"
  [ "$ok" = "ok" ] || short=1
done <<< "$TOKENS"
[ "$short" = "0" ] || { echo; echo "Your wallet does not hold enough of every token yet. Nothing was sent."; exit 1; }
[ "${1:-}" = "--send" ] || { echo; echo "All balances are sufficient. Re-run with --send to approve and fund."; exit 0; }

read -r -s -p "Keystore password for $ACCOUNT: " PW < /dev/tty; echo
while read -r sym token total; do
  in_machine=$(num "$token" 'balanceOf(address)(uint256)' "$MACHINE")
  need=$(python3 -c "print(max(0, $total - $in_machine))")
  [ "$need" = "0" ] && { echo "$sym: already funded"; continue; }
  echo "$sym: approving exactly $need, then funding…"
  cast send "$token" "approve(address,uint256)" "$MACHINE" "$need" --rpc-url "$RPC" --account "$ACCOUNT" --password "$PW" >/dev/null
  cast send "$MACHINE" "fund(address,uint256)" "$token" "$need" --rpc-url "$RPC" --account "$ACCOUNT" --password "$PW" >/dev/null
  echo "$sym: machine now holds $(num "$token" 'balanceOf(address)(uint256)' "$MACHINE") (needs $total)"
done <<< "$TOKENS"
unset PW
echo; echo "Funding done. The edition is still NOT open. Check with: npm run funding:preview -- --network ink"
