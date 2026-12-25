"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { LINEUP } from "@/lib/pool/lineup";
import { TokenIcon } from "../TokenIcon";

/** Slow drifting colour behind every page. Decorative. */
export function Ambient() {
  return (
    <div className="ambient" aria-hidden="true">
      <span style={{ width: "42vw", height: "42vw", left: "-10vw", top: "-12vw", background: "#c8b8ff" }} />
      <span style={{ width: "34vw", height: "34vw", right: "-8vw", top: "18vh", background: "#aef5df", animationDelay: "-7s" }} />
      <span style={{ width: "30vw", height: "30vw", left: "30vw", bottom: "-14vw", background: "#ffc9b8", animationDelay: "-14s" }} />
    </div>
  );
}

/**
 * Fades and lifts its children in when they scroll into view. Content is visible by default (no
 * script, or already on screen); only sections that start below the fold are hidden, then revealed.
 */
export function FadeUp({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"shown" | "waiting" | "in">("shown");
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setState("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${state === "shown" ? "" : `fade-up ${state === "in" ? "is-in" : ""}`} ${className}`} style={state === "in" ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

/** Counts up to `value` when it first appears or changes. */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduced]);
  return <>{shown.toLocaleString("en-US")}</>;
}

/** Ink tokens floating around the hero. Decorative. */
export function FloatingTokens() {
  const spots = [
    { left: "-7%", top: "-4%", size: 54, r: -10, d: 0 },
    { right: "-5%", top: "-6%", size: 46, r: 12, d: -1.4 },
    { left: "-9%", bottom: "10%", size: 42, r: 8, d: -2.6 },
    { right: "-6%", bottom: "-5%", size: 58, r: -6, d: -3.3 },
    { left: "46%", top: "-11%", size: 36, r: 4, d: -4.1 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 z-10 hidden sm:block" aria-hidden="true">
      {spots.map((s, i) => {
        const t = LINEUP[i % LINEUP.length];
        const { size, r, d, ...pos } = s;
        return (
          <div key={i} className="float-y absolute rounded-2xl shadow-[0_12px_30px_-10px_rgba(52,32,128,.45)]" style={{ ...pos, ["--r" as string]: `${r}deg`, animationDelay: `${d}s` }}>
            <TokenIcon slug={t.slug} symbol={t.symbol} size={size} className="!rounded-2xl" />
          </div>
        );
      })}
    </div>
  );
}

/** A tiny always-spinning reel strip of the lineup, for the hero card. Decorative. */
export function MiniReels() {
  const cells = Array.from({ length: LINEUP.length * 6 }, (_, i) => LINEUP[i % LINEUP.length]);
  return (
    <div className="reel-window relative flex justify-center gap-2 rounded-2xl p-2" style={{ height: 76 }} aria-hidden="true">
      {[0, 1, 2].map((r) => (
        <div key={r} className="reel overflow-hidden rounded-xl" style={{ width: 64, ["--cycle" as string]: `${LINEUP.length * 60}px` }}>
          <div className="reel-strip reel-idle" style={{ animationDuration: `${6 + r * 1.3}s`, animationDelay: `${-r * 1.1}s` }}>
            {cells.map((t, i) => (
              <div key={i} className="flex items-center justify-center" style={{ height: 60 }}>
                <TokenIcon slug={t.slug} symbol={t.symbol} size={44} className="!rounded-xl !border-0" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Placeholder blocks while chain data loads. */
export function SkeletonRows({ rows = 3, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`grid gap-2 ${className}`} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-line p-3">
          <div className="skeleton h-9 w-9 !rounded-xl" />
          <div className="flex-1 space-y-1.5">
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-2.5 w-1/4" />
          </div>
          <div className="skeleton h-5 w-14 !rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function CapsuleLoader({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-3 text-sm text-ink-soft" role="status">
      <span className="capsule-loader" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {label}
    </span>
  );
}
