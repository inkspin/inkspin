"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MODE_BADGE } from "@/adapters/types";
import { CAPSULE_COLORS, hashString } from "@/art/palette";
import { Stamp } from "@/art/Stamp";
import type { DrawReceipt } from "@/domain/types";
import { collectionOf, isInFlight, isUnopened } from "@/lib/collection";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { CapsuleReveal } from "@/machine/CapsuleReveal";
import { type MachinePhase, MachineStage } from "@/machine/MachineStage";
import { ClaimPanel } from "./ClaimPanel";
import { useEdition } from "./EditionProvider";
import { OddsList } from "./OddsList";
import { Sheet } from "./Sheet";

const DIAL_MS = 920;

const STATUS_COPY: Record<string, string> = {
  swapping: "Paying with ETH: approve the swap for 5 USDC in your wallet first.",
  signing: "Waiting for your wallet. Check the request before you approve it.",
  confirming: "Request sent. Waiting for the network to include it.",
  randomness: "Draw accepted. Waiting for the randomness provider.",
  finalizing: "Random word received. Settling the draw on chain.",
  stalled: "The randomness request is overdue, so this draw cannot settle normally. Contact support; new spins are stopped.",
};

/**
 * The hero: machine + one primary action, sharing a single state machine and lock.
 * Works identically for every mode; only the engine behind `useEdition` differs.
 */
export function PlayPanel({ chainExtras }: { chainExtras?: (receipt: DrawReceipt) => ReactNode }) {
  const { mode, engine, snapshot } = useEdition();
  const { view, draws, ready, blocked, warning } = snapshot;
  const reducedMotion = usePrefersReducedMotion();

  const [phase, setPhase] = useState<MachinePhase>("idle");
  const [active, setActive] = useState<DrawReceipt | null>(null);
  const [revealing, setRevealing] = useState<DrawReceipt | null>(null);
  const [revealAnimated, setRevealAnimated] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [oddsOpen, setOddsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  // Pay with ETH (Ink only): the site swaps ETH for exactly the missing USDC, signed by the player.
  const [payWith, setPayWith] = useState<"usdc" | "eth">("usdc");
  const [payChosen, setPayChosen] = useState(false);
  const [ethQuote, setEthQuote] = useState<{ need: string; eth?: string; usd?: number; error?: string } | null>(null);
  const walletInfo = snapshot.wallet;
  const canPayEth = mode === "ink" && Boolean(walletInfo?.connected && !walletInfo.wrongChain);
  const shortOnUsdc = Boolean(walletInfo?.entryBalance !== undefined && BigInt(walletInfo.entryBalance) < BigInt(view.entry.raw));
  useEffect(() => {
    if (!payChosen && canPayEth) setPayWith(shortOnUsdc ? "eth" : "usdc");
  }, [payChosen, canPayEth, shortOnUsdc]);
  useEffect(() => {
    if (!canPayEth || payWith !== "eth" || !walletInfo?.address) return;
    let alive = true;
    const load = () =>
      fetch("/api/spin/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: walletInfo.address }), cache: "no-store" })
        .then(async (r) => {
          const j = await r.json();
          if (!alive) return;
          setEthQuote(r.ok ? { need: j.need, eth: j.purchase?.amountIn, usd: j.purchase?.usdIn } : { need: "?", error: j.error ?? "ETH price unavailable." });
        })
        .catch(() => alive && setEthQuote({ need: "?", error: "ETH price unavailable." }));
    void load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [canPayEth, payWith, walletInfo?.address]);
  const lock = useRef(false);

  const unopened = useMemo(() => draws.find(isUnopened) ?? null, [draws]);
  const inflight = useMemo(() => draws.find(isInFlight) ?? null, [draws]);
  const collection = useMemo(() => collectionOf(draws), [draws]);

  // Reset local presentation when the mode (engine) changes.
  useEffect(() => {
    lock.current = false;
    setPhase("idle");
    setActive(null);
    setRevealing(null);
    setError(null);
  }, [engine]);

  // Recovery + cross-tab sync: an unopened capsule always waits in the tray; an in-flight
  // chain draw always shows the calm waiting state. Never while our own animation runs.
  useEffect(() => {
    if (!ready || lock.current) return;
    if (phase === "idle" || phase === "waiting") {
      if (unopened) {
        setActive(unopened);
        if (phase === "waiting") {
          setPhase("dropping");
        } else {
          setPhase("tray");
        }
      } else if (inflight && phase === "idle") {
        setActive(inflight);
        setPhase("waiting");
      } else if (!inflight && phase === "waiting") {
        setPhase("idle");
        setActive(null);
      }
    } else if (phase === "tray" && !unopened && !revealing) {
      // Opened or reset in another tab.
      setPhase("idle");
      setActive(null);
    }
  }, [ready, unopened, inflight, phase, revealing]);

  // A new machine state supersedes an old error message.
  useEffect(() => {
    setError(null);
  }, [blocked]);

  const canSpin = ready && !blocked && phase === "idle";

  const spin = useCallback(async () => {
    if (lock.current || !canSpin) return;
    lock.current = true;
    setError(null);
    setPhase("spinning");
    setAnnounce("Turning the dial.");
    const started = performance.now();
    try {
      const receipt = await engine.requestDraw({ payWith: canPayEth ? payWith : "usdc" });
      const wait = reducedMotion ? 0 : Math.max(0, DIAL_MS - (performance.now() - started));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      setActive(receipt);
      if (receipt.status === "settled" || receipt.status === "claimed") {
        setPhase("dropping");
      } else {
        setPhase("waiting");
        setAnnounce(STATUS_COPY[receipt.status] ?? "Draw in progress.");
      }
    } catch (e) {
      setPhase("idle");
      setActive(null);
      const msg = e instanceof Error ? e.message : "The draw could not be started.";
      setError(msg);
      setAnnounce(msg);
    } finally {
      lock.current = false;
    }
  }, [canSpin, engine, reducedMotion, canPayEth, payWith]);

  const onDropDone = useCallback(() => {
    setPhase((p) => (p === "dropping" ? "tray" : p));
    setAnnounce("A capsule is in the tray. Open capsule to see what is inside.");
  }, []);

  const openCapsule = useCallback(() => {
    if (phase !== "tray" || !active) return;
    setRevealing(active);
    setRevealAnimated(!reducedMotion);
    setPhase("opened");
    void engine.markOpened(active.id);
  }, [active, engine, phase, reducedMotion]);

  const revealSlot = revealing?.slotIndex !== undefined ? view.slots[revealing.slotIndex] : null;
  // Progress as it will be once this capsule counts as opened.
  const collectedAfter = revealing?.slug ? collection.size + (collection.has(revealing.slug) ? 0 : 1) : collection.size;

  useEffect(() => {
    if (revealing && revealSlot) {
      const fresh = (revealing.pullNumber ?? 1) === 1;
      setAnnounce(`${revealSlot.symbol}, ${revealSlot.tier}. ${fresh ? "New stamp" : `Already collected, pull number ${revealing.pullNumber}`}.`);
    }
  }, [revealing, revealSlot]);

  const closeReveal = useCallback(() => {
    setRevealing(null);
    setActive(null);
    setPhase("idle");
  }, []);

  const capsuleColor = CAPSULE_COLORS[hashString(active?.id ?? "x") % CAPSULE_COLORS.length];
  const complete = view.status === "complete";
  const demo = mode === "demo";
  const loaded = demo || view.source.kind === "block";

  let cta: ReactNode;
  if (phase === "tray") {
    cta = (
      <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={openCapsule} data-testid="cta">
        Open capsule
      </button>
    );
  } else if (complete && phase === "idle") {
    cta = (
      <button type="button" className="btn btn-primary w-full sm:w-auto" disabled data-testid="cta">
        Edition complete
      </button>
    );
  } else {
    const busy = phase === "spinning" || phase === "dropping" || phase === "waiting";
    cta = (
      <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={spin} disabled={!canSpin} data-testid="cta">
        {busy ? (phase === "waiting" ? "Draw in progress" : "Spinning…") : `Spin · ${view.entry.usdLabel}`}
      </button>
    );
  }

  const liveActive = active ? (draws.find((d) => d.id === active.id) ?? active) : null;
  const statusLine =
    error ??
    (phase === "spinning" && inflight ? (STATUS_COPY[inflight.status] ?? null) : null) ??
    (phase === "waiting" && (inflight ?? liveActive) ? (STATUS_COPY[(inflight ?? liveActive)!.status] ?? "Draw in progress.") : null) ??
    (phase === "idle" && blocked && !complete ? blocked : null);

  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-5" aria-label="The machine">
      <div className="grid items-center gap-x-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:grid-rows-[auto_auto_1fr]">
        <div className="pt-4 md:col-start-1 md:row-start-1 md:self-end md:pt-10">
          <p className="eyebrow flex flex-wrap items-center gap-2">
            <span>
              {view.name} · {view.number}
            </span>
            <span className={`chip md:hidden ${demo ? "chip-demo" : "chip-test"}`} data-testid="mode-chip">{MODE_BADGE[mode]}</span>
          </p>
          <h1 className="mt-1 text-[1.7rem] font-extrabold leading-[1.02] sm:text-4xl md:mt-3 md:text-[3.4rem]">
            Spin the machine. <span className="text-violet">Collect Ink.</span>
          </h1>
          <p className="mt-3 hidden max-w-md text-lg text-ink-soft md:block">
            {view.slots.length} tokens. {loaded ? `${view.totalInitial} capsules. ` : ""}One Inkbook. {view.entry.usdLabel} a spin: turn the dial, crack a capsule and stamp a two-colour print of an Ink token into your collection.
          </p>
        </div>

        <div className="relative md:col-start-2 md:row-span-3 md:row-start-1">
          <MachineStage
            className="mx-auto block h-auto w-full max-w-[350px] select-none sm:max-w-[420px] md:max-w-[500px]"
            phase={phase}
            remaining={view.totalRemaining}
            initial={view.totalInitial}
            loading={!loaded}
            capsuleColor={capsuleColor}
            canSpin={canSpin}
            reducedMotion={reducedMotion}
            ticketSerial={revealing?.serial}
            editionNumber={view.number}
            onSpin={spin}
            onOpenCapsule={openCapsule}
            onDropDone={onDropDone}
          />
        </div>

        <div className="pb-2 md:col-start-1 md:row-start-2 md:self-start md:pt-6">
          <p className="mono mb-3 text-center text-sm md:text-left" data-testid="remaining">
            {loaded ? (
              <>
                <strong className="text-base">{view.totalRemaining}</strong> of {view.totalInitial} capsules left
              </>
            ) : (
              "Reading the machine on Ink…"
            )}
            {view.source.kind === "block" ? ` · block ${view.source.number}` : ""}
            {view.demoCredits !== undefined && (
              <span data-testid="demo-credits">
                {" "}
                · play balance <strong>${view.demoCredits}</strong>
              </span>
            )}
          </p>
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center md:justify-start">
            {cta}
            <span className={`chip hidden md:inline-flex ${demo ? "chip-demo" : "chip-test"}`} data-testid="mode-chip">{MODE_BADGE[mode]}</span>
          </div>
          {canPayEth && (
            <div className="mt-3 text-sm" data-testid="pay-with">
              <div role="radiogroup" aria-label="Pay with" className="inline-flex rounded-full border-[1.5px] border-ink p-0.5">
                {(["usdc", "eth"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={payWith === opt}
                    className={`min-h-9 rounded-full px-3 font-semibold ${payWith === opt ? "bg-ink text-paper" : ""}`}
                    onClick={() => {
                      setPayWith(opt);
                      setPayChosen(true);
                    }}
                    data-testid={`pay-${opt}`}
                  >
                    Pay with {opt === "usdc" ? "USDC" : "ETH"}
                  </button>
                ))}
              </div>
              {payWith === "eth" && (
                <p className="mt-2 max-w-md text-ink-soft" data-testid="pay-eth-note">
                  {!ethQuote
                    ? "Getting the ETH price…"
                    : ethQuote.error
                      ? ethQuote.error
                      : ethQuote.need === "0"
                        ? "You already hold enough USDC, so no swap is needed."
                        : `≈ ${(Number(ethQuote.eth) / 1e18).toFixed(5)} ETH ($${ethQuote.usd?.toFixed(2)}). Your wallet asks you to swap it for USDC via KyberSwap, approve exactly ${view.entry.usdLabel}, then spin.`}
                </p>
              )}
              {payWith === "usdc" && shortOnUsdc && <p className="mt-2 text-ink-soft">This wallet holds less than {view.entry.usdLabel} in USDC. Choose Pay with ETH or add USDC.</p>}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 md:justify-start">
            <button type="button" className="inline-flex min-h-11 items-center text-sm font-semibold underline" onClick={() => setOddsOpen(true)} data-testid="odds-link">
              See what’s inside · odds
            </button>
            <Link href="/inkbook" className="inline-flex min-h-11 items-center text-sm font-semibold underline">
              View my Inkbook ({collection.size}/{view.slots.length})
            </Link>
            {demo && engine.reset && (complete || draws.length > 0) && (
              <button type="button" className="inline-flex min-h-11 items-center text-sm text-ink-soft underline" onClick={() => setConfirmReset(true)} data-testid="reset-link">
                Start over
              </button>
            )}
          </div>
          {statusLine && (
            <p className="mt-2 rounded-xl border-[1.5px] border-line bg-card p-3 text-sm" role="status" data-testid="status-line">
              {statusLine}
              {phase === "waiting" && (
                <button type="button" className="ml-2 underline" onClick={() => void engine.refresh()}>
                  Refresh
                </button>
              )}
              {phase === "waiting" && inflight?.status === "finalizing" && engine.finalize && (
                <button type="button" className="ml-2 underline" data-testid="finalize" onClick={() => engine.finalize!(inflight.id).catch((e) => setError(e instanceof Error ? e.message : "Could not finalize"))}>
                  Finalize now (you pay gas)
                </button>
              )}
              {phase === "waiting" && inflight?.status === "stalled" && engine.flagStalled && view.status !== "halted" && (
                <button type="button" className="ml-2 underline" data-testid="flag-stalled" onClick={() => engine.flagStalled!(inflight.id).catch((e) => setError(e instanceof Error ? e.message : "Could not flag"))}>
                  Flag the overdue request
                </button>
              )}
              {inflight?.chain?.requestId && <span className="mono ml-2 text-xs text-ink-soft">request #{inflight.chain.requestId}</span>}
            </p>
          )}
          {warning && warning !== blocked && (
            <p className="mt-2 rounded-xl border-[1.5px] border-persimmon bg-card p-3 text-sm" role="alert" data-testid="warning">
              {warning}
            </p>
          )}
        </div>
      </div>

      {/* collectible strip along the base */}
      <ul className="mx-auto mt-3 flex max-w-full gap-2 overflow-x-auto pb-2 md:mt-1 lg:justify-between lg:overflow-visible" aria-label="Stamps in this edition" data-testid="stamp-strip">
        {view.slots.map((s) => {
          const got = collection.get(s.slug);
          return (
            <li key={s.slug} className="shrink-0">
              <Link href={`/token/${s.slug}`} className="block rounded-md" aria-label={`${s.symbol}${got ? `, collected ×${got.count}` : ", not collected yet"}. Details`}>
                <Stamp index={s.index} tier={s.tier} symbol={s.symbol} locked={!got} bare className={`h-auto w-[52px] lg:w-[62px] ${got ? "stamp-shadow" : ""}`} />
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="sr-only-live" aria-live="polite" role="status" data-testid="live">
        {announce}
      </p>

      {revealing && revealSlot && (
        <CapsuleReveal
          open
          onClose={closeReveal}
          receipt={revealing}
          slot={revealSlot}
          capsuleColor={capsuleColor}
          collected={collectedAfter}
          totalStamps={view.slots.length}
          totalCapsules={view.totalInitial}
          animate={revealAnimated}
          extra={chainExtras?.(revealing) ?? <ClaimPanel receipt={draws.find((d) => d.id === revealing.id) ?? revealing} />}
        />
      )}

      <Sheet open={oddsOpen} onOpenChange={setOddsOpen} title="What’s inside" description="A finite bag drawn without replacement. Every remaining capsule is equally likely." wide testId="odds-sheet">
        <OddsList view={view} compact />
        <div className="mt-4 flex justify-end">
          <Link href="/odds" className="btn btn-sm">
            Full odds table
          </Link>
        </div>
      </Sheet>

      <Sheet open={confirmReset} onOpenChange={setConfirmReset} title="Start over?" description="This clears this device’s play-money draws and Inkbook and refills the machine with 200 capsules. It cannot be undone.">
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={() => setConfirmReset(false)}>
            Keep my run
          </button>
          <button
            type="button"
            className="btn btn-primary !min-h-11 !text-base"
            data-testid="reset-confirm"
            onClick={async () => {
              await engine.reset?.();
              setConfirmReset(false);
              closeReveal();
            }}
          >
            Start a fresh run
          </button>
        </div>
      </Sheet>
    </section>
  );
}
