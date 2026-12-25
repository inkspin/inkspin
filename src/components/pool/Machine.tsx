"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import type { PrizeView } from "@/lib/pool/read";
import { poolStore, usePool } from "@/lib/pool/store";
import { playClick, playKnock, playWhoosh } from "@/lib/sound";
import { TokenIcon } from "../TokenIcon";
import { CapsuleLoader } from "./motion";
import { Reveal } from "./Reveal";
import { RARITY_STYLE } from "./ui";

const ITEM = 104; // px per reel cell
const REPS = 10; // strip = prize list repeated, so a stop always travels forward

/**
 * The spin machine. Reels drift while idle, spin while the transaction and the randomness are in
 * flight, and stop one by one on the prizes the contract actually paid. Nothing here decides an
 * outcome: the stop positions come from the settled spin read back from the chain.
 */
export function Machine({ count, onPull, canPull, hint }: { count: number; onPull: () => void; canPull: boolean; hint?: string | null }) {
  const s = usePool();
  const reduced = usePrefersReducedMotion();
  const prizes = s.pool?.prizes ?? [];
  const cur = s.current;
  const spin = cur ? s.player?.spins.find((x) => x.id === cur.id) : undefined;
  const reels = cur?.count ?? count;
  const spinning = s.stage === "pending" || s.stage === "revealing";
  const targets = spin?.state === "settled" ? spin.pulls.map((p) => p.prize.index) : null;
  const refund = spin && (spin.state === "refundable" || spin.state === "refunded");
  const [landed, setLanded] = useState(0);
  const [reveal, setReveal] = useState(false);
  const started = useRef(false);
  // Fit the reels to the window: measure it and size each reel and icon from the space left.
  const windowRef = useRef<HTMLDivElement>(null);
  const [winW, setWinW] = useState(0);
  useEffect(() => {
    const el = windowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWinW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const gap = winW < 360 ? 6 : 12;
  const reelW = winW ? Math.max(44, Math.min(96, Math.floor((winW - gap * (reels - 1)) / reels))) : reels === 5 ? 72 : 96;

  // Fresh spin: reset the landing count, play the start whoosh.
  useEffect(() => {
    if (s.stage === "pending" && !started.current) {
      started.current = true;
      setLanded(0);
      setReveal(false);
      playWhoosh();
    }
    if (s.stage === "idle") started.current = false;
  }, [s.stage]);

  useEffect(() => {
    if (!targets) return;
    if (reduced || landed >= targets.length) {
      const t = setTimeout(() => setReveal(true), reduced ? 0 : 550);
      return () => clearTimeout(t);
    }
  }, [targets, landed, reduced]);

  const onLand = useCallback(() => {
    playKnock(0.8);
    setLanded((n) => n + 1);
  }, []);

  const label =
    s.stage === "checking"
      ? "Checking you can spin…"
      : s.stage === "wallet"
        ? "Confirm the spin in your wallet"
        : s.stage === "pending"
          ? "Spin sent · waiting for Ink"
          : s.stage === "revealing"
            ? refund
              ? "The randomness was missed · your spin is refundable below"
              : targets
                ? landed >= targets.length
                  ? "Here’s what you pulled"
                  : "Revealing…"
                : "Spin accepted · drawing your prizes"
            : canPull
              ? "Pull the lever or press Spin"
              : (hint ?? " ");

  const hot = spinning || s.stage === "wallet";

  return (
    <div className="relative" data-testid="machine" data-stage={s.stage}>
      <div className={`machine-cabinet relative overflow-hidden rounded-[2rem] border border-[#2c1b66] p-4 sm:p-5 ${hot ? "is-hot" : ""}`}>
        {/* marquee */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={`bulb ${spinning ? "bulb-chase" : ""} ${i > 3 ? "hidden sm:block" : ""}`} style={{ animationDelay: `${i * (spinning ? 0.08 : 0.35)}s` }} />
            ))}
          </div>
          <p className="whitespace-nowrap font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#dcd3fa] sm:text-sm sm:tracking-[0.25em]">Ink Prize Pool</p>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={`bulb ${spinning ? "bulb-chase" : ""} ${i < 5 ? "hidden sm:block" : ""}`} style={{ animationDelay: `${(8 - i) * (spinning ? 0.08 : 0.35)}s` }} />
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-stretch gap-3">
          {/* reel window */}
          <div className="reel-window relative flex min-w-0 flex-1 justify-center rounded-2xl p-2 sm:p-3" style={{ height: ITEM * 1.55 + 24 }}>
            <div ref={windowRef} className="flex w-full justify-center" style={{ gap }}>
            {prizes.length > 0 ? (
              Array.from({ length: reels }, (_, i) => (
                <Reel
                  key={`${i}-${reels}`}
                  index={i}
                  prizes={prizes}
                  spinning={spinning && !refund}
                  target={targets ? targets[i] : null}
                  delay={i * 420}
                  reduced={reduced}
                  onLand={onLand}
                  width={reelW}
                />
              ))
            ) : (
              <div className="flex items-center text-[#b9aee0]"><CapsuleLoader label="Loading the reels…" /></div>
            )}
            </div>
            <div className="pointer-events-none absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-mint/60 to-transparent" aria-hidden="true" />
          </div>

          {/* lever */}
          <button
            type="button"
            className={`lever group relative w-10 shrink-0 sm:w-12 ${spinning ? "is-pulled" : ""}`}
            onClick={() => {
              if (!canPull) return;
              playClick();
              onPull();
            }}
            disabled={!canPull}
            aria-label="Pull the lever to spin"
            data-testid="lever"
          >
            <span className="lever-track absolute left-1/2 top-3 bottom-3 w-2 -translate-x-1/2 rounded-full" aria-hidden="true" />
            <span className="lever-arm absolute left-1/2 top-3 -translate-x-1/2" aria-hidden="true">
              <span className="lever-knob block h-9 w-9 rounded-full sm:h-10 sm:w-10" />
            </span>
          </button>
        </div>

        <p className="mt-3 min-h-5 text-center text-sm font-semibold text-[#dcd3fa]" aria-live="polite" data-testid="machine-status">
          {label}
        </p>
      </div>

      {reveal && spin && targets && (
        <Reveal
          spin={spin}
          onClose={() => {
            setReveal(false);
            setLanded(0);
            poolStore().dismissCurrent();
          }}
          onAgain={() => {
            setReveal(false);
            setLanded(0);
            poolStore().dismissCurrent();
            setTimeout(onPull, 50);
          }}
        />
      )}
    </div>
  );
}

function Reel({
  index,
  prizes,
  spinning,
  target,
  delay,
  reduced,
  onLand,
  width,
}: {
  index: number;
  prizes: PrizeView[];
  spinning: boolean;
  target: number | null;
  delay: number;
  reduced: boolean;
  onLand: () => void;
  width: number;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"idle" | "fast" | "stopping" | "landed">("idle");
  const len = prizes.length;
  const offset = (ITEM * 1.55 - ITEM) / 2;

  useEffect(() => {
    if (spinning && phase === "idle") setPhase("fast");
    if (!spinning && target === null && phase !== "idle") {
      setPhase("idle");
      if (strip.current) {
        strip.current.style.transition = "none";
        strip.current.style.transform = "";
      }
    }
  }, [spinning, target, phase]);

  // Stop on the settled prize: freeze where the spin is, then ease forward to the target cell.
  useLayoutEffect(() => {
    if (target === null || phase === "stopping" || phase === "landed") return;
    const el = strip.current;
    if (!el) return;
    const finalY = -(((REPS - 2) * len + target) * ITEM) + offset;
    if (reduced) {
      el.style.animation = "none";
      el.style.transform = `translateY(${finalY}px)`;
      setPhase("landed");
      onLand();
      return;
    }
    const t = setTimeout(() => {
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      el.style.animation = "none";
      el.style.transition = "none";
      el.style.transform = `translateY(${m.m42}px)`;
      void el.offsetHeight; // commit the frozen position before transitioning
      el.style.transition = `transform ${1100 + index * 120}ms cubic-bezier(.12,.86,.24,1.12)`;
      el.style.transform = `translateY(${finalY}px)`;
      setPhase("stopping");
    }, delay);
    return () => clearTimeout(t);
  }, [target, phase, len, offset, delay, index, reduced, onLand]);

  const won = phase === "landed" && target !== null ? prizes[target] : null;
  const cells = Array.from({ length: len * REPS }, (_, i) => prizes[i % len]);
  const size = Math.max(30, Math.min(68, Math.round(width * 0.7)));

  return (
    <div
      className={`reel relative overflow-hidden rounded-xl ${phase === "fast" ? "is-fast" : ""} ${won ? `is-landed rarity-${won.rarity.toLowerCase()}` : ""}`}
      style={{ width, ["--cycle" as string]: `${len * ITEM}px` }}
      data-testid="reel"
      data-phase={phase}
    >
      <div
        ref={strip}
        className={`reel-strip ${phase === "idle" ? "reel-idle" : ""} ${phase === "fast" ? "reel-fast" : ""}`}
        style={{ animationDelay: phase === "idle" ? `${-index * 1.7}s` : undefined, animationDuration: phase === "idle" ? `${len * 2.4}s` : undefined }}
        onTransitionEnd={() => {
          if (phase !== "stopping") return;
          setPhase("landed");
          onLand();
        }}
      >
        {cells.map((p, i) => (
          <div key={i} className="flex items-center justify-center" style={{ height: ITEM }}>
            <div className={`reel-tile flex items-center justify-center rounded-2xl border-2 ${RARITY_STYLE[p.rarity].tile}`} style={{ width: Math.min(width - 4, size + 12), height: Math.min(width - 4, size + 12) }}>
              <TokenIcon slug={p.slug} symbol={p.symbol} size={size} className="!rounded-xl !border-0" />
            </div>
          </div>
        ))}
      </div>
      {won && <span className="reel-flash pointer-events-none absolute inset-0" aria-hidden="true" />}
    </div>
  );
}
