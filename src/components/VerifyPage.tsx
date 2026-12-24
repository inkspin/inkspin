"use client";

import { useEffect, useMemo, useState } from "react";
import { MODE_LABEL } from "@/adapters/types";
import { FIRST_PRESS } from "@/domain/manifest";
import { applyDraw } from "@/domain/inventory";
import { type ReplayStep, replayLedger } from "@/domain/replay";
import { useEdition } from "./EditionProvider";
import { PageShell } from "./PageShell";
import { ModeChip } from "./TopBar";

interface Outcome {
  kind: "match" | "mismatch" | "unsupported" | "missing";
  headline: string;
  detail: string;
  step?: ReplayStep;
  proof: string;
  links?: { label: string; href: string }[];
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`mono inline-flex h-6 min-w-16 items-center justify-center rounded-full border-[1.5px] border-ink px-2 text-xs font-bold ${ok ? "bg-mint text-[#1A1033]" : "bg-persimmon text-[#1A1033]"}`}>
      {ok ? "MATCH" : "MISMATCH"}
    </span>
  );
}

export function VerifyPage() {
  const { snapshot, mode, engine } = useEdition();
  const { view, draws } = snapshot;
  const [id, setId] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("id");
    if (q) setId(q);
  }, []);

  const initialCounts = useMemo(() => view.slots.map((s) => s.initialCount), [view.slots]);

  async function run() {
    setBusy(true);
    setOutcome(null);
    try {
      const target = id.trim();
      if (mode === "demo") {
        const res = replayLedger(initialCounts, draws);
        const step = res.steps.find((s) => s.id === target);
        if (!step) {
          setOutcome({ kind: "missing", headline: "No such draw in this device’s play-money ledger", detail: "Play-money draws exist only in this browser. Paste an identifier from your Activity page.", proof: "Nothing was checked." });
        } else {
          setOutcome({
            kind: step.ok ? "match" : "mismatch",
            headline: step.ok ? "Selection reproduced from the local ledger" : "The stored receipt does not match the replay",
            detail: "Every earlier draw in this run was replayed from the 200-capsule starting inventory to rebuild the counts just before this draw, then the slot was recomputed from the recorded index.",
            step,
            proof: "Play-money draws use this browser’s Web Crypto random source. There is no provider proof and nothing on a chain, so this only shows the receipt is consistent with the local ledger. It is not independent verification.",
          });
        }
      } else {
        const { verifyChainDraw } = await import("@/adapters/chain/verify");
        setOutcome(await verifyChainDraw(engine, target));
      }
    } catch (e) {
      setOutcome({ kind: "unsupported", headline: "Could not verify", detail: e instanceof Error ? e.message : "Unknown error", proof: "Nothing was checked." });
    } finally {
      setBusy(false);
    }
  }

  // Worked example, computed from the real manifest with the real algorithm.
  const example = useMemo(() => {
    const counts = FIRST_PRESS.slots.map((s) => s.initialCount);
    const first = applyDraw(counts, 5);
    const second = applyDraw(first.counts, 198);
    return { first, second };
  }, []);

  return (
    <PageShell
      eyebrow="Receipt verifier"
      title="Verify a draw"
      aside={<ModeChip mode={mode} className="lg:hidden" />}
      intro="Rebuild the machine’s inventory just before a draw, recompute which capsule the recorded index selects, and compare it with the receipt."
    >
      <form
        className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <div className="text-sm">
          <span className="eyebrow block">Source</span>
          <span className="mt-1 block font-semibold" data-testid="verify-source">
            {mode === "demo" ? "This device’s play-money ledger" : `${MODE_LABEL[mode]}${snapshot.deployment ? ` · ${snapshot.deployment.machine.slice(0, 10)}… · chain ${snapshot.deployment.chainId}` : ""}`}
          </span>
        </div>
        <label className="flex-1 text-sm">
          <span className="eyebrow block">Draw identifier</span>
          <input className="mono mt-1 h-11 w-full rounded-xl border-[1.5px] border-ink bg-card px-3" value={id} onChange={(e) => setId(e.target.value)} placeholder={mode === "demo" ? "play-…" : "chainId:machine:drawId"} data-testid="verify-input" spellCheck={false} autoComplete="off" />
        </label>
        <button type="submit" className="btn btn-primary !min-h-11 !text-base" disabled={busy || !id.trim()} data-testid="verify-run">
          {busy ? "Checking…" : "Verify draw"}
        </button>
      </form>
      <p className="mt-2 text-sm text-ink-soft">Switch mode from the wallet menu to verify against a different supported deployment.</p>

      {outcome && (
        <section className="card mt-5 p-4" data-testid="verify-result" data-kind={outcome.kind} aria-live="polite">
          <div className="flex flex-wrap items-center gap-3">
            {outcome.kind === "match" && <Mark ok />}
            {outcome.kind === "mismatch" && <Mark ok={false} />}
            {(outcome.kind === "unsupported" || outcome.kind === "missing") && <span className="mono inline-flex h-6 items-center rounded-full border-[1.5px] border-ink px-2 text-xs font-bold">NOT VERIFIED</span>}
            <h2 className="text-xl font-bold">{outcome.headline}</h2>
          </div>
          <p className="mt-2 text-sm">{outcome.detail}</p>
          {outcome.step && (
            <>
              <table className="tbl mt-3">
                <thead>
                  <tr>
                    <th scope="col">Check</th>
                    <th scope="col">Recomputed</th>
                    <th scope="col">Receipt</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {outcome.step.checks.map((c) => (
                    <tr key={c.label}>
                      <td>{c.label}</td>
                      <td className="mono">{c.expected}</td>
                      <td className="mono">{c.actual}</td>
                      <td>
                        <Mark ok={c.ok} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mono mt-3 break-all text-xs text-ink-soft">counts before draw: [{outcome.step.countsBefore.join(", ")}]</p>
            </>
          )}
          {outcome.links && outcome.links.length > 0 && (
            <p className="mt-3 text-sm">
              {outcome.links.map((l) => (
                <a key={l.href} href={l.href} className="mr-3 underline" target="_blank" rel="noreferrer noopener">
                  {l.label}
                </a>
              ))}
            </p>
          )}
          <p className="mt-3 rounded-xl bg-lilac p-3 text-sm">
            <strong>About the randomness:</strong> {outcome.proof}
          </p>
        </section>
      )}

      <section className="prose-ink mt-10 max-w-3xl">
        <h2>How the selection works</h2>
        <ol>
          <li>Slots are kept in one fixed order. Each has a count of capsules left.</li>
          <li>A uniform whole number <code>index</code> is drawn with <code>0 ≤ index &lt; capsules left</code>.</li>
          <li>Walk the slots in order adding up their counts. The first slot whose running total is strictly greater than the index wins. That slot’s count drops by one.</li>
        </ol>
        <h3>Worked example (a 200-capsule machine)</h3>
        <p>
          Fresh machine: {FIRST_PRESS.slots.reduce((a, x) => a + x.initialCount, 0)} capsules, {FIRST_PRESS.slots[0].symbol} holds indexes 0–{FIRST_PRESS.slots[0].initialCount - 1}. Suppose the first index is <code>5</code>. The running total after {FIRST_PRESS.slots[0].symbol} is {FIRST_PRESS.slots[0].initialCount}, which is greater than 5, so slot {example.first.slot + 1} ({FIRST_PRESS.slots[0].symbol}) is selected with a chance of {example.first.slotCountBefore}/{example.first.totalBefore}. Now 199 capsules remain and {FIRST_PRESS.slots[0].symbol} reads {FIRST_PRESS.slots[0].initialCount - 1}/199, {FIRST_PRESS.slots[1].symbol} {FIRST_PRESS.slots[1].initialCount}/199 and {FIRST_PRESS.slots.at(-1)!.symbol} {FIRST_PRESS.slots.at(-1)!.initialCount}/199.
        </p>
        <p>
          Suppose the next index is <code>198</code>, the last position. The running total only exceeds 198 at the final slot, so slot {example.second.slot + 1} ({FIRST_PRESS.slots.at(-1)!.symbol}, a gold capsule) is selected with a chance of {example.second.slotCountBefore}/{example.second.totalBefore}, and that token’s count drops by one. When a token’s count reaches 0 it is marked “Fully drawn”.
        </p>
        <h3>What this does and does not prove</h3>
        <p>
          Reproducing a selection shows that the recorded index, the inventory before the draw and the result are consistent. It does not by itself prove that the index was random. In chain modes the index comes from a provider’s random word; verifying the provider’s own proof is a separate step, and this page will never show a match for a proof it did not check. The local chain uses a test-only mock provider with no proof at all.
        </p>
        <p>
          An offline verifier with the same algorithm ships with the repository: <code>npm run verify:draw</code>.
        </p>
      </section>
    </PageShell>
  );
}
