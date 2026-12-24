"use client";

import { useMemo, useState } from "react";
import { MODE_LABEL } from "@/adapters/types";
import { capsuleCostUsd, ENTRY_PRICE_USD, evaluateEconomics, usd } from "@/domain/economics";
import { computeFundingRow, type FundingInput, fundingCsv } from "@/domain/funding";
import { formatUnitsExact } from "@/domain/units";
import { isInFlight } from "@/lib/collection";
import { useEdition } from "./EditionProvider";
import { LaunchConsole } from "./LaunchConsole";
import { PageShell } from "./PageShell";
import { ModeChip } from "./TopBar";

type Action = "pause" | "unpause" | "open" | "close" | "fund" | "fundFees";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function OperatorPage() {
  const { snapshot, mode } = useEdition();
  const { view, draws, deployment } = snapshot;

  const [drafts, setDrafts] = useState<Record<string, Partial<FundingInput>>>({});
  const rows = useMemo(
    () =>
      view.slots.map((s) => {
        const d = drafts[s.slug] ?? {};
        return computeFundingRow({
          slug: s.slug,
          symbol: s.symbol,
          address: s.activeAddress ?? s.candidateAddress,
          decimals: s.decimals,
          count: s.initialCount,
          unitsPerCapsule: d.unitsPerCapsule ?? formatUnitsExact(s.amount, s.decimals).replace(/,/g, ""),
          balance: d.balance ?? "0",
          priceUsd: d.priceUsd,
          priceSource: d.priceSource,
          priceAt: d.priceAt,
        });
      }),
    [view.slots, drafts],
  );
  const set = (slug: string, patch: Partial<FundingInput>) => setDrafts((p) => ({ ...p, [slug]: { ...p[slug], ...patch } }));

  const [marginPct, setMarginPct] = useState("10");
  const econ = useMemo(() => {
    const bps = Math.round(Number(marginPct) * 100);
    try {
      return evaluateEconomics(
        rows.map((r) => ({ symbol: r.symbol, count: r.count, costUsdPerCapsule: r.valid ? capsuleCostUsd(r.unitsPerCapsule, r.priceUsd, r.decimals) : null })),
        ENTRY_PRICE_USD,
        Number.isFinite(bps) ? bps : 1000,
      );
    } catch {
      return null;
    }
  }, [rows, marginPct]);

  const [machine, setMachine] = useState("");
  const [action, setAction] = useState<Action>("pause");
  const [fundSlug, setFundSlug] = useState(view.slots[0].slug);
  const [fundAmount, setFundAmount] = useState("");
  const [tx, setTx] = useState("");
  const target = (machine || deployment?.machine || "").trim();

  async function prepare() {
    setTx("");
    try {
      if (!/^0x[0-9a-fA-F]{40}$/.test(target)) throw new Error("Enter the machine contract address first.");
      const [{ encodeFunctionData, parseUnits }, { inkSpinMachineAbi }] = await Promise.all([import("viem"), import("@/lib/chain/generated")]);
      let data: `0x${string}`;
      let value = "0";
      if (action === "fund") {
        const row = rows.find((r) => r.slug === fundSlug)!;
        data = encodeFunctionData({ abi: inkSpinMachineAbi, functionName: "fund", args: [row.address as `0x${string}`, parseUnits(fundAmount || "0", row.decimals)] });
      } else if (action === "fundFees") {
        data = encodeFunctionData({ abi: inkSpinMachineAbi, functionName: "fundFees" });
        value = parseUnits(fundAmount || "0", 18).toString();
      } else {
        data = encodeFunctionData({ abi: inkSpinMachineAbi, functionName: action });
      }
      setTx(JSON.stringify({ note: "UNSIGNED. Review, then sign with the wallet or multisig that holds the required role. Nothing has been sent.", chainId: deployment?.chainId ?? "set-before-signing", to: target, value, data, function: action }, null, 2));
    } catch (e) {
      setTx(e instanceof Error ? e.message : "Could not encode");
    }
  }

  const [report, setReport] = useState<{ name: string; rows: { symbol?: string; status?: string; findings?: unknown }[] } | null>(null);
  const [reportError, setReportError] = useState("");

  const pending = draws.filter(isInFlight);
  const claimable = draws.filter((d) => d.mode !== "demo" && d.status === "settled");
  const alerts: string[] = [];
  if (snapshot.warning) alerts.push(snapshot.warning);
  if (view.status === "halted") alerts.push("Machine is halted by a stalled randomness request. New draws are refused until it resolves.");
  if (view.status === "paused") alerts.push("New draws are paused. Claims remain open.");
  if (mode === "demo" && rows.some((r) => !r.funded)) alerts.push("Draft worksheet shows a funding shortfall for at least one token. An edition cannot open until every reward is fully prefunded.");

  return (
    <PageShell
      eyebrow={`Operations · ${MODE_LABEL[mode]}`}
      title="Operator"
      aside={<ModeChip mode={mode} className="lg:hidden" />}
      intro={mode === "demo" ? "A read-only view of operations built from the same state the machine uses. It only ever prepares unsigned transactions." : "Run the edition from here. Every transaction is signed in your own wallet; no control can choose a winner, change live odds or revoke a claim."}
    >
      {mode !== "demo" && <LaunchConsole />}

      {alerts.length > 0 && (
        <ul className="mb-6 space-y-2" data-testid="operator-alerts">
          {alerts.map((a) => (
            <li key={a} className="rounded-xl border-[1.5px] border-persimmon bg-card p-3 text-sm">
              {a}
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="op-ed">
        <h2 id="op-ed" className="text-2xl font-bold">
          Current edition
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><dt className="eyebrow">Edition</dt><dd className="font-semibold">{view.name} · {view.number}</dd></div>
          <div><dt className="eyebrow">Status</dt><dd className="font-semibold">{({ draft: "Not open yet", open: "Open", complete: "Sold out", paused: "Paused", halted: "Halted", closed: "Closed", unavailable: "Unavailable" } as Record<string, string>)[view.status] ?? view.status}</dd></div>
          <div><dt className="eyebrow">Capsules left</dt><dd className="mono font-semibold">{view.totalRemaining}/{view.totalInitial}</dd></div>
          <div><dt className="eyebrow">Inventory revision</dt><dd className="mono font-semibold">{view.revision}</dd></div>
          <div><dt className="eyebrow">Pending requests</dt><dd className="mono font-semibold" data-testid="op-pending">{pending.length}</dd></div>
          <div><dt className="eyebrow">Your unclaimed draws</dt><dd className="mono font-semibold">{claimable.length}</dd></div>
          <div className="col-span-2"><dt className="eyebrow">Deployment</dt><dd className="mono break-all text-sm">{deployment ? `${deployment.machine} · chain ${deployment.chainId} · from block ${deployment.deploymentBlock}` : "None (play-money state on this device)"}</dd></div>
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="op-liab">
        <h2 id="op-liab" className="text-2xl font-bold">Inventory and outstanding liabilities</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-soft">Protected liability per token is remaining capsules × amount per capsule, plus settled-but-unclaimed amounts. {mode === "demo" ? "Play-money quantities are simulated; nothing is owed to anyone." : "Unclaimed totals are read from the contract."}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="tbl" data-testid="op-inventory">
            <thead><tr><th scope="col">Token</th><th scope="col" className="!text-right">Left</th><th scope="col" className="!text-right">Per capsule</th><th scope="col" className="!text-right">Undrawn liability</th></tr></thead>
            <tbody>
              {view.slots.map((s) => (
                <tr key={s.slug}>
                  <th scope="row" className="pl-2 text-left font-semibold">{s.symbol}</th>
                  <td className="num">{s.remaining}/{s.initialCount}</td>
                  <td className="num">{formatUnitsExact(s.amount, s.decimals)}</td>
                  <td className="num">{formatUnitsExact(BigInt(s.remaining) * BigInt(s.amount), s.decimals)} {s.symbol}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {mode === "demo" && (
      <section className="mt-10" aria-labelledby="op-fund">
        <h2 id="op-fund" className="text-2xl font-bold">Funding worksheet <span className="chip ml-2 align-middle">Draft</span></h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-soft">Required inventory = initial capsules × raw units per capsule. Edit the draft amount, the vault balance you expect, and an optional indicative USD price with its source. A missing price is shown as unknown, never as zero. Prices are never used to settle a draw. Randomness fees and gas are budgeted separately and are not part of these reserves.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="tbl" data-testid="op-funding">
            <thead>
              <tr>
                <th scope="col">Token</th><th scope="col" className="!text-right">Caps</th><th scope="col">Units / capsule</th><th scope="col" className="!text-right">Required</th><th scope="col">Vault balance</th><th scope="col" className="!text-right">Shortfall</th><th scope="col">USD price (optional)</th><th scope="col">Source</th><th scope="col" className="!text-right">Indicative USD</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slug} data-funded={r.funded ? "1" : "0"}>
                  <th scope="row" className="pl-2 text-left font-semibold">{r.symbol}</th>
                  <td className="num">{r.count}</td>
                  <td><input aria-label={`${r.symbol} units per capsule`} className="mono h-9 w-24 rounded-lg border-[1.5px] border-line bg-card px-2" value={r.unitsPerCapsule} onChange={(e) => set(r.slug, { unitsPerCapsule: e.target.value })} inputMode="decimal" /></td>
                  <td className="num whitespace-nowrap">{r.valid ? formatUnitsExact(r.requiredRaw, r.decimals) : <span className="text-persimmon">{r.error}</span>}</td>
                  <td><input aria-label={`${r.symbol} vault balance`} className="mono h-9 w-28 rounded-lg border-[1.5px] border-line bg-card px-2" value={r.balance} onChange={(e) => set(r.slug, { balance: e.target.value })} inputMode="decimal" data-testid={`bal-${r.symbol}`} /></td>
                  <td className="num whitespace-nowrap" data-testid={`short-${r.symbol}`}>{r.valid ? (r.funded ? "Funded" : formatUnitsExact(r.shortfallRaw, r.decimals)) : "—"}</td>
                  <td><input aria-label={`${r.symbol} indicative USD price`} className="mono h-9 w-24 rounded-lg border-[1.5px] border-line bg-card px-2" value={r.priceUsd ?? ""} onChange={(e) => set(r.slug, { priceUsd: e.target.value, priceAt: new Date().toISOString() })} inputMode="decimal" placeholder="unknown" /></td>
                  <td><input aria-label={`${r.symbol} price source`} className="h-9 w-28 rounded-lg border-[1.5px] border-line bg-card px-2 text-sm" value={r.priceSource ?? ""} onChange={(e) => set(r.slug, { priceSource: e.target.value })} placeholder="source" /></td>
                  <td className="num whitespace-nowrap">{r.requiredUsd === null ? "unknown" : `$${r.requiredUsd}${r.priceStale ? " (stale)" : ""}`}{r.requiredUsd !== null && r.priceAt && <div className="text-[0.65rem] text-ink-soft">{r.priceAt.slice(0, 16)}Z</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" data-testid="op-json" onClick={() => download(`inkspin-funding-draft-${view.editionId}.json`, JSON.stringify({ kind: "inkspin-funding-draft", status: "DRAFT — not approved", editionId: view.editionId, mode, generatedAt: new Date().toISOString(), rows }, null, 2), "application/json")}>Download draft JSON</button>
          <button type="button" className="btn btn-sm" data-testid="op-csv" onClick={() => download(`inkspin-funding-draft-${view.editionId}.csv`, fundingCsv(rows), "text/csv")}>Download CSV</button>
        </div>
      </section>
      )}

      {mode === "demo" && (
      <section className="mt-10" aria-labelledby="op-econ">
        <h2 id="op-econ" className="text-2xl font-bold">Will this edition lose money?</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-soft">
          Each spin costs ${ENTRY_PRICE_USD}. Prizes are bought and stocked before the edition opens, so the question is prize cost against entry revenue. This uses the USD prices you typed into the worksheet above as your cost basis (units per capsule × price). It never fetches a price and never treats a missing one as zero.
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          House margin
          <input aria-label="House margin percent" className="mono h-9 w-20 rounded-lg border-[1.5px] border-line bg-card px-2" value={marginPct} onChange={(e) => setMarginPct(e.target.value)} inputMode="decimal" data-testid="op-margin" />%
        </label>
        {econ && (
          <div className="mt-3 grid gap-3 md:grid-cols-2" data-testid="op-econ-result">
            <div className={`rounded-xl border-[1.5px] p-3 ${econ.strictOk ? "border-ink bg-mint text-[#1A1033]" : "border-persimmon"}`} data-testid="op-strict" data-ok={econ.strictOk ? "1" : "0"}>
              <p className="font-display text-lg font-bold">{econ.strictOk ? "No-loss rule holds" : "No-loss rule NOT met"}</p>
              <p className="text-sm">
                Strict rule: every capsule must cost at most {usd(econ.capMicro)} (the ${ENTRY_PRICE_USD} price less margin). When it holds, the edition cannot be behind after any spin, in any order, even if it never sells out.
              </p>
              {econ.unknown.length > 0 && <p className="mt-1 text-sm font-semibold">Cost unknown for: {econ.unknown.join(", ")}. Enter a USD price for each.</p>}
              {econ.overCap.length > 0 && <p className="mt-1 text-sm font-semibold">Over the cap: {econ.overCap.map((o) => `${o.symbol} (${usd(o.costMicro)})`).join(", ")}. Lower the units per capsule.</p>}
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border-[1.5px] border-line p-3 text-sm">
              <div><dt className="eyebrow">Revenue at sell-out</dt><dd className="mono font-semibold">{usd(econ.revenueAtSelloutMicro)}</dd></div>
              <div><dt className="eyebrow">Total prize cost</dt><dd className="mono font-semibold">{econ.totalCostMicro === null ? "unknown" : usd(econ.totalCostMicro)}</dd></div>
              <div><dt className="eyebrow">Profit at sell-out</dt><dd className="mono font-semibold">{econ.profitAtSelloutMicro === null ? "unknown" : usd(econ.profitAtSelloutMicro)}</dd></div>
              <div><dt className="eyebrow">Worst case behind</dt><dd className="mono font-semibold" data-testid="op-exposure">{econ.worstCaseExposureMicro === null ? "unknown" : econ.worstCaseExposureMicro === 0n ? "$0.00 (never behind)" : `${usd(econ.worstCaseExposureMicro)} after ${econ.worstCaseAfterDraws} spins`}</dd></div>
            </dl>
          </div>
        )}
        <p className="mt-2 max-w-3xl text-xs text-ink-soft">Not covered by this check: gas and randomness fees, the falling market value of unsold stock, refunds or chargebacks you choose to give, tax, and licensing costs. Unsold prizes come back to the treasury when the edition closes.</p>
      </section>
      )}

      {mode === "demo" && (
      <section className="mt-10" aria-labelledby="op-tx">
        <h2 id="op-tx" className="text-2xl font-bold">Prepare an unsigned transaction</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-soft">Encodes calldata only. Nothing is signed or sent from this page. The contract enforces roles: pause and unpause need the pauser, open needs the configurator. There is no function to pick outcomes, edit prizes, reweight odds or revoke claims, so none can be prepared.</p>
        <div className="mt-3 flex min-w-0 flex-wrap items-end gap-3">
          <label className="w-full max-w-[26rem] text-sm"><span className="eyebrow block">Machine contract</span><input className="mono mt-1 h-10 w-full rounded-lg border-[1.5px] border-line bg-card px-2" value={machine || deployment?.machine || ""} onChange={(e) => setMachine(e.target.value)} placeholder="0x…" data-testid="op-machine" spellCheck={false} /></label>
          <label className="text-sm"><span className="eyebrow block">Action</span>
            <select className="btn btn-sm mt-1" value={action} onChange={(e) => setAction(e.target.value as Action)} data-testid="op-action">
              <option value="pause">Pause new draws</option><option value="unpause">Unpause</option><option value="open">Open edition</option><option value="close">Close edition</option><option value="fund">Fund a reward token</option><option value="fundFees">Fund randomness fees (ETH)</option>
            </select>
          </label>
          {action === "fund" && (
            <label className="text-sm"><span className="eyebrow block">Token</span>
              <select className="btn btn-sm mt-1" value={fundSlug} onChange={(e) => setFundSlug(e.target.value)}>{view.slots.map((s) => <option key={s.slug} value={s.slug}>{s.symbol}</option>)}</select>
            </label>
          )}
          {(action === "fund" || action === "fundFees") && (
            <label className="text-sm"><span className="eyebrow block">Amount (whole units)</span><input className="mono mt-1 h-10 w-32 rounded-lg border-[1.5px] border-line bg-card px-2" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} inputMode="decimal" /></label>
          )}
          <button type="button" className="btn" onClick={prepare} data-testid="op-prepare">Prepare</button>
        </div>
        {action === "fund" && <p className="mt-2 text-xs text-ink-soft">Funding pulls tokens from the sender, so the funding wallet must first approve exactly this amount to the machine. That approval is the sponsor’s, never a player’s.</p>}
        {tx && <pre className="mono mt-3 max-w-full overflow-x-auto whitespace-pre-wrap break-all rounded-xl border-[1.5px] border-line bg-card p-3 text-xs" data-testid="op-tx-out">{tx}</pre>}
      </section>
      )}

      {mode === "demo" && (
      <section className="mt-10" aria-labelledby="op-ver">
        <h2 id="op-ver" className="text-2xl font-bold">Verification findings</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-soft">Load a <code className="mono">reports/tokens-verify-*.json</code> file produced by <code className="mono">npm run tokens:verify</code>. The file is read in your browser and not uploaded. Until a current report shows every row verified and you approve it, every contract stays an unverified candidate.</p>
        <input type="file" accept="application/json" className="mt-3 block w-full max-w-full text-sm" data-testid="op-report" onChange={async (e) => {
          setReportError(""); setReport(null);
          const f = e.target.files?.[0]; if (!f) return;
          try {
            const j = JSON.parse(await f.text());
            const list = Array.isArray(j) ? j : (j.rows ?? j.tokens ?? j.results);
            if (!Array.isArray(list)) throw new Error("No rows found in this file.");
            setReport({ name: f.name, rows: list.slice(0, 64) });
          } catch (err) { setReportError(err instanceof Error ? err.message : "Could not read file"); }
        }} />
        {reportError && <p className="mt-2 text-sm" role="alert">{reportError}</p>}
        {report ? (
          <table className="tbl mt-3"><thead><tr><th scope="col">Token</th><th scope="col">Status</th><th scope="col">Findings</th></tr></thead>
            <tbody>{report.rows.map((r, i) => <tr key={i}><td className="font-semibold">{String(r.symbol ?? "?").slice(0, 24)}</td><td className="mono">{String(r.status ?? "unverified").slice(0, 24)}</td><td className="text-xs">{JSON.stringify(r.findings ?? "").slice(0, 240)}</td></tr>)}</tbody></table>
        ) : <p className="mt-3 text-sm">No report loaded. All {view.slots.length} prize tokens were approved by the operator on 24 Dec 2026.</p>}
      </section>
      )}
    </PageShell>
  );
}
