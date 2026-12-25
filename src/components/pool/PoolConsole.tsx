"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { type Address, type Hex, keccak256, parseEther } from "viem";
import { getAccount, getWalletClient } from "wagmi/actions";
import { inkSpinPoolAbi, inkSpinPoolBytecode, inkSpinRandomAbi, inkSpinRandomBytecode, mockErc20Abi } from "@/lib/chain/generated";
import { poolStore, usePool } from "@/lib/pool/store";
import { TokenIcon } from "../TokenIcon";
import { fmtEth, fmtToken, short } from "./ui";
import { WalletButton } from "./WalletButton";

type Server = { configured: boolean; address: Address | null; balance: string | null; countries: string };
type PlanRow = { token: Address; symbol: string; slug: string; decimals: number; amount: string; weight: number; rarity: number; usd?: number };
type Plan = { rows: PlanRow[]; priceWei: string; returnToPlayer?: number; stockUsdFor5?: number; ethUsd?: number };

const RARITY = ["Common", "Rare", "Epic", "Legendary"];
const PENDING = (chainId: number) => `inkspin:pool:pending:${chainId}`;
const REVEAL_WINDOW = 7200n; // blocks ≈ 2 h on Ink, inside the 8191-block history window
const PENALTY = parseEther("0.0003");
const BOND = parseEther("0.0015");

/**
 * Operator console for the prize pool. Every action is a transaction the operator signs in their
 * own wallet; this page prepares and simulates it first. It never asks for a key.
 */
export function PoolConsole() {
  const s = usePool();
  const store = poolStore();
  const [log, setLog] = useState<string[]>([]);
  const [server, setServer] = useState<Server | null>(null);
  const [pending, setPending] = useState<{ pool: Address; random: Address } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [owner, setOwner] = useState<Address | null>(null);
  const [onchain, setOnchain] = useState<{ version: number; revenue: bigint; paused: boolean; outstanding: number; bond: bigint; left: bigint; missed: bigint; stock: Record<string, bigint>; mine: Record<string, bigint> } | null>(null);
  const [capacity, setCapacity] = useState(5);
  const [busy, setBusy] = useState<string | null>(null);
  const say = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} · ${m}`, ...l].slice(0, 30));

  const chainId = s.network === "local" ? 31337 : 57073;
  const depPool = s.dep?.pool;
  const depRandom = s.dep?.random;
  const target = useMemo(() => (depPool && depRandom ? { pool: depPool, random: depRandom } : pending), [depPool, depRandom, pending]);
  const me = s.wallet.address;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PENDING(chainId));
      if (raw) setPending(JSON.parse(raw));
    } catch {}
    fetch(`/api/pool/server?network=${s.network}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setServer)
      .catch(() => {});
  }, [chainId, s.network]);

  const reload = useCallback(async () => {
    if (!target || s.status === "loading") return;
    try {
      const { client } = store.operator();
      const P = { address: target.pool, abi: inkSpinPoolAbi } as const;
      const R = { address: target.random, abi: inkSpinRandomAbi } as const;
      const [o, version, revenue, paused, outstanding, bond, left, missed] = await Promise.all([
        client.readContract({ ...P, functionName: "owner" }),
        client.readContract({ ...P, functionName: "version" }),
        client.readContract({ ...P, functionName: "revenue" }),
        client.readContract({ ...P, functionName: "paused" }),
        client.readContract({ ...P, functionName: "outstandingPulls" }),
        client.readContract({ ...R, functionName: "bond" }),
        client.readContract({ ...R, functionName: "commitmentsLeft" }),
        client.readContract({ ...R, functionName: "missedReveals" }),
      ]);
      const rows = plan?.rows ?? [];
      const stock: Record<string, bigint> = {};
      const mine: Record<string, bigint> = {};
      await Promise.all(
        rows.map(async (r) => {
          stock[r.token] = (await client.readContract({ ...P, functionName: "stockOf", args: [r.token] })) as bigint;
          if (me) mine[r.token] = (await client.readContract({ address: r.token, abi: mockErc20Abi, functionName: "balanceOf", args: [me] })) as bigint;
        }),
      );
      setOwner(o as Address);
      setOnchain({ version: Number(version), revenue: revenue as bigint, paused: paused as boolean, outstanding: Number(outstanding), bond: bond as bigint, left: left as bigint, missed: missed as bigint, stock, mine });
    } catch (e) {
      say(`Couldn't read the pool: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    }
  }, [target, s.status, store, plan, me]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Suggested prize table: live prices on Ink, or the test lineup on the local chain.
  useEffect(() => {
    if (plan) return;
    if (s.network === "local") {
      if (s.pool && s.dep) {
        setPlan({ priceWei: s.pool.price.toString(), rows: s.pool.prizes.map((p) => ({ token: p.token, symbol: p.symbol, slug: p.slug, decimals: p.decimals, amount: p.amount.toString(), weight: Number(p.weight), rarity: ["Common", "Rare", "Epic", "Legendary"].indexOf(p.rarity) })) });
      }
      return;
    }
    fetch("/api/pool/plan?priceUsd=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => (j.rows ? setPlan(j) : say(j.error ?? "Couldn't price the prize table.")))
      .catch(() => say("Couldn't price the prize table."));
  }, [plan, s.network, s.pool, s.dep]);

  async function send(label: string, fn: (w: Awaited<ReturnType<typeof getWalletClient>>) => Promise<Hex>) {
    const { config, client } = store.operator();
    const acc = getAccount(config);
    if (!acc.address) throw new Error("Connect your operator wallet first.");
    if (acc.chainId !== chainId) throw new Error("Switch your wallet to the right network first.");
    setBusy(label);
    say(`${label}: confirm in your wallet…`);
    try {
      const w = await getWalletClient(config);
      const hash = await fn(w);
      const rc = await client.waitForTransactionReceipt({ hash, timeout: 180_000 });
      say(`${label}: ${rc.status === "success" ? "done" : "REVERTED"} (${short(hash)})`);
      if (rc.status !== "success") throw new Error(`${label} reverted.`);
      return rc;
    } finally {
      setBusy(null);
    }
  }

  const run = (f: () => Promise<unknown>) => () =>
    void f()
      .then(() => reload())
      .catch((e) => say(e instanceof Error ? e.message.split("\n")[0] : String(e)));

  async function deploy() {
    if (!server?.address) throw new Error("The server key isn't configured, so nobody could sign spins.");
    const { client } = store.operator();
    const rcR = await send("Deploy randomness contract", (w) => w.deployContract({ abi: inkSpinRandomAbi, bytecode: inkSpinRandomBytecode as Hex, args: [me!, server.address!, REVEAL_WINDOW, PENALTY], account: me!, chain: w.chain }));
    const random = rcR.contractAddress!;
    const rcP = await send("Deploy prize pool", (w) => w.deployContract({ abi: inkSpinPoolAbi, bytecode: inkSpinPoolBytecode as Hex, args: [random, me!, server.address!], account: me!, chain: w.chain }));
    const pool = rcP.contractAddress!;
    const next = { pool, random };
    localStorage.setItem(PENDING(chainId), JSON.stringify(next));
    setPending(next);
    await send("Link randomness to the pool", async (w) => w.writeContract((await client.simulateContract({ address: random, abi: inkSpinRandomAbi, functionName: "bindConsumer", args: [pool], account: me! })).request));
    await send(`Deposit ${fmtEth(BOND)} ETH bond`, async (w) => w.writeContract((await client.simulateContract({ address: random, abi: inkSpinRandomAbi, functionName: "depositBond", value: BOND, account: me! })).request));
    say(`Pool deployed at ${pool}. Send this address to publish the pool record.`);
  }

  async function publish() {
    if (!plan || !target) return;
    const { client } = store.operator();
    const table = plan.rows.map((r) => ({ token: r.token, weight: BigInt(r.weight), rarity: r.rarity, amount: BigInt(r.amount) }));
    await send("Publish prize table", async (w) => w.writeContract((await client.simulateContract({ address: target.pool, abi: inkSpinPoolAbi, functionName: "publish", args: [table, BigInt(plan.priceWei)], account: me! })).request));
  }

  async function buy(r: PlanRow) {
    const need = BigInt(r.amount) * BigInt(capacity) - (onchain?.stock[r.token] ?? 0n) - (onchain?.mine[r.token] ?? 0n);
    if (need <= 0n) return say(`${r.symbol}: you already hold enough.`);
    const res = await fetch("/api/operator/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: r.token, wallet: me, target: need.toString() }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error ?? "Quote failed.");
    if (!j.simulation?.ok) throw new Error(`${r.symbol}: the swap failed its simulation, nothing sent.`);
    const p = j.purchase as { amountIn: string; gas: number; tx: { to: Address; data: Hex; value: string } };
    say(`${r.symbol}: ${fmtEth(BigInt(p.amountIn))} ETH via KyberSwap, simulated OK.`);
    await send(`Buy ${r.symbol}`, (w) => w.sendTransaction({ to: p.tx.to, data: p.tx.data, value: BigInt(p.tx.value), gas: BigInt(Math.min(Math.ceil(Math.max(p.gas, 300_000) * 1.4), 4_000_000)), account: me!, chain: w.chain }));
  }

  async function stock(r: PlanRow) {
    if (!target) return;
    const { client } = store.operator();
    const want = BigInt(r.amount) * BigInt(capacity) - (onchain?.stock[r.token] ?? 0n);
    if (want <= 0n) return say(`${r.symbol}: already stocked for ${capacity} spins.`);
    if (s.network === "local") {
      await send(`Mint test ${r.symbol}`, async (w) => w.writeContract((await client.simulateContract({ address: r.token, abi: mockErc20Abi, functionName: "mint", args: [target.pool, want], account: me! })).request));
      return;
    }
    const have = onchain?.mine[r.token] ?? 0n;
    const amt = have < want ? have : want;
    if (amt === 0n) throw new Error(`${r.symbol}: buy some first.`);
    await send(`Send ${r.symbol} to the pool`, async (w) => w.writeContract((await client.simulateContract({ address: r.token, abi: mockErc20Abi, functionName: "transfer", args: [target.pool, amt], account: me! })).request));
  }

  async function withdrawRevenue() {
    if (!target || !onchain?.revenue) return;
    const { client } = store.operator();
    await send("Withdraw revenue", async (w) => w.writeContract((await client.simulateContract({ address: target.pool, abi: inkSpinPoolAbi, functionName: "withdrawRevenue", args: [me!, onchain.revenue], account: me! })).request));
  }

  async function setPaused(p: boolean) {
    if (!target) return;
    const { client } = store.operator();
    await send(p ? "Pause spins" : "Resume spins", async (w) => w.writeContract((await client.simulateContract({ address: target.pool, abi: inkSpinPoolAbi, functionName: "setPaused", args: [p], account: me! })).request));
  }

  async function topUpServer() {
    if (!server?.address) return;
    await send("Top up server gas (0.0003 ETH)", (w) => w.sendTransaction({ to: server.address!, value: parseEther("0.0003"), account: me!, chain: w.chain }));
  }

  async function downloadRecord() {
    if (!target || !plan) return;
    const { client } = store.operator();
    const [pc, rc] = await Promise.all([client.getCode({ address: target.pool }), client.getCode({ address: target.random })]);
    const record = {
      kind: "inkspin-pool",
      network: s.network,
      chainId,
      pool: target.pool,
      random: target.random,
      deploymentBlock: Number(await client.getBlockNumber()),
      owner: me,
      signer: server?.address,
      committer: server?.address,
      codeHashes: { pool: keccak256(pc!), random: keccak256(rc!) },
      tokens: plan.rows.map((r) => ({ address: r.token, symbol: r.symbol, name: r.symbol, slug: r.slug, decimals: r.decimals })),
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
    a.download = `${s.network}-pool.json`;
    a.click();
  }

  const isOwner = Boolean(me && owner && me.toLowerCase() === owner.toLowerCase());

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8 sm:px-6" data-testid="pool-console">
      <div>
        <p className="eyebrow">Operator</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold">Pool console</h1>
        <p className="mt-1 text-ink-soft">Every step is a transaction you sign in your own wallet. This page prepares and simulates each one first, and never asks for a key.</p>
      </div>

      <Card n={1} title="Operator wallet">
        <div className="flex flex-wrap items-center gap-3">
          <WalletButton />
          {me && <span className="text-sm text-ink-soft">{s.player ? `${fmtEth(s.player.ethBalance)} ETH` : ""}</span>}
          {owner && <span className={`text-sm ${isOwner ? "text-mint-deep" : "text-persimmon"}`}>{isOwner ? "This wallet owns the pool." : `Pool owner is ${short(owner)}.`}</span>}
        </div>
      </Card>

      <Card n={2} title="Server key">
        {server ? (
          <div className="grid gap-1 text-sm">
            <p>{server.configured ? <>Spin signer, randomness publisher and keeper: <span className="mono">{server.address}</span></> : <b className="text-persimmon">Not configured on the server.</b>}</p>
            {server.balance && <p>Gas balance: {fmtEth(BigInt(server.balance))} ETH (each spin costs it a fraction of a cent)</p>}
            <p>Who can spin: {server.countries}</p>
            {me && server.address && (
              <button type="button" className="btn btn-sm mt-2 w-fit" disabled={Boolean(busy)} onClick={run(topUpServer)}>
                Top up 0.0003 ETH
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Checking…</p>
        )}
      </Card>

      <Card n={3} title="Pool contracts">
        {target ? (
          <div className="grid gap-1 text-sm">
            <p>
              Pool <span className="mono">{target.pool}</span>
            </p>
            <p>
              Randomness <span className="mono">{target.random}</span>
            </p>
            {onchain && (
              <p className="text-ink-soft">
                Bond {fmtEth(onchain.bond)} ETH · commitments left {onchain.left.toString()} · missed reveals {onchain.missed.toString()} · {onchain.paused ? "paused" : "running"}
              </p>
            )}
            {!s.dep && <p className="mt-1 rounded-xl bg-lilac p-3">Deployed but not published on the site yet. Send the pool address (or the record below) so it can be published.</p>}
            <button type="button" className="btn btn-sm mt-2 w-fit" onClick={run(downloadRecord)}>
              Download pool record
            </button>
          </div>
        ) : (
          <div className="text-sm">
            <p>No pool yet. Deploying signs four transactions: randomness contract, pool, link them, and a {fmtEth(BOND)} ETH bond that pays players {fmtEth(PENALTY)} ETH per missed reveal.</p>
            <button type="button" className="btn btn-sm mt-3" disabled={!me || Boolean(busy) || !server?.address} onClick={run(deploy)} data-testid="console-deploy">
              Deploy pool
            </button>
          </div>
        )}
      </Card>

      <Card n={4} title="Prize table">
        {plan ? (
          <div className="text-sm">
            <table className="tbl w-full">
              <thead>
                <tr>
                  <th>Prize</th>
                  <th>Amount</th>
                  <th>Tier</th>
                  <th className="num">Weight</th>
                  {plan.rows[0]?.usd !== undefined && <th className="num">≈ USD</th>}
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.token}>
                    <td>
                      <span className="inline-flex items-center gap-2">
                        <TokenIcon slug={r.slug} symbol={r.symbol} size={20} /> {r.symbol}
                      </span>
                    </td>
                    <td className="mono">{fmtToken(BigInt(r.amount), r.decimals)}</td>
                    <td>{RARITY[r.rarity]}</td>
                    <td className="num">{r.weight}</td>
                    {r.usd !== undefined && <td className="num">${r.usd.toFixed(2)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2">
              Spin price <b>{fmtEth(BigInt(plan.priceWei))} ETH</b>
              {plan.returnToPlayer !== undefined && <> · players get back about {(plan.returnToPlayer * 100).toFixed(0)}% on average, the rest restocks the pool</>}
            </p>
            {onchain && <p className="text-ink-soft">Published version on chain: {onchain.version || "none"}{onchain.outstanding ? ` · ${onchain.outstanding} pulls in flight (publish waits for zero)` : ""}</p>}
            <button type="button" className="btn btn-sm mt-3" disabled={!isOwner || Boolean(busy) || !target} onClick={run(publish)} data-testid="console-publish">
              Publish this table
            </button>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Pricing the table from live Ink quotes…</p>
        )}
      </Card>

      <Card n={5} title="Stock">
        {plan && target ? (
          <div className="text-sm">
            <label className="flex items-center gap-2">
              Stock for
              <select className="btn btn-sm" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}>
                {[1, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} spins at once
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-1 text-ink-soft">Every token must hold its prize for each spin in flight, so a 5-spin needs 5 of each prize. The pool keeps running as long as that holds; settled spins only use what they win.</p>
            <ul className="mt-3 grid gap-2">
              {plan.rows.map((r) => {
                const inPool = onchain?.stock[r.token] ?? 0n;
                const need = BigInt(r.amount) * BigInt(capacity);
                return (
                  <li key={r.token} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-2.5">
                    <TokenIcon slug={r.slug} symbol={r.symbol} size={22} />
                    <span className="w-20 font-semibold">{r.symbol}</span>
                    <span className="mono text-xs">
                      pool {fmtToken(inPool, r.decimals)} / {fmtToken(need, r.decimals)}
                      {s.network !== "local" && <> · wallet {fmtToken(onchain?.mine[r.token] ?? 0n, r.decimals)}</>}
                    </span>
                    <span className="ml-auto flex gap-2">
                      {s.network !== "local" && (
                        <button type="button" className="btn btn-sm" disabled={!me || Boolean(busy)} onClick={run(() => buy(r))}>
                          Quote &amp; buy
                        </button>
                      )}
                      <button type="button" className="btn btn-sm" disabled={!me || Boolean(busy) || inPool >= need} onClick={run(() => stock(r))} data-testid={`console-stock-${r.symbol}`}>
                        {inPool >= need ? "Stocked" : s.network === "local" ? "Mint to pool" : "Send to pool"}
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Deploy the pool and price the table first.</p>
        )}
      </Card>

      <Card n={6} title="Revenue and controls">
        {onchain && target ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>
              Revenue ready: <b>{fmtEth(onchain.revenue)} ETH</b>
            </span>
            <button type="button" className="btn btn-sm" disabled={!isOwner || Boolean(busy) || onchain.revenue === 0n} onClick={run(withdrawRevenue)}>
              Withdraw to my wallet
            </button>
            <button type="button" className="btn btn-sm" disabled={!isOwner || Boolean(busy)} onClick={run(() => setPaused(!onchain.paused))} data-testid="console-pause">
              {onchain.paused ? "Resume spins" : "Pause spins"}
            </button>
            <p className="w-full text-ink-soft">To restock from revenue: withdraw, then use Quote &amp; buy and Send to pool above. Each step is yours to sign.</p>
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Appears once the pool exists.</p>
        )}
      </Card>

      {busy && <p className="text-sm font-semibold">{busy}…</p>}
      <div className="rounded-2xl border border-line bg-card/70 p-4">
        <p className="eyebrow">Log</p>
        <ul className="mono mt-2 grid gap-1 text-xs" data-testid="console-log">
          {log.length === 0 ? <li className="text-ink-soft">Nothing yet.</li> : log.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      </div>
      {onchain && plan && (
        <p className="text-xs text-ink-soft">
          Prices: {plan.ethUsd ? `ETH ≈ $${plan.ethUsd.toFixed(0)}` : "test chain"} · amounts are rounded down to 3 significant figures.
        </p>
      )}
    </div>
  );
}

function Card({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-card/80 p-5">
      <h2 className="flex items-center gap-3 font-display text-lg font-bold">
        <span className="mono text-sm text-ink-soft">0{n}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
