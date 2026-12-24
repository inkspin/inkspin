"use client";

import { type KeyboardEvent, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CAPSULE_COLORS } from "@/art/palette";
import { Pip, type PipPose } from "@/art/Pip";
import { hopperPopulation } from "@/domain/inventory";
import { playClick, playKnock } from "@/lib/sound";
import { agitate, type Body, bodyTransform, CAPSULE_R, HOPPER, prng, settledBodies, stepBodies } from "./physics";

/**
 * The machine. One layered inline SVG in a consistent 3/4 view: glass hopper with a live
 * rigid-body pile, chrome collar, enamel body, knurled dial, serial plate, mechanical count
 * window, transparent chute, recessed tray, ticket slot and Pip's window.
 *
 * It is a pure view of `phase`. It never decides outcomes; the capsule colour it shows
 * is decorative and unrelated to what is inside.
 */

export type MachinePhase = "idle" | "spinning" | "waiting" | "dropping" | "tray" | "opened";

export interface MachineStageProps {
  phase: MachinePhase;
  remaining: number;
  initial: number;
  /** Decorative colour of the capsule that drops. */
  capsuleColor: string;
  canSpin: boolean;
  reducedMotion: boolean;
  /** Serial printed on the ticket once a capsule has been opened. */
  ticketSerial?: number;
  editionNumber: string;
  /** The machine has not been read yet: show blank counters, never a guessed number. */
  loading?: boolean;
  onSpin: () => void;
  onOpenCapsule: () => void;
  onDropDone: () => void;
  className?: string;
}

const DIAL = { x: 246, y: 446 };
const FAR_FULL = 6;
const NEAR_FULL = 16;
const FAR: [number, number, number, number][] = [
  [214, 214, 20, 0],
  [262, 196, -35, 3],
  [318, 204, 48, 5],
  [362, 222, 10, 1],
  [240, 162, 70, 6],
  [326, 160, -20, 2],
];

const DROP_R = 21;
const TRAY_REST = { x: 262, y: 548, rot: -18 };

function CapsuleShape({ r, color, dim = false }: { r: number; color: string; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.55 : 1}>
      <circle r={r} fill="url(#mc-pearl)" />
      <circle r={r} fill={color} opacity={0.16} />
      <path d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`} fill={color} opacity={0.72} />
      <path d={`M${-r * 0.86} ${-r * 0.12}A${r * 0.9} ${r * 0.9} 0 0 1 ${r * 0.86} ${-r * 0.12}`} fill="none" stroke="#1A1033" strokeOpacity={0.16} strokeWidth={r * 0.2} />
      <path d={`M${-r} 0H${r}`} stroke="#1A1033" strokeOpacity={0.5} strokeWidth={1.6} />
      <path d={`M${-r * 0.92} 2H${r * 0.92}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
      <circle r={r - 0.6} fill="none" stroke="#1A1033" strokeOpacity={0.35} strokeWidth={1.2} />
      <ellipse cx={-r * 0.38} cy={-r * 0.5} rx={r * 0.3} ry={r * 0.16} fill="#fff" opacity={0.85} transform={`rotate(-32 ${-r * 0.38} ${-r * 0.5})`} />
      <circle cx={r * 0.42} cy={r * 0.5} r={r * 0.09} fill="#fff" opacity={0.7} />
    </g>
  );
}

function Screw({ x, y, rot = 30 }: { x: number; y: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={6} fill="url(#mc-chrome-v)" stroke="#1A1033" strokeOpacity={0.45} strokeWidth={1} />
      <path d="M-3.6 0H3.6" stroke="#1A1033" strokeOpacity={0.6} strokeWidth={1.6} strokeLinecap="round" transform={`rotate(${rot})`} />
    </g>
  );
}

function RegMark({ x, y, s = 9, o = 0.5 }: { x: number; y: number; s?: number; o?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#1A1033" strokeWidth={1.2} fill="none" opacity={o}>
      <circle r={s * 0.55} />
      <path d={`M${-s} 0H${s}M0 ${-s}V${s}`} />
    </g>
  );
}

/** Position of the dropping capsule at time t (ms). */
const T_FALL = 520;
const T_ELBOW = 240;
const T_TRAY = 920;
export const DROP_MS = T_FALL + T_ELBOW + T_TRAY;

function dropPose(t: number): { x: number; y: number; rot: number; o: number } {
  if (t <= T_FALL) {
    const u = t / T_FALL;
    return { x: 142, y: 330 + 166 * u * u, rot: -400 + u * 160, o: Math.min(1, u * 6) };
  }
  if (t <= T_FALL + T_ELBOW) {
    const u = (t - T_FALL) / T_ELBOW;
    const x = (1 - u) * (1 - u) * 142 + 2 * (1 - u) * u * 144 + u * u * 184;
    const y = (1 - u) * (1 - u) * 496 + 2 * (1 - u) * u * 548 + u * u * 552;
    return { x, y, rot: -240 + u * 70, o: 1 };
  }
  const u = Math.min(1, (t - T_FALL - T_ELBOW) / T_TRAY);
  const ease = 1 - (1 - u) * (1 - u);
  const x = 184 + (TRAY_REST.x - 184) * ease;
  let h = 0;
  if (u < 0.42) h = 24 * Math.sin((Math.PI * u) / 0.42);
  else if (u < 0.72) h = 9 * Math.sin((Math.PI * (u - 0.42)) / 0.3);
  return { x, y: TRAY_REST.y - h, rot: TRAY_REST.rot - (1 - ease) * 152, o: 1 };
}

function MachineStageImpl({
  phase,
  remaining,
  initial,
  capsuleColor,
  canSpin,
  reducedMotion,
  ticketSerial,
  editionNumber,
  loading = false,
  onSpin,
  onOpenCapsule,
  onDropDone,
  className,
}: MachineStageProps) {
  const population = loading ? FAR_FULL + NEAR_FULL : hopperPopulation(remaining, initial, FAR_FULL + NEAR_FULL);
  const farCount = Math.round((population * FAR_FULL) / (FAR_FULL + NEAR_FULL));
  const nearCount = population - farCount;

  /* ── hopper physics ─────────────────────────────────────────── */
  const [nearIds, setNearIds] = useState<number[]>(() => settledBodies(nearCount).map((b) => b.id));
  const bodies = useRef<Body[]>(settledBodies(nearCount));
  const nodes = useRef(new Map<number, SVGGElement>());
  const raf = useRef(0);
  const last = useRef(0);
  const calm = useRef(0);
  const agitateUntil = useRef(0);
  const nudgeAt = useRef(0);
  const rand = useRef(prng(0x69f1ca));
  const phaseRef = useRef(phase);
  const frameRef = useRef<(now: number) => void>(() => {});
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const frame = useCallback((now: number) => {
    const dt = Math.min(1 / 30, last.current ? (now - last.current) / 1000 : 1 / 60);
    last.current = now;
    const list = bodies.current;
    if (now < agitateUntil.current) agitate(list, dt * 9, rand.current);
    if (phaseRef.current === "waiting" && now > nudgeAt.current) {
      nudgeAt.current = now + 1500;
      agitate(list, 0.045, rand.current);
    }
    stepBodies(list, dt / 2);
    const energy = stepBodies(list, dt / 2);
    for (const p of list) nodes.current.get(p.id)?.setAttribute("transform", bodyTransform(p));
    calm.current = energy < 6 ? calm.current + 1 : 0;
    const keep = now < agitateUntil.current || phaseRef.current === "waiting" || calm.current < 40;
    if (keep && !document.hidden) raf.current = requestAnimationFrame((t) => frameRef.current(t));
    else {
      raf.current = 0;
      last.current = 0;
    }
  }, []);

  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  const wake = useCallback(() => {
    calm.current = 0;
    if (!raf.current && !document.hidden) raf.current = requestAnimationFrame(frame);
  }, [frame]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf.current);
        raf.current = 0;
        last.current = 0;
      } else if (phaseRef.current === "waiting") wake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [wake]);

  // Thin the pile as inventory drops; rebuild it when stock goes back up (demo reset).
  useEffect(() => {
    const list = bodies.current;
    if (nearCount === list.length) return;
    if (nearCount < list.length) {
      while (list.length > nearCount) {
        let lowest = 0;
        for (let i = 1; i < list.length; i++) if (list[i].y > list[lowest].y) lowest = i;
        list.splice(lowest, 1);
      }
      setNearIds(list.map((b) => b.id));
      if (!reducedMotion) wake();
    } else {
      bodies.current = settledBodies(nearCount);
      setNearIds(bodies.current.map((b) => b.id));
    }
  }, [nearCount, reducedMotion, wake]);

  /* ── dial ───────────────────────────────────────────────────── */
  const dialRef = useRef<SVGGElement>(null);
  const paddleRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (phase !== "spinning") return;
    if (reducedMotion) return;
    const timers: number[] = [];
    const steps = 6;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      frames.push({ transform: `rotate(${i * 60}deg) scale(${i === 0 || i === steps ? 1 : 0.965})`, offset: i / steps, easing: "cubic-bezier(.3,1.7,.5,1)" });
    }
    const anim = dialRef.current?.animate(frames, { duration: 900 });
    const pad = paddleRef.current?.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(-1)" }, { transform: "scaleX(1)" }], { duration: 450, iterations: 2 });
    for (let i = 0; i < steps; i++) timers.push(window.setTimeout(playClick, i * 150 + 30));
    agitateUntil.current = performance.now() + 950;
    wake();
    return () => {
      timers.forEach(clearTimeout);
      anim?.cancel();
      pad?.cancel();
    };
  }, [phase, reducedMotion, wake]);

  useEffect(() => {
    if (phase === "waiting" && !reducedMotion) wake();
  }, [phase, reducedMotion, wake]);

  /* ── capsule drop ───────────────────────────────────────────── */
  const dropRef = useRef<SVGGElement>(null);
  const doneRef = useRef(onDropDone);
  useEffect(() => {
    doneRef.current = onDropDone;
  }, [onDropDone]);

  useEffect(() => {
    if (phase !== "dropping") return;
    const el = dropRef.current;
    if (reducedMotion || !el) {
      const id = window.setTimeout(() => doneRef.current(), 60);
      return () => clearTimeout(id);
    }
    let id = 0;
    let start = 0;
    let knocks = 0;
    const marks = [T_FALL + T_ELBOW, T_FALL + T_ELBOW + T_TRAY * 0.42, T_FALL + T_ELBOW + T_TRAY * 0.72];
    const tick = (now: number) => {
      if (!start) start = now;
      const t = now - start;
      const p = dropPose(Math.min(t, DROP_MS));
      el.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)})`);
      el.setAttribute("opacity", p.o.toFixed(2));
      while (knocks < marks.length && t >= marks[knocks]) {
        playKnock(1 - knocks * 0.3);
        knocks++;
      }
      if (t < DROP_MS) id = requestAnimationFrame(tick);
      else doneRef.current();
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [phase, reducedMotion]);

  /* ── derived view state ─────────────────────────────────────── */
  const pipPose: PipPose = phase === "spinning" || phase === "dropping" ? "brace" : phase === "opened" ? "stamp" : "idle";
  const digits = String(Math.max(0, Math.min(999, remaining))).padStart(3, "0").split("").map(Number);
  const showDrop = phase === "dropping";
  const showTray = phase === "tray";
  const dialEnabled = canSpin && phase === "idle";

  const onKey = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  const farList = useMemo(() => FAR.slice(0, farCount), [farCount]);
  const initialBodies = useMemo(() => new Map(settledBodies(nearCount).map((b) => [b.id, b])), [nearCount]);

  return (
    <svg
      viewBox="0 0 560 640"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      role="group"
      aria-label={`InkSpin capsule machine. ${remaining} of ${initial} capsules left.`}
      data-phase={phase}
      data-testid="machine"
    >
      <defs>
        <radialGradient id="mc-pearl" cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#EFEAFF" />
          <stop offset="1" stopColor="#C9BDF2" />
        </radialGradient>
        <linearGradient id="mc-enamel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7650F7" />
          <stop offset="0.5" stopColor="#6038EB" />
          <stop offset="1" stopColor="#4A2AC6" />
        </linearGradient>
        <linearGradient id="mc-enamel-side" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3D24A0" />
          <stop offset="1" stopColor="#2A1870" />
        </linearGradient>
        <linearGradient id="mc-enamel-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9B7DFB" />
          <stop offset="1" stopColor="#7D59F8" />
        </linearGradient>
        <linearGradient id="mc-chrome" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8E86A8" />
          <stop offset="0.12" stopColor="#F4F1FF" />
          <stop offset="0.3" stopColor="#A9A1C4" />
          <stop offset="0.55" stopColor="#FFFFFF" />
          <stop offset="0.78" stopColor="#9C94B8" />
          <stop offset="1" stopColor="#5E567A" />
        </linearGradient>
        <linearGradient id="mc-chrome-v" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor="#B7AFD1" />
          <stop offset="1" stopColor="#7C7498" />
        </linearGradient>
        <radialGradient id="mc-glass" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="0.6" stopColor="#EDE7FF" stopOpacity="0.5" />
          <stop offset="1" stopColor="#B9A9F2" stopOpacity="0.55" />
        </radialGradient>
        <radialGradient id="mc-mint" cx="0.38" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#C9FFF0" />
          <stop offset="0.5" stopColor="#69F1CA" />
          <stop offset="1" stopColor="#2FBF98" />
        </radialGradient>
        <linearGradient id="mc-recess" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#120A26" />
          <stop offset="1" stopColor="#2A1870" />
        </linearGradient>
        <linearGradient id="mc-tube" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="mc-plate" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6F3FF" />
          <stop offset="0.5" stopColor="#CFC6EC" />
          <stop offset="1" stopColor="#EDE8FF" />
        </linearGradient>
        <pattern id="mc-halftone" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <circle cx="4" cy="4" r="1.9" fill="#1A1033" />
        </pattern>
        <pattern id="mc-halftone-v" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <circle cx="4.5" cy="4.5" r="2" fill="#6038EB" />
        </pattern>
        <radialGradient id="mc-fade" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.3" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="mc-shadow-mask">
          <ellipse cx="300" cy="606" rx="236" ry="24" fill="url(#mc-fade)" />
        </mask>
        <clipPath id="mc-globe-clip">
          <circle cx={HOPPER.cx} cy={HOPPER.cy} r={138} />
        </clipPath>
        <clipPath id="mc-chute-clip">
          <path d="M118 318h48v186h238v74H126v-74h-8z" />
        </clipPath>
        <clipPath id="mc-count-clip">
          <rect x={318} y={331} width={66} height={30} />
        </clipPath>
        <clipPath id="mc-ticket-clip">
          <rect x={318} y={384} width={90} height={44} />
        </clipPath>
        <clipPath id="mc-pip-clip">
          <circle cx={372} cy={458} r={34} />
        </clipPath>
      </defs>

      {/* scene: printed backdrop and cast shadow */}
      <g className="mc-scene">
        <circle cx={292} cy={300} r={238} fill="var(--scene-disc, #E9E2FF)" />
        <path d="M292 538A238 238 0 0 0 530 300L470 300A178 178 0 0 1 292 478Z" fill="url(#mc-halftone-v)" opacity={0.22} />
        <RegMark x={40} y={70} />
        <RegMark x={524} y={560} s={8} />
        <RegMark x={50} y={540} s={6} o={0.35} />
        <path d="M498 60h22M509 49v22" stroke="#FF663F" strokeWidth={2} />
        <rect x={60} y={598} width={470} height={34} fill="url(#mc-halftone)" opacity={0.3} mask="url(#mc-shadow-mask)" />
        <ellipse cx={296} cy={604} rx={196} ry={9} fill="#1A1033" opacity={0.22} />
      </g>

      {/* body */}
      <g>
        <rect x={122} y={588} width={58} height={16} rx={5} fill="#1A1033" />
        <rect x={348} y={588} width={58} height={16} rx={5} fill="#1A1033" />
        <path d="M426 590L462 572V582L436 600Z" fill="#120A26" />
        <path d="M430 310L468 292V560Q468 570 461 574L430 592Z" fill="url(#mc-enamel-side)" />
        <path d="M444 318L460 310V556L444 566Z" fill="#fff" opacity={0.05} />
        <path d="M118 310H430L468 292H158Z" fill="url(#mc-enamel-top)" />
        <rect x={100} y={308} width={332} height={284} rx={24} fill="url(#mc-enamel)" />
        <path d="M124 311H408" stroke="#fff" strokeOpacity={0.45} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M103 336V566" stroke="#fff" strokeOpacity={0.18} strokeWidth={3} strokeLinecap="round" />
        <path d="M124 589.5H408" stroke="#1A1033" strokeOpacity={0.35} strokeWidth={3} strokeLinecap="round" />
        <rect x={176} y={318} width={22} height={262} fill="#fff" opacity={0.045} />
        {/* misregistered mint keyline: a deliberate print imperfection */}
        <rect x={104} y={312} width={332} height={284} rx={24} fill="none" stroke="#69F1CA" strokeWidth={1.5} opacity={0.55} />
      </g>

      {/* chute + tray recesses */}
      <rect x={116} y={316} width={52} height={230} rx={26} fill="url(#mc-recess)" />
      <rect x={124} y={518} width={282} height={62} rx={16} fill="url(#mc-recess)" />
      <rect x={124} y={518} width={282} height={14} rx={7} fill="#000" opacity={0.35} />
      <ellipse cx={266} cy={572} rx={120} ry={6} fill="#000" opacity={0.3} />

      {/* the capsule in motion / at rest */}
      <g clipPath="url(#mc-chute-clip)">
        <g ref={dropRef} opacity={0} style={{ display: showDrop ? undefined : "none" }}>
          <CapsuleShape r={DROP_R} color={capsuleColor} />
        </g>
        {showTray && (
          <g
            transform={`translate(${TRAY_REST.x} ${TRAY_REST.y}) rotate(${TRAY_REST.rot})`}
            role="button"
            tabIndex={0}
            aria-label="Open capsule"
            data-testid="tray-capsule"
            className="mc-tray-capsule"
            onClick={onOpenCapsule}
            onKeyDown={onKey(onOpenCapsule)}
          >
            <circle r={30} fill="transparent" />
            <circle className="mc-focus" r={25} fill="none" stroke="#FF663F" strokeWidth={3} />
            <CapsuleShape r={DROP_R} color={capsuleColor} />
            <path className="mc-seam-glint" d={`M${-DROP_R} 0H${DROP_R}`} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
          </g>
        )}
      </g>

      {/* chute glass + tray lip (in front of the capsule) */}
      <rect x={116} y={316} width={52} height={200} rx={26} fill="url(#mc-tube)" />
      <rect x={117} y={317} width={50} height={198} rx={25} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.5} />
      <path d="M127 340V470" stroke="#fff" strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" />
      <path d="M124 566H406V568Q406 580 394 580H136Q124 580 124 568Z" fill="#4A2AC6" />
      <path d="M126 566H404" stroke="#9B7DFB" strokeWidth={2} strokeLinecap="round" />
      <rect x={124} y={518} width={282} height={62} rx={16} fill="none" stroke="#1A1033" strokeOpacity={0.5} strokeWidth={2} />

      {/* serial plate */}
      <g>
        <rect x={182} y={326} width={116} height={40} rx={5} fill="url(#mc-plate)" stroke="#1A1033" strokeOpacity={0.4} />
        <circle cx={189} cy={346} r={2} fill="#1A1033" opacity={0.5} />
        <circle cx={291} cy={346} r={2} fill="#1A1033" opacity={0.5} />
        <text x={240} y={343} textAnchor="middle" fontSize={10.5} fontWeight={800} letterSpacing={1.6} fill="#1A1033" fontFamily="var(--font-display), system-ui, sans-serif">
          FIRST PRESS
        </text>
        <text x={240} y={357} textAnchor="middle" fontSize={8} letterSpacing={1} fill="#1A1033" opacity={0.8} fontFamily="var(--font-mono), ui-monospace, monospace">
          ED.{editionNumber}{loading ? "" : ` · ${initial} CAPS`}
        </text>
      </g>

      {/* mechanical count window */}
      <g aria-hidden="true">
        <rect x={310} y={326} width={100} height={40} rx={7} fill="#120A26" stroke="url(#mc-chrome)" strokeWidth={3} />
        <g clipPath="url(#mc-count-clip)">
          {loading
            ? [0, 1, 2].map((i) => (
                <text key={i} x={329 + i * 22} y={354} textAnchor="middle" fontSize={24} fontWeight={700} fill="#F5F2FF" opacity={0.5} fontFamily="var(--font-mono), ui-monospace, monospace">
                  –
                </text>
              ))
            : digits.map((d, i) => (
            <g key={i} transform={`translate(${329 + i * 22} 0)`}>
              <g className="mc-digit" style={{ transform: `translateY(${-d * 30}px)` }}>
                {Array.from({ length: 10 }, (_, n) => (
                  <text key={n} x={0} y={354 + n * 30} textAnchor="middle" fontSize={24} fontWeight={700} fill="#F5F2FF" fontFamily="var(--font-mono), ui-monospace, monospace">
                    {n}
                  </text>
                ))}
              </g>
            </g>
          ))}
        </g>
        <path d="M340 331V361M362 331V361" stroke="#F5F2FF" strokeOpacity={0.15} />
        <text x={396} y={350} textAnchor="middle" fontSize={7} letterSpacing={0.8} fill="#69F1CA" fontFamily="var(--font-mono), ui-monospace, monospace">
          LEFT
        </text>
        <rect x={312} y={328} width={96} height={12} rx={5} fill="#fff" opacity={0.08} />
      </g>

      {/* ticket slot */}
      <g>
        <g clipPath="url(#mc-ticket-clip)">
          <g className="mc-ticket" data-out={phase === "opened" ? "1" : "0"}>
            <rect x={328} y={386} width={70} height={34} fill="#FBFAFF" stroke="#1A1033" strokeOpacity={0.3} />
            <path d="M334 396H392M334 403H376" stroke="#1A1033" strokeOpacity={0.35} strokeWidth={1.5} />
            <text x={363} y={415} textAnchor="middle" fontSize={8} fill="#1A1033" fontFamily="var(--font-mono), ui-monospace, monospace">
              {ticketSerial ? `N°${String(ticketSerial).padStart(3, "0")}` : "N°———"}
            </text>
          </g>
        </g>
        <rect x={320} y={378} width={86} height={9} rx={4.5} fill="#120A26" stroke="#9B7DFB" strokeWidth={1} />
      </g>

      {/* Pip's window */}
      <g aria-hidden="true">
        <circle cx={372} cy={458} r={41} fill="url(#mc-chrome)" stroke="#1A1033" strokeOpacity={0.5} />
        <circle cx={372} cy={458} r={34} fill="#221356" />
        <g clipPath="url(#mc-pip-clip)">
          <circle cx={350} cy={438} r={3} fill="#69F1CA" opacity={0.5} />
          <circle cx={396} cy={470} r={2} fill="#69F1CA" opacity={0.5} />
          <rect x={338} y={486} width={68} height={8} fill="#342080" />
          <g transform="translate(372 458) scale(0.78)">
            <Pip pose={pipPose} />
          </g>
        </g>
        <path d="M346 444A30 30 0 0 1 366 428" stroke="#fff" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" fill="none" />
        {[0, 90, 180, 270].map((deg) => (
          <circle key={deg} cx={372 + Math.round(Math.cos(((deg + 45) * Math.PI) / 180) * 37.5)} cy={458 + Math.round(Math.sin(((deg + 45) * Math.PI) / 180) * 37.5)} r={1.8} fill="#1A1033" opacity={0.55} />
        ))}
      </g>

      {/* dial */}
      <g
        role="button"
        tabIndex={0}
        aria-label={dialEnabled ? "Turn the dial to spin" : "Dial (machine is busy)"}
        aria-disabled={!dialEnabled}
        data-testid="dial"
        className="mc-dial"
        onClick={() => dialEnabled && onSpin()}
        onKeyDown={onKey(() => dialEnabled && onSpin())}
        style={{ cursor: dialEnabled ? "pointer" : "default" }}
      >
        <circle cx={DIAL.x} cy={DIAL.y} r={68} fill="#2A1870" />
        <circle cx={DIAL.x} cy={DIAL.y + 2} r={66} fill="#120A26" opacity={0.5} />
        <circle className="mc-focus" cx={DIAL.x} cy={DIAL.y} r={72} fill="none" stroke="#FF663F" strokeWidth={3.5} />
        <g ref={dialRef} style={{ transformOrigin: `${DIAL.x}px ${DIAL.y}px` }}>
          <circle cx={DIAL.x} cy={DIAL.y} r={60} fill="url(#mc-mint)" stroke="#1A1033" strokeOpacity={0.45} strokeWidth={1.5} />
          <circle cx={DIAL.x} cy={DIAL.y} r={55} fill="none" stroke="#1F9E7C" strokeWidth={8} strokeDasharray="3 3.9" />
          <circle cx={DIAL.x} cy={DIAL.y} r={47} fill="url(#mc-mint)" stroke="#1A1033" strokeOpacity={0.3} />
          <path d={`M${DIAL.x - 30} ${DIAL.y - 26}A40 40 0 0 1 ${DIAL.x + 30} ${DIAL.y - 26}`} stroke="#1A1033" strokeOpacity={0.4} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <path d={`M${DIAL.x + 30} ${DIAL.y - 26}l-9 -1l5 -7z`} fill="#1A1033" opacity={0.5} />
          <rect x={DIAL.x - 45} y={DIAL.y - 13} width={90} height={26} rx={13} fill="#3FD9B0" stroke="#1A1033" strokeOpacity={0.5} strokeWidth={1.5} />
          <rect x={DIAL.x - 40} y={DIAL.y - 10} width={80} height={8} rx={4} fill="#fff" opacity={0.5} />
          <circle cx={DIAL.x} cy={DIAL.y} r={5} fill="#1A1033" opacity={0.55} />
        </g>
      </g>

      <Screw x={116} y={596 - 12} rot={20} />
      <Screw x={416} y={584} rot={-40} />
      <Screw x={416} y={322} rot={70} />

      {/* chrome collar: back rim and hopper floor, behind the glass */}
      <g>
        <ellipse cx={HOPPER.cx} cy={300} rx={128} ry={20} fill="#1A1033" opacity={0.35} />
        <ellipse cx={HOPPER.cx} cy={284} rx={128} ry={19} fill="url(#mc-chrome)" stroke="#1A1033" strokeOpacity={0.35} />
        <ellipse cx={HOPPER.cx} cy={285} rx={118} ry={15} fill="#2A1870" />
      </g>

      {/* glass hopper */}
      <g>
        <circle cx={HOPPER.cx} cy={HOPPER.cy} r={140} fill="url(#mc-glass)" />
        <g clipPath="url(#mc-globe-clip)">
          <g ref={paddleRef} style={{ transformOrigin: `${HOPPER.cx}px 276px` }}>
            <rect x={HOPPER.cx - 64} y={270} width={128} height={9} rx={4.5} fill="#342080" />
            <circle cx={HOPPER.cx} cy={272} r={8} fill="#342080" />
          </g>
          {farList.map(([x, y, rot, c], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
              <CapsuleShape r={15} color={CAPSULE_COLORS[c]} dim />
            </g>
          ))}
          {nearIds.map((id) => {
            const b = initialBodies.get(id);
            return (
              <g
                key={id}
                ref={(el) => {
                  if (el) nodes.current.set(id, el);
                  else nodes.current.delete(id);
                }}
                transform={b ? bodyTransform(b) : undefined}
              >
                <CapsuleShape r={CAPSULE_R} color={CAPSULE_COLORS[id % CAPSULE_COLORS.length]} />
              </g>
            );
          })}
        </g>
        <circle cx={HOPPER.cx} cy={HOPPER.cy} r={140} fill="none" stroke="#1A1033" strokeOpacity={0.3} strokeWidth={2} />
        <circle cx={HOPPER.cx} cy={HOPPER.cy} r={137} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2.5} />
        <path d="M176 118A122 122 0 0 1 248 44" stroke="#fff" strokeOpacity={0.85} strokeWidth={9} strokeLinecap="round" fill="none" />
        <path d="M166 150A124 124 0 0 1 170 132" stroke="#fff" strokeOpacity={0.7} strokeWidth={7} strokeLinecap="round" fill="none" />
        <path d="M356 60Q398 92 404 150Q380 106 340 78Z" fill="#fff" opacity={0.2} />
        <path d="M398 212A124 124 0 0 1 350 266" stroke="#B9A9F2" strokeOpacity={0.6} strokeWidth={5} strokeLinecap="round" fill="none" />
      </g>

      {/* chrome collar: front band, in front of the glass */}
      <g>
        <path d="M157 284A128 19 0 0 0 413 284V300A128 20 0 0 1 157 300Z" fill="url(#mc-chrome)" stroke="#1A1033" strokeOpacity={0.4} />
        <path d="M159 287A126 18 0 0 0 411 287" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.5} fill="none" />
      </g>

      {/* lid */}
      <g>
        <path d="M239 40Q285 0 331 40L334 48Q285 58 236 48Z" fill="url(#mc-enamel)" stroke="#1A1033" strokeOpacity={0.35} />
        <path d="M252 34Q285 10 318 34" stroke="#fff" strokeOpacity={0.4} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <ellipse cx={285} cy={15} rx={13} ry={7} fill="url(#mc-chrome-v)" stroke="#1A1033" strokeOpacity={0.4} />
      </g>
    </svg>
  );
}

export const MachineStage = memo(MachineStageImpl);
