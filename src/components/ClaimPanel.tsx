"use client";

import { useState } from "react";
import type { DrawReceipt } from "@/domain/types";
import { formatAmount } from "@/domain/units";
import { useEdition } from "./EditionProvider";

/**
 * Claim a settled reward. Claims are never signed automatically: the player (or anyone,
 * paying gas on their behalf) presses the button, and the contract pays only the bound winner.
 */
export function ClaimPanel({ receipt }: { receipt: DrawReceipt }) {
  const { engine, snapshot } = useEdition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (receipt.mode === "demo" || !engine.claim) return null;
  const slot = snapshot.view.slots[receipt.slotIndex ?? 0];
  const amount = receipt.amount ? formatAmount(receipt.amount, slot.decimals, slot.symbol) : "";

  if (receipt.status === "claimed") {
    return (
      <p className="mt-4 rounded-xl bg-lilac p-3 text-sm" data-testid="claim-done">
        <strong>Claimed.</strong> {amount} was transferred to the winning wallet.
      </p>
    );
  }
  if (receipt.status !== "settled") return null;
  return (
    <div className="mt-4 rounded-xl border-[1.5px] border-ink p-3 text-sm" data-testid="claim-panel">
      <p>
        <strong>Claimable:</strong> {amount}. Claiming sends one transaction to the machine contract{snapshot.deployment ? ` (${snapshot.deployment.machine.slice(0, 10)}…)` : ""}. It pays only the winning wallet. You pay the network gas for this transaction; the prize itself was stocked in the machine before you paid. It stays claimable even if new draws are paused or the edition has ended.
      </p>
      <button
        type="button"
        className="btn btn-primary mt-3 !min-h-11 !text-base"
        disabled={busy}
        data-testid="claim-button"
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await engine.claim!(receipt.id);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Claim failed. Nothing was consumed; you can try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Claiming…" : `Claim ${amount}`}
      </button>
      {error && (
        <p className="mt-2 text-sm" role="alert" data-testid="claim-error">
          {error} The claim is still yours; you can retry.
        </p>
      )}
    </div>
  );
}
