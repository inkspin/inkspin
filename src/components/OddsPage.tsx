"use client";

import { codexTokenUrl, explorerTokenUrl } from "@/domain/manifest";
import { shortAddress } from "@/domain/units";
import { useEdition } from "./EditionProvider";
import { OddsList } from "./OddsList";
import { PageShell } from "./PageShell";
import { ModeChip } from "./TopBar";
import { TokenIcon } from "./TokenIcon";

export function OddsPage() {
  const { snapshot, mode } = useEdition();
  const { view } = snapshot;
  const src = view.source;
  return (
    <PageShell
      eyebrow="The inspection window"
      title="Odds"
      aside={<ModeChip mode={mode} className="lg:hidden" />}
      intro={
        <>
          {view.name} · {view.number} is a finite bag of {view.totalInitial} capsules drawn without replacement. Every remaining capsule is equally likely, so a token’s chance on the next pull is its remaining capsules divided by all remaining capsules. Rarity is an edition design choice, not a ranking or an endorsement.
        </>
      }
    >
      <p className="mono text-sm" data-testid="odds-state">
        {view.totalRemaining} of {view.totalInitial} capsules left · revision {view.revision} ·{" "}
        {src.kind === "block" ? `last confirmed block ${src.number}` : "state stored on this device"} · status: {view.status === "complete" ? "Edition complete" : view.status}
      </p>
      <OddsList view={view} />

      <h2 className="mt-10 text-2xl font-bold">Contracts and sources</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft">
        The prize token contracts on Ink mainnet (chain 57073), approved by the operator for this edition. Check each one yourself with the links. {mode === "demo" ? "Play-money mode never touches them." : mode === "local" ? "Local chain mode uses mock tokens instead." : ""}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">Contract</th>
              <th scope="col">Status</th>
              <th scope="col">Sources</th>
            </tr>
          </thead>
          <tbody>
            {view.slots.map((s) => (
              <tr key={s.slug}>
                <th scope="row" className="pl-2 text-left font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <TokenIcon slug={s.slug} symbol={s.symbol} size={22} />
                    {s.symbol}
                  </span>
                </th>
                <td className="mono text-xs" title={s.candidateAddress}>
                  <span className="hidden md:inline">{s.candidateAddress}</span>
                  <span className="md:hidden">{shortAddress(s.candidateAddress)}</span>
                </td>
                <td className="whitespace-nowrap text-sm">{s.remaining === 0 ? "Fully drawn" : "Approved"}</td>
                <td className="whitespace-nowrap text-sm">
                  <a className="underline" href={explorerTokenUrl(s.candidateAddress)} target="_blank" rel="noreferrer noopener">
                    Explorer
                  </a>{" "}
                  ·{" "}
                  <a className="underline" href={codexTokenUrl(s.candidateAddress)} target="_blank" rel="noreferrer noopener">
                    Codex
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageShell>
  );
}
