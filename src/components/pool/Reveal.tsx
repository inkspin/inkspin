"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { RARITY, type Rarity } from "@/lib/pool/outcome";
import type { SpinView } from "@/lib/pool/read";
import { usePool } from "@/lib/pool/store";
import { playWin } from "@/lib/sound";
import { TokenIcon } from "../TokenIcon";
import { Confetti } from "./Confetti";
import { fmtToken, RarityBadge, RARITY_STYLE } from "./ui";

/** Full-screen reveal of a settled spin: cards flip in one by one, rarer prizes celebrate louder. */
export function Reveal({ spin, onClose, onAgain }: { spin: SpinView; onClose: () => void; onAgain: () => void }) {
  const s = usePool();
  const reduced = usePrefersReducedMotion();
  const close = useRef<HTMLButtonElement>(null);
  const best = useMemo(() => Math.max(...spin.pulls.map((p) => RARITY.indexOf(p.prize.rarity))), [spin]);
  const bestRarity = RARITY[best] as Rarity;
  const confetti = useMemo(() => {
    if (best >= 3) return ["#f6d462", "#ffe9a3", "#ff663f", "#69f1ca", "#ffffff"];
    if (best >= 2) return ["#ff663f", "#ffb199", "#9b7dfb", "#ffffff"];
    if (best >= 1) return ["#7c5cf5", "#b9a6ff", "#69f1ca"];
    return null;
  }, [best]);

  useEffect(() => {
    close.current?.focus();
    const timers = spin.pulls.map((p, i) => setTimeout(() => playWin(RARITY.indexOf(p.prize.rarity)), reduced ? 0 : 250 + i * 260));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", esc);
    };
  }, [spin, reduced, onClose]);

  const headline = best >= 3 ? "LEGENDARY!" : best >= 2 ? "Epic pull!" : best >= 1 ? "Nice, a rare one!" : spin.count > 1 ? "Your pulls" : "Your pull";

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0c0620]/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="reveal-title" data-testid="reveal">
      {best >= 3 && !reduced && <div className="legend-rays pointer-events-none absolute inset-0" aria-hidden="true" />}
      {confetti && !reduced && <Confetti colors={confetti} count={best >= 3 ? 220 : best >= 2 ? 150 : 90} />}
      <div className="reveal-panel relative w-full max-w-3xl rounded-[2rem] border border-[#2c1b66] bg-[#140b2b] p-6 text-[#f1ecff] shadow-2xl sm:p-8">
        <p className="eyebrow !text-[#b9aee0]">Spin #{spin.id} · paid to your wallet</p>
        <h2 id="reveal-title" className={`mt-1 font-display text-4xl font-extrabold tracking-tight sm:text-5xl ${best >= 3 ? "text-shimmer-gold" : ""}`} style={best < 3 ? { color: RARITY_STYLE[bestRarity].glow } : undefined}>
          {headline}
        </h2>
        <ul className={`mt-6 grid gap-4 ${spin.count === 1 ? "mx-auto max-w-xs grid-cols-1" : spin.count === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-5"}`} data-testid="reveal-prizes">
          {spin.pulls.map((p, i) => {
            const r = RARITY_STYLE[p.prize.rarity];
            return (
              <li key={p.pull} className="prize-card-wrap" style={{ animationDelay: reduced ? "0ms" : `${150 + i * 260}ms` }}>
                <div className={`prize-card relative flex flex-col items-center overflow-hidden rounded-3xl border-2 px-3 pb-4 pt-5 text-center rarity-${p.prize.rarity.toLowerCase()}`} style={{ borderColor: r.glow, boxShadow: `0 0 0 1px ${r.glow}33, 0 18px 50px -12px ${r.glow}aa` }}>
                  <span className="card-shine pointer-events-none absolute inset-0" aria-hidden="true" />
                  {p.prize.rarity !== "Common" && <span className="card-sparkles pointer-events-none absolute inset-0" aria-hidden="true" />}
                  <div className="relative">
                    <span className="absolute -inset-3 rounded-full blur-xl" style={{ background: `${r.glow}55` }} aria-hidden="true" />
                    <TokenIcon slug={p.prize.slug} symbol={p.prize.symbol} size={spin.count === 5 ? 64 : 84} className="relative !rounded-2xl" />
                  </div>
                  <p className="mt-3 font-display text-2xl font-extrabold">{fmtToken(p.prize.amount, p.prize.decimals)}</p>
                  <p className="mono text-xs text-[#b9aee0]">${p.prize.symbol}</p>
                  <RarityBadge rarity={p.prize.rarity} className="mt-2" />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-center text-sm text-[#b9aee0]">Your tokens are already in your wallet. Anyone can recompute this result from the revealed random word.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-primary" onClick={onAgain} disabled={Boolean(s.busy)} data-testid="reveal-again">
            Spin again
          </button>
          <button ref={close} type="button" className="btn !min-h-14 !border-[#dcd3fa] !bg-transparent !px-6 !text-[#f1ecff]" onClick={onClose} data-testid="reveal-close">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
