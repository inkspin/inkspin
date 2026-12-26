"use client";

import { useEffect, useMemo, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { LINEUP } from "@/lib/pool/lineup";
import { usePool } from "@/lib/pool/store";
import { TokenIcon } from "../TokenIcon";
import { pct, RARITY_STYLE, RarityBadge } from "./ui";

const STEPS = [
  ["Connect", "M4 7h16v11H4zM15 12h5"],
  ["Pick 1, 3 or 5", "M5 5h6v6H5zM13 13h6v6h-6z"],
  ["Spin", "M12 4a8 8 0 1 0 8 8M12 4v4"],
  ["Collect", "M6 9h12l-1 10H7zM9 9a3 3 0 0 1 6 0"],
] as const;

/** A capsule runs along the four steps and lights each one as it passes. */
export function StepFlow() {
  return (
    <div className="step-flow relative rounded-3xl border border-line bg-card/80 px-4 py-8 sm:px-8" aria-hidden="true">
      <div className="relative mx-auto flex max-w-3xl items-start justify-between">
        <div className="absolute left-[12%] right-[12%] top-7 h-1 rounded-full bg-lilac">
          <div className="flow-track absolute inset-0 rounded-full" />
          <span className="flow-capsule absolute -top-2 h-5 w-5 rounded-full" />
        </div>
        {STEPS.map(([t, icon], i) => (
          <div key={t} className="relative z-10 flex w-1/4 flex-col items-center text-center">
            <span className="flow-node flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-line bg-card" style={{ animationDelay: `${i * 0.9}s` }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
              </svg>
            </span>
            <span className="mt-3 text-sm font-semibold">{t}</span>
            <span className="mono text-[11px] text-ink-soft">0{i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Illustrates how one pull picks a prize: a random number lands somewhere on the weight bar and
 * the segment it lands in wins. Uses the live published odds when the pool is loaded. The marker
 * positions are an illustration only, not real draws.
 */
export function PullPicker() {
  const s = usePool();
  const reduced = usePrefersReducedMotion();
  const prizes = s.pool?.prizes;
  const segments = useMemo(() => {
    if (prizes?.length) return prizes.map((p) => ({ key: p.index, symbol: p.symbol, slug: p.slug, rarity: p.rarity, odds: p.odds }));
    // Example shape, matching how the pool table is planned: three Commons, then Rare, Epic, Legendary.
    const order = ["HKT", "SENTRY", "MIM", "BEAST", "WIRED", "QUOTRON"];
    const shape: Record<string, [number, "Common" | "Rare" | "Epic" | "Legendary"]> = { HKT: [0.2, "Common"], SENTRY: [0.2, "Common"], MIM: [0.2, "Common"], BEAST: [0.25, "Rare"], WIRED: [0.1, "Epic"], QUOTRON: [0.05, "Legendary"] };
    return order
      .map((sym) => LINEUP.find((t) => t.symbol === sym))
      .filter((t): t is (typeof LINEUP)[number] => Boolean(t))
      .map((t, i) => ({ key: i, symbol: t.symbol, slug: t.slug, rarity: shape[t.symbol][1], odds: shape[t.symbol][0] }));
  }, [prizes]);
  const [pos, setPos] = useState(0.37);
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setPos(Math.random()), 2200);
    return () => clearInterval(t);
  }, [reduced]);
  const tierText = (["Common", "Rare", "Epic", "Legendary"] as const)
    .map((r) => [r, segments.filter((g) => g.rarity === r).reduce((a, g) => a + g.odds, 0)] as const)
    .filter(([, o]) => o > 0)
    .map(([r, o]) => `${r} ${pct(o)}`)
    .join(" · ");
  const ends = segments.map((_, i) => segments.slice(0, i + 1).reduce((a, g) => a + g.odds, 0));
  const hitIndex = ends.findIndex((e) => pos < e);
  const hit = segments[hitIndex === -1 ? segments.length - 1 : hitIndex];

  return (
    <div className="rounded-3xl border border-line bg-card/80 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">How a pull picks a prize</p>
        <span className="text-xs text-ink-soft">Illustration · {prizes?.length ? "live published odds" : "example odds"}</span>
      </div>
      <div className="relative mt-6">
        <div className="flex h-12 w-full overflow-hidden rounded-2xl border border-line">
          {segments.map((seg) => (
            <div
              key={seg.key}
              className={`relative flex items-center justify-center border-r border-card/60 transition-all duration-500 last:border-r-0 ${RARITY_STYLE[seg.rarity].bar} ${seg.key === hit.key ? "brightness-110" : "opacity-55"}`}
              style={{ width: `${seg.odds * 100}%` }}
              title={`${seg.symbol} ${pct(seg.odds)}`}
            >
              {seg.odds > 0.08 && <TokenIcon slug={seg.slug} symbol={seg.symbol} size={26} />}
            </div>
          ))}
        </div>
        <div className="picker-marker pointer-events-none absolute -top-3 bottom-[-12px] w-0.5 rounded-full bg-ink" style={{ left: `${pos * 100}%` }} aria-hidden="true">
          <span className="absolute -left-[7px] -top-1 h-4 w-4 rounded-full border-2 border-card bg-ink" />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3" aria-live="polite">
        <span className="text-sm text-ink-soft">This number lands on</span>
        <span key={`${hit.key}-${pos}`} className="pop-in inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 font-semibold">
          <TokenIcon slug={hit.slug} symbol={hit.symbol} size={22} /> {hit.symbol}
          <RarityBadge rarity={hit.rarity} />
        </span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        Each pull turns the revealed random word into a number on this bar. Every prize’s slice is its published weight, so wider slices win more often. Tiers {prizes?.length ? "right now" : "in this example"}: {tierText}.
      </p>
    </div>
  );
}

/** Secret + next block hash → random word → prize, drawn as a flowing diagram. */
export function FairnessFlow() {
  const boxes = [
    ["Secret", "committed on chain before your spin", "#6038eb"],
    ["Block hash", "of the Ink block after your spin", "#0f8f6e"],
    ["Random word", "keccak256 of both, revealed on chain", "#ff663f"],
    ["Your prizes", "picked by the published odds", "#a87400"],
  ] as const;
  return (
    <div className="rounded-3xl border border-line bg-card/80 p-5 sm:p-6" aria-label="Fairness: a committed secret and a future block hash make the random word, which picks your prizes">
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        <div className="grid gap-3">
          {boxes.slice(0, 2).map(([t, d, c], i) => (
            <FlowBox key={t} title={t} detail={d} color={c} delay={i * 0.25} />
          ))}
        </div>
        <FlowArrow />
        <FlowBox title={boxes[2][0]} detail={boxes[2][1]} color={boxes[2][2]} delay={0.6} big />
        <FlowArrow />
        <FlowBox title={boxes[3][0]} detail={boxes[3][1]} color={boxes[3][2]} delay={0.9} big />
      </div>
      <p className="mt-5 text-sm leading-relaxed text-ink-soft">The secret was fixed before you spun and the block hash didn’t exist yet, so nobody, InkSpin included, can choose your result. Once the word is revealed, anyone can recompute every prize.</p>
    </div>
  );
}

function FlowBox({ title, detail, color, delay, big = false }: { title: string; detail: string; color: string; delay: number; big?: boolean }) {
  return (
    <div className="flow-box rounded-2xl border-2 bg-card p-4" style={{ borderColor: `${color}66`, animationDelay: `${delay}s`, boxShadow: `0 10px 30px -18px ${color}` }}>
      <div className="flex items-center gap-2">
        <span className="pulse-dot h-2.5 w-2.5 rounded-full" style={{ background: color, animationDelay: `${delay}s` }} />
        <span className={`font-display font-bold ${big ? "text-lg" : ""}`}>{title}</span>
      </div>
      <p className="mt-1 text-xs text-ink-soft">{detail}</p>
    </div>
  );
}

function FlowArrow() {
  return (
    <svg className="mx-auto h-8 w-8 rotate-90 text-ink-soft md:rotate-0" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path className="dash-flow" d="M2 16h24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 5" />
      <path d="M20 9l7 7-7 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Normal path (seconds) vs the missed-reveal path (about 2 hours, then refund + penalty). */
export function RefundTimeline() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-3xl border border-line bg-card/80 p-5">
        <p className="eyebrow">Almost always</p>
        <p className="mt-1 font-display text-xl font-bold">Paid in seconds</p>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-lilac">
          <div className="timeline-fast h-full rounded-full bg-mint-deep" />
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-soft">
          <span>Spin</span>
          <span>Revealed</span>
          <span>Prizes in your wallet</span>
        </div>
      </div>
      <div className="rounded-3xl border border-line bg-card/80 p-5">
        <p className="eyebrow">If a reveal is ever missed</p>
        <p className="mt-1 font-display text-xl font-bold">Refunded, plus a penalty</p>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-lilac">
          <div className="timeline-slow h-full rounded-full bg-persimmon" />
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-soft">
          <span>Spin</span>
          <span>~2 h window</span>
          <span>Full price + bond penalty</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────── support ───────────── */

/** A friendly animated help badge. */
export function HelpBadge() {
  return (
    <div className="help-badge relative mx-auto flex h-40 w-40 items-center justify-center" aria-hidden="true">
      <span className="absolute inset-0 rounded-full bg-lilac" />
      <span className="help-ring absolute inset-2 rounded-full border-[10px] border-dashed border-violet/70" />
      <span className="absolute inset-9 flex items-center justify-center rounded-full bg-card shadow-[0_10px_30px_-10px_rgba(52,32,128,.5)]">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#6038eb" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5" />
          <circle cx="12" cy="18" r="0.6" fill="#6038eb" />
        </svg>
      </span>
      <span className="float-y absolute -right-1 top-3 rounded-full bg-mint px-2 py-0.5 text-[11px] font-bold text-[#1a1033]" style={{ animationDelay: "-1s" }}>
        help
      </span>
    </div>
  );
}

const STATUS = [
  { label: "Revealing…", tone: "text-ink-soft", body: "Your spin was accepted. The randomness is being revealed, usually within seconds. You can leave the page.", kind: "spin" },
  { label: "Paying out…", tone: "text-ink-soft", body: "The random word is in. The contract is sending your prizes to your wallet.", kind: "bar" },
  { label: "Paid to your wallet", tone: "text-mint-deep", body: "Done. Your tokens are in your wallet. Some wallets hide new tokens until you add them.", kind: "check" },
  { label: "Refund due", tone: "text-persimmon", body: "The reveal window closed. Press Refund, then Withdraw: full price plus a penalty from the operator’s bond.", kind: "refund" },
] as const;

/** What each spin status in the app means, shown the way the app shows it. */
export function StatusGuide() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {STATUS.map((st, i) => (
        <div key={st.label} className="pop-in tilt rounded-3xl border border-line bg-card/80 p-5" style={{ animationDelay: `${i * 0.12}s` }}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">Spin #12 · 3 pulls</span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.tone}`}>
              {st.kind === "spin" && <span className="spinner !h-3 !w-3 !border-2" aria-hidden="true" />}
              {st.kind === "check" && (
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path className="draw-check" d="M3 7.5l2.5 2.5L11 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {st.label}
            </span>
          </div>
          {st.kind === "bar" && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-lilac">
              <div className="h-full w-1/3 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-violet" />
            </div>
          )}
          {st.kind === "check" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {LINEUP.slice(1, 4).map((t, j) => (
                <span key={t.slug} className="pop-in inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2 text-xs" style={{ animationDelay: `${0.4 + j * 0.15}s` }}>
                  <TokenIcon slug={t.slug} symbol={t.symbol} size={18} /> {t.symbol}
                </span>
              ))}
            </div>
          )}
          {st.kind === "refund" && (
            <span className="refund-nudge mt-3 inline-flex rounded-full border-2 border-ink px-3 py-1 text-xs font-semibold">Refund 0.00062 ETH + penalty</span>
          )}
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">{st.body}</p>
        </div>
      ))}
    </div>
  );
}

/** Safety rules with checks that draw in one after another. */
export function SafetyChecklist({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((t, i) => (
        <li key={t} className="slide-in flex items-start gap-3 rounded-2xl border border-line bg-card/80 p-4" style={{ animationDelay: `${i * 0.12}s` }}>
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mint/40 text-mint-deep">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path className="draw-check" style={{ animationDelay: `${0.3 + i * 0.15}s` }} d="M3 7.5l2.5 2.5L11 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-sm leading-relaxed">{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Accordion with a smooth open. */
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="grid gap-2">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.q} className={`rounded-2xl border bg-card/80 transition-colors ${on ? "border-violet/50" : "border-line"}`}>
            <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left font-semibold" aria-expanded={on} onClick={() => setOpen(on ? null : i)}>
              {it.q}
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lilac transition-transform duration-300 ${on ? "rotate-45" : ""}`} aria-hidden="true">
                +
              </span>
            </button>
            <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
              <div className="overflow-hidden">
                <div className="px-4 pb-4 text-sm leading-relaxed text-ink-soft">{it.a}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
