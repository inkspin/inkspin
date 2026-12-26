#!/usr/bin/env bash
# Publishes the next prize table on the live Ink pool and stocks any new token, signing with your
# Foundry keystore (you type its password; the key never leaves your machine).
#
#   bash scripts/pool/update-table.sh           check only: prints the new table and costs
#   bash scripts/pool/update-table.sh --send    publish + buy + stock (asks before each step)
#
# The table keeps every current prize and amount, follows the weights in POOL_SHAPE, and adds new
# tokens priced from live quotes (see scripts/pool/next-table.ts). Publishing only succeeds while no
# spin is in flight; if one is, wait a few seconds and run it again.
set -euo pipefail
export PATH="$HOME/.foundry/bin:$HOME/.local/node24/bin:$PATH"
cd "$(dirname "$0")/../.."

SITE="${SITE:-https://inkspin.fun}"
RPC="${FORK_RPC:-https://rpc-gel.inkonchain.com}"
WALLET="0x40D4A0C9526e50E5FcA7E1AFc91BC7A44bdEBd4A"
ACCOUNT="inkspin-deployer"
STOCK="${STOCK:-3}"
ROUTER="0x6131B5fae19EA4f9D964eAc0408E4408b66337b5"
MAX_BUY_WEI=20000000000000000
TABLE_FILE="${TABLE_FILE:-deployments/ink-pool.pending.next.json}"
SEND=0; [ "${1:-}" = "--send" ] && SEND=1
if [ -n "${FORK_RPC:-}" ]; then SIGN=(--unlocked --from "$WALLET"); else SIGN=(--account "$ACCOUNT"); fi
py() { python3 -c "$@"; }
num() { cast call "$@" --rpc-url "$RPC" | awk '{print $1}'; }
eth() { py "print(f'{$1/1e18:.6f}')"; }
ask() { [ "$SEND" = "1" ] || return 1; [ -n "${YES:-}" ] && return 0; if [ -n "${FORK_RPC:-}" ]; then return 1; fi; read -r -p "$1 [y/N] " a < /dev/tty; [ "$a" = "y" ] || [ "$a" = "Y" ]; }
# A failed send stops the whole script (no half-finished runs carrying on).
send() {
  local out
  if [ -n "${FORK_RPC:-}" ]; then out=$(cast send "$@" "${SIGN[@]}" --rpc-url "$RPC" --json) || { echo "send failed" >&2; exit 1; }
  else out=$(cast send "$@" "${SIGN[@]}" --rpc-url "$RPC" --json < /dev/tty) || { echo "send failed" >&2; exit 1; }; fi
  echo "$out" | py "import json,sys;r=json.load(sys.stdin);assert r['status'] in ('0x1',1,'1'),'transaction reverted';print(r['transactionHash'])" || { echo "transaction reverted" >&2; exit 1; }
}

[ "$(cast chain-id --rpc-url "$RPC")" = "57073" ] || { echo "Not Ink mainnet. Stopping."; exit 1; }
POOL=$(py "import json;print(json.load(open('deployments/ink-pool.json'))['pool'])")
[ "$(cast call "$POOL" 'owner()(address)' --rpc-url "$RPC")" = "$WALLET" ] || { echo "This wallet does not own the pool. Stopping."; exit 1; }
echo "Pool $POOL · table v$(num "$POOL" 'version()(uint32)') · wallet $(eth "$(cast balance "$WALLET" --rpc-url "$RPC")") ETH"
echo

# The table is built once and saved, so a re-run publishes and stocks exactly the same thing.
if [ -f "$TABLE_FILE" ]; then echo "(using the saved table from $TABLE_FILE)"; else npx tsx scripts/pool/next-table.ts "$TABLE_FILE"; fi
PRICE=$(py "import json;print(json.load(open('$TABLE_FILE'))['priceWei'])")
TABLE=$(py "import json;print('['+','.join(f\"({r['token']},{r['weight']},{r['rarity']},{r['amount']})\" for r in json.load(open('$TABLE_FILE'))['rows'])+']')")
NEW=$(py "import json
for r in json.load(open('$TABLE_FILE'))['rows']:
  if r['isNew']: print(r['symbol'], r['token'], r['amount'])")

# 1. publish
ONCHAIN=$(cast call "$POOL" 'currentPrizes()((address,uint96,uint8,uint256)[])' --rpc-url "$RPC" | tr -d ' ')
WANT=$(echo "$TABLE" | tr -d ' ')
if [ "$(py "import re;n=lambda s:re.sub(r'\[[0-9.e+]+\]','',s).lower();print(n('''$ONCHAIN''')==n('''$WANT'''))")" = "True" ]; then
  echo "1. Table already published (done)"
else
  inflight=$(num "$POOL" 'outstandingPulls()(uint256)')
  echo "1. Publish this table (spins in flight right now: $inflight; it must be 0)"
  if ask "   Send it?"; then h=$(send "$POOL" 'publish((address,uint96,uint8,uint256)[],uint256)' "$TABLE" "$PRICE") || exit 1; echo "   tx $h"; fi
fi

# 2. stock new tokens
echo
echo "2. Stock new prizes for $STOCK spins at once"
[ -n "$NEW" ] || echo "   no new tokens"
while read -r sym tok amt; do
  [ -n "$sym" ] || continue
  want=$(py "print($amt * $STOCK)")
  in_pool=$(num "$tok" 'balanceOf(address)(uint256)' "$POOL")
  have=$(num "$tok" 'balanceOf(address)(uint256)' "$WALLET")
  to_pool=$(py "print(max(0, $want - $in_pool))")
  to_buy=$(py "print(max(0, $to_pool - $have))")
  printf "   %-8s pool %s / %s, wallet %s, to buy %s\n" "$sym" "$in_pool" "$want" "$have" "$to_buy"
  if [ "$to_buy" != "0" ]; then
    q=$(curl -fsS -X POST "$SITE/api/operator/quote" -H 'content-type: application/json' -d "{\"token\":\"$tok\",\"wallet\":\"$WALLET\",\"target\":\"$to_buy\"}")
    read -r to value data gas simok <<< "$(echo "$q" | py "import json,sys;d=json.load(sys.stdin);p=d['purchase'];print(p['tx']['to'],p['tx']['value'],p['tx']['data'],int(max(p.get('gas') or 0,300000)*1.4),d['simulation']['ok'])")"
    [ "$simok" = "True" ] || { echo "   $sym: the swap failed its simulation. Nothing sent. Try again in a minute."; exit 1; }
    [ "$(cast to-check-sum-address "$to")" = "$(cast to-check-sum-address "$ROUTER")" ] || { echo "   $sym: quote is not for the KyberSwap router. Stopping."; exit 1; }
    py "assert $value <= $MAX_BUY_WEI" || { echo "   $sym: quote above $(eth $MAX_BUY_WEI) ETH. Stopping."; exit 1; }
    echo "            buy for $(eth "$value") ETH via KyberSwap (simulated OK)"
    if ask "            Buy $sym now?"; then
      h=$(send "$to" "$data" --value "$value" --gas-limit "$gas") || exit 1; echo "            tx $h"
      for _ in $(seq 1 20); do have=$(num "$tok" 'balanceOf(address)(uint256)' "$WALLET"); py "assert $have >= $to_pool" 2>/dev/null && break; sleep 1; done
    fi
  fi
  if [ "$to_pool" != "0" ]; then
    amt_send=$(py "print(min($to_pool, $have))")
    # Explicit gas: MIM reserves gas for its holder tracker and fails with an estimated limit.
    if [ "$amt_send" != "0" ] && ask "            Send $sym ($amt_send raw) to the pool?"; then h=$(send "$tok" 'transfer(address,uint256)' "$POOL" "$amt_send" --gas-limit 1500000) || exit 1; echo "            tx $h"; fi
  fi
done <<< "$NEW"

echo
echo "Table v$(num "$POOL" 'version()(uint32)') · spins it can accept at once: $(num "$POOL" 'pullsAvailable()(uint256)') · wallet $(eth "$(cast balance "$WALLET" --rpc-url "$RPC")") ETH"
[ "$SEND" = "1" ] || echo "Check only: nothing was sent. Re-run with --send to publish and stock (asks before each step)."
