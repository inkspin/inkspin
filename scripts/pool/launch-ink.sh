#!/usr/bin/env bash
# Launches the InkSpin prize pool on Ink mainnet from your terminal, signing with your Foundry
# keystore (you type its password; the key never leaves your machine).
#
#   bash scripts/pool/launch-ink.sh           check only: prints the plan and costs, sends nothing
#   bash scripts/pool/launch-ink.sh --send    deploy, publish, buy, stock (asks before each stage)
#
# Stages: randomness contract, pool, link, 0.0015 ETH bond, prize table (live prices, $1 a spin),
# then for each token: buy the shortfall through KyberSwap (quoted and simulated by inkspin.fun,
# checked here) and send it to the pool. Stock covers STOCK spins at once (default 3).
# Progress is saved in deployments/ink-pool.pending.json, so a re-run continues where it stopped.
set -euo pipefail
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/../.."

SITE="${SITE:-https://inkspin.fun}"
RPC="${FORK_RPC:-https://rpc-gel.inkonchain.com}"
WALLET="0x40D4A0C9526e50E5FcA7E1AFc91BC7A44bdEBd4A"
ACCOUNT="inkspin-deployer"
STOCK="${STOCK:-3}"
PRICE_USD="${PRICE_USD:-1}"
ROUTER="0x6131B5fae19EA4f9D964eAc0408E4408b66337b5"
MAX_BUY_WEI=20000000000000000   # 0.02 ETH: refuse any single purchase above this
BOND_WEI=1500000000000000       # 0.0015 ETH
PENALTY_WEI=300000000000000     # 0.0003 ETH per missed reveal
WINDOW=7200                     # blocks, about 2 hours on Ink
STATE="${STATE_FILE:-deployments/ink-pool.pending.json}"
PLAN_FILE="${STATE%.json}.plan.json"
SEND=0; [ "${1:-}" = "--send" ] && SEND=1

# Signing: your keystore on Ink. FORK_RPC (a local anvil fork) uses an unlocked test account instead.
if [ -n "${FORK_RPC:-}" ]; then SIGN=(--unlocked --from "$WALLET"); else SIGN=(--account "$ACCOUNT"); fi
py() { python3 -c "$@"; }
num() { cast call "$@" --rpc-url "$RPC" | awk '{print $1}'; }
eth() { py "print(f'{$1/1e18:.6f}')"; }
get() { [ -f "$STATE" ] && py "import json;print(json.load(open('$STATE')).get('$1',''))" || true; }
put() { py "import json,os;p='$STATE';d=json.load(open(p)) if os.path.exists(p) else {};d['$1']='$2';json.dump(d,open(p,'w'),indent=2)"; }
ask() {
  [ "$SEND" = "1" ] || return 1
  [ -n "${YES:-}" ] && return 0
  if [ -n "${FORK_RPC:-}" ]; then return 1; fi; read -r -p "$1 [y/N] " a < /dev/tty; [ "$a" = "y" ] || [ "$a" = "Y" ]   # the keyboard, never the token list
}
# A failed send stops the whole script (no half-finished runs carrying on).
send() {
  local out
  if [ -n "${FORK_RPC:-}" ]; then out=$(cast send "$@" "${SIGN[@]}" --rpc-url "$RPC" --json) || { echo "send failed" >&2; exit 1; }
  else out=$(cast send "$@" "${SIGN[@]}" --rpc-url "$RPC" --json < /dev/tty) || { echo "send failed" >&2; exit 1; }; fi
  echo "$out" | py "import json,sys;r=json.load(sys.stdin);assert r['status'] in ('0x1',1,'1'),'transaction reverted';print(r['transactionHash'])" || { echo "transaction reverted" >&2; exit 1; }
}

[ "$(cast chain-id --rpc-url "$RPC")" = "57073" ] || { echo "Not Ink mainnet. Stopping."; exit 1; }
SERVER=$(curl -fsS "$SITE/api/pool/server?network=ink" | py "import json,sys;d=json.load(sys.stdin);assert d['configured'],'server key not configured';print(d['address'])")
BAL=$(cast balance "$WALLET" --rpc-url "$RPC")
echo "Wallet  $WALLET  $(eth "$BAL") ETH"
echo "Server  $SERVER  (spin signer, randomness publisher, keeper)"

# Prize table priced live by the site, exactly as the console shows it.
# The table is fetched once and saved, so a re-run stocks exactly what was published.
if [ -f "$PLAN_FILE" ]; then PLAN=$(cat "$PLAN_FILE"); echo "(using the saved prize table from $PLAN_FILE)"
else PLAN=$(curl -fsS "$SITE/api/pool/plan?priceUsd=$PRICE_USD"); [ "$SEND" = "1" ] && echo "$PLAN" > "$PLAN_FILE"; fi
PRICE=$(echo "$PLAN" | py "import json,sys;print(json.load(sys.stdin)['priceWei'])")
TABLE=$(echo "$PLAN" | py "import json,sys;print('['+','.join(f\"({r['token']},{r['weight']},{r['rarity']},{r['amount']})\" for r in json.load(sys.stdin)['rows'])+']')")
ROWS=$(echo "$PLAN" | py "import json,sys
for r in json.load(sys.stdin)['rows']: print(r['symbol'], r['token'], r['amount'], round(r['usd'],2))")
echo
echo "Prize table: price $(eth "$PRICE") ETH (about \$$PRICE_USD) a spin, players get back about $(echo "$PLAN" | py "import json,sys;print(round(json.load(sys.stdin)['returnToPlayer']*100))")% on average"
while read -r sym tok amt usd; do printf "  %-8s %s raw  ≈ \$%s\n" "$sym" "$amt" "$usd"; done <<< "$ROWS"

# ---------------------------------------------------------------- 1-4 contracts
RANDOM_ADDR=$(get random); POOL=$(get pool)
echo
if [ -z "$RANDOM_ADDR" ]; then
  echo "1. Deploy randomness contract (admin you, committer the server, window $WINDOW blocks, penalty $(eth $PENALTY_WEI) ETH)"
  if ask "   Deploy it now?"; then
    out=$(cd contracts && forge create src/InkSpinRandom.sol:InkSpinRandom --rpc-url "$RPC" "${SIGN[@]}" --broadcast --constructor-args "$WALLET" "$SERVER" "$WINDOW" "$PENALTY_WEI")
    RANDOM_ADDR=$(echo "$out" | awk '/Deployed to:/ {print $3}'); [ -n "$RANDOM_ADDR" ] || { echo "$out"; exit 1; }
    put random "$RANDOM_ADDR"; echo "   randomness $RANDOM_ADDR"
  fi
else echo "1. Randomness contract: $RANDOM_ADDR (done)"; fi

if [ -n "$RANDOM_ADDR" ] && [ -z "$POOL" ]; then
  echo "2. Deploy prize pool (owner you, spin signer the server)"
  if ask "   Deploy it now?"; then
    out=$(cd contracts && forge create src/InkSpinPool.sol:InkSpinPool --rpc-url "$RPC" "${SIGN[@]}" --broadcast --constructor-args "$RANDOM_ADDR" "$WALLET" "$SERVER")
    POOL=$(echo "$out" | awk '/Deployed to:/ {print $3}'); [ -n "$POOL" ] || { echo "$out"; exit 1; }
    put pool "$POOL"; put deploymentBlock "$(cast block-number --rpc-url "$RPC")"; echo "   pool $POOL"
  fi
elif [ -n "$POOL" ]; then echo "2. Prize pool: $POOL (done)"; fi

if [ -n "$POOL" ]; then
  if [ "$(cast call "$RANDOM_ADDR" 'consumer()(address)' --rpc-url "$RPC")" != "$(cast to-check-sum-address "$POOL")" ]; then
    echo "3. Link randomness to the pool"
    if ask "   Send it?"; then h=$(send "$RANDOM_ADDR" 'bindConsumer(address)' "$POOL") || exit 1; echo "   tx $h"; fi
  else echo "3. Linked (done)"; fi
  if [ "$(num "$RANDOM_ADDR" 'bond()(uint256)')" = "0" ]; then
    echo "4. Deposit $(eth $BOND_WEI) ETH bond (pays players $(eth $PENALTY_WEI) ETH per missed reveal; withdrawable when nothing is pending)"
    if ask "   Send it?"; then h=$(send "$RANDOM_ADDR" 'depositBond()' --value "$BOND_WEI") || exit 1; echo "   tx $h"; fi
  else echo "4. Bond: $(eth "$(num "$RANDOM_ADDR" 'bond()(uint256)')") ETH (done)"; fi

  # ---------------------------------------------------------------- 5 table
  if [ "$(num "$POOL" 'version()(uint32)')" = "0" ]; then
    echo "5. Publish the prize table above"
    if ask "   Send it?"; then h=$(send "$POOL" 'publish((address,uint96,uint8,uint256)[],uint256)' "$TABLE" "$PRICE") || exit 1; echo "   tx $h"; fi
  else echo "5. Prize table: version $(num "$POOL" 'version()(uint32)') (done)"; fi
fi

# ---------------------------------------------------------------- 6 stock
echo
echo "6. Stock for $STOCK spins at once (each token must hold $STOCK of its prize)"
total_wei=0
while read -r sym tok amt usd; do
  want=$(py "print($amt * $STOCK)")
  in_pool=0; [ -n "$POOL" ] && in_pool=$(num "$tok" 'balanceOf(address)(uint256)' "$POOL")
  have=$(num "$tok" 'balanceOf(address)(uint256)' "$WALLET")
  to_pool=$(py "print(max(0, $want - $in_pool))")
  to_buy=$(py "print(max(0, $to_pool - $have))")
  printf "  %-8s pool %s / %s, wallet %s, to buy %s\n" "$sym" "$in_pool" "$want" "$have" "$to_buy"
  if [ "$to_buy" != "0" ]; then
    q=$(curl -fsS -X POST "$SITE/api/operator/quote" -H 'content-type: application/json' -d "{\"token\":\"$tok\",\"wallet\":\"$WALLET\",\"target\":\"$to_buy\"}")
    read -r to value data gas simok <<< "$(echo "$q" | py "import json,sys;d=json.load(sys.stdin);p=d['purchase'];print(p['tx']['to'],p['tx']['value'],p['tx']['data'],int(max(p.get('gas') or 0,300000)*1.4),d['simulation']['ok'])")"
    [ "$simok" = "True" ] || { echo "  $sym: the swap failed its simulation. Nothing sent. Try again in a minute."; exit 1; }
    [ "$(cast to-check-sum-address "$to")" = "$(cast to-check-sum-address "$ROUTER")" ] || { echo "  $sym: quote is not for the KyberSwap router. Stopping."; exit 1; }
    py "assert $value <= $MAX_BUY_WEI" || { echo "  $sym: quote above $(eth $MAX_BUY_WEI) ETH. Stopping."; exit 1; }
    total_wei=$(py "print($total_wei + $value)")
    echo "           buy for $(eth "$value") ETH via KyberSwap (simulated OK)"
    if [ -n "$POOL" ] && ask "           Buy $sym now?"; then
      h=$(send "$to" "$data" --value "$value" --gas-limit "$gas") || exit 1; echo "           tx $h"
      # The RPC can answer from a node a block behind: wait until the purchase shows up.
      for _ in $(seq 1 20); do have=$(num "$tok" 'balanceOf(address)(uint256)' "$WALLET"); py "assert $have >= $to_pool" 2>/dev/null && break; sleep 1; done
    fi
  fi
  if [ -n "$POOL" ] && [ "$to_pool" != "0" ]; then
    amt_send=$(py "print(min($to_pool, $have))")
    if [ "$amt_send" != "0" ] && ask "           Send $sym ($amt_send raw) to the pool?"; then h=$(send "$tok" 'transfer(address,uint256)' "$POOL" "$amt_send" --gas-limit 1500000) || exit 1; echo "           tx $h"; fi   # explicit gas: some tokens (MIM) fail with estimated gas
  fi
done <<< "$ROWS"
[ "$total_wei" = "0" ] || echo "  purchases quoted this run ≈ $(eth "$total_wei") ETH"

# ---------------------------------------------------------------- result
echo
if [ -n "$POOL" ]; then
  echo "Pool $POOL · randomness $RANDOM_ADDR"
  echo "Spins it can accept at once: $(num "$POOL" 'pullsAvailable()(uint256)')"
  echo "Wallet now $(eth "$(cast balance "$WALLET" --rpc-url "$RPC")") ETH"
  echo "Next: tell Claude it's done. The pool record gets published, then the server posts its randomness commitments and spins open."
else
  [ "$SEND" = "1" ] && echo "Nothing deployed yet." || echo "Check only: nothing was sent. Re-run with --send to launch (asks before each stage)."
fi
