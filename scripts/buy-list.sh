#!/usr/bin/env bash
# Shows what you still need to buy for the edition in deployments/ink.json and (with --open)
# opens the five DEX Screener pages you chose. It does NOT trade: you make each swap yourself.
#   bash scripts/buy-list.sh           print the shopping list
#   bash scripts/buy-list.sh --open    also open the five swap pages in your browser
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/.."
RPC="https://rpc-gel.inkonchain.com"
WALLET="0x40D4A0C9526e50E5FcA7E1AFc91BC7A44bdEBd4A"
DEP="deployments/ink.json"
MACHINE=$(python3 -c "import json;print(json.load(open('$DEP'))['machine'])")
pair() {
  case "$1" in
    HKT) echo "0xdc2f8c6d0a436fd2fb35c1003caf4acb25da7b58bd1475c7039917a30cb3ad59" ;;
    SENTRY) echo "0x646984d72c4442f3c1e645020039bc2a8d7edb1e3683245b7b39c264ea8994af" ;;
    BEAST) echo "0xd3230d19e1f2b9ea8b54cb8e16edc58b89fd004e" ;;
    WIRED) echo "0x63a8a790907aa6e9e956c843a671f4221fe9c39ad383bd5690909ddfe0094bce" ;;
    QUOTRON) echo "0x2edb48a4d01bf1cccd40410c6ed38efdc955bc8d8e8e73c535b7236611df4a5a" ;;
  esac
}
num() { cast call "$@" --rpc-url "$RPC" | awk '{print $1}'; }

echo "Wallet $WALLET"
echo "ETH on Ink: $(cast balance "$WALLET" --ether --rpc-url "$RPC")"
echo
printf "%-8s %-18s %-44s\n" "token" "still to buy" "token contract (check this on the swap screen)"
python3 -c "
import json
for t in json.load(open('$DEP'))['tokens']:
    print(t['symbol'], t['address'], int(t['amountPerCapsule']) * t['initialCount'], t['decimals'])" | while read -r sym token total dec; do
  have=$(num "$token" 'balanceOf(address)(uint256)' "$WALLET")
  in_machine=$(num "$token" 'balanceOf(address)(uint256)' "$MACHINE")
  left=$(python3 -c "
from decimal import Decimal
n = max(0, $total - $in_machine - $have)
s = format(Decimal(n) / Decimal(10) ** $dec, 'f')
s = s.rstrip('0').rstrip('.') if '.' in s else s
print('done' if n == 0 else s)")
  printf "%-8s %-18s %s\n" "$sym" "$left" "$token"
  if [ "${1:-}" = "--open" ] && [ "$left" != "done" ]; then open "https://dexscreener.com/ink/$(pair "$sym")"; fi
done
echo
echo "Buy at least each amount into the wallet above, then run: bash scripts/fund-ink.sh"
