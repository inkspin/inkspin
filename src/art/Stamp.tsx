import { useId } from "react";
import type { Tier } from "@/domain/types";
import { TIER_LABEL } from "@/domain/types";
import { C, PAL_LOCKED, type PrintPalette, TIER_COLOR, tierPalette } from "./palette";
import { CELL_H, CELL_W, CELLS, CellScene } from "./cells";

/**
 * A die-cut collectible stamp: perforated paper, one cell of the panorama printed in two
 * colours, and a caption. Rarity changes the print finish (and the tier mark's shape),
 * never the artwork's legibility.
 */

export const STAMP_W = 280;
export const STAMP_H = 372;
const ART_X = 20;
const ART_Y = 20;

function perforations(w: number, h: number, step = 20, r = 6.2): [number, number][] {
  const pts: [number, number][] = [];
  const nx = Math.round(w / step);
  const ny = Math.round(h / step);
  for (let i = 0; i <= nx; i++) {
    pts.push([(i * w) / nx, 0], [(i * w) / nx, h]);
  }
  for (let j = 1; j < ny; j++) {
    pts.push([0, (j * h) / ny], [w, (j * h) / ny]);
  }
  void r;
  return pts;
}

const PERFS = perforations(STAMP_W, STAMP_H);

/** Shape-coded tier mark so rarity never relies on colour alone. */
export function TierMark({ tier, x, y, s = 7, fill }: { tier: Tier; x: number; y: number; s?: number; fill: string }) {
  switch (tier) {
    case "common":
      return <circle cx={x} cy={y} r={s * 0.8} fill={fill} />;
    case "rare":
      return <path d={`M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z`} fill={fill} />;
    case "epic": {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        return `${(x + Math.cos(a) * s).toFixed(2)},${(y + Math.sin(a) * s).toFixed(2)}`;
      }).join(" ");
      return <polygon points={pts} fill={fill} />;
    }
    case "legendary": {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rr = i % 2 === 0 ? s * 1.15 : s * 0.5;
        return `${(x + Math.cos(a) * rr).toFixed(2)},${(y + Math.sin(a) * rr).toFixed(2)}`;
      }).join(" ");
      return <polygon points={pts} fill={fill} />;
    }
  }
}

export interface StampProps {
  /** Slot index 0–13: which piece of the panorama. */
  index: number;
  tier: Tier;
  symbol: string;
  locked?: boolean;
  /** Hide caption text (tiny sizes and image export, where text is drawn separately). */
  bare?: boolean;
  className?: string;
  title?: string;
  /** Sub-caption, e.g. serial. */
  sub?: string;
}

export function Stamp({ index, tier, symbol, locked = false, bare = false, className, title, sub }: StampProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gid = `g${uid}`;
  const pal: PrintPalette = locked ? PAL_LOCKED : tierPalette(tier, gid);
  const ghost: PrintPalette = { ink: "#2FD3A6", spot: "#2FD3A6", paper: "none", tint: "none" };
  const Art = CELLS[index];
  const ink = locked ? "#B9AEDD" : pal.ink;

  return (
    <svg
      viewBox={`0 0 ${STAMP_W} ${STAMP_H}`}
      className={className}
      role="img"
      aria-label={title ?? `${symbol} stamp${locked ? ", not collected yet" : ""}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <mask id={`m${uid}`}>
          <rect width={STAMP_W} height={STAMP_H} fill="#fff" />
          {PERFS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6.2} fill="#000" />
          ))}
        </mask>
        {tier === "epic" && (
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={CELL_W} y2={CELL_H}>
            <stop offset="0" stopColor="#6038EB" />
            <stop offset="0.35" stopColor="#E26BF5" />
            <stop offset="0.65" stopColor="#3FD9B0" />
            <stop offset="1" stopColor="#FF9A6B" />
          </linearGradient>
        )}
        {tier === "legendary" && (
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={CELL_W} y2={CELL_H}>
            <stop offset="0" stopColor="#F9DE7A" />
            <stop offset="0.3" stopColor="#D9A520" />
            <stop offset="0.5" stopColor="#FFF3B8" />
            <stop offset="0.72" stopColor="#C8901A" />
            <stop offset="1" stopColor="#F6D462" />
          </linearGradient>
        )}
        <pattern id={`h${uid}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <circle cx="3.5" cy="3.5" r="1.5" fill={C.violet} />
        </pattern>
        <filter id={`e${uid}`} x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="0.5" floodColor="#1A1033" floodOpacity="0.4" />
        </filter>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.65" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width={STAMP_W} height={STAMP_H} fill={locked ? "#F3EFFD" : pal.paper} mask={`url(#m${uid})`} />

      <svg x={ART_X} y={ART_Y} width={CELL_W} height={CELL_H} viewBox={`0 0 ${CELL_W} ${CELL_H}`}>
        <CellScene index={index} P={pal} backdrop />
        {!locked && tier === "rare" && (
          <g transform="translate(5 4)" opacity={0.5} style={{ mixBlendMode: "multiply" }}>
            <Art P={ghost} />
          </g>
        )}
        {!locked && tier === "rare" && <Art P={pal} />}
        {!locked && tier === "common" && (
          <rect width={CELL_W} height={CELL_H} fill={`url(#h${uid})`} opacity={0.2} style={{ mixBlendMode: "multiply" }} />
        )}
        {!locked && tier === "epic" && (
          <g filter={`url(#e${uid})`}>
            <Art P={pal} />
          </g>
        )}
        {!locked && tier === "legendary" && (
          <rect className="foil-sheen" x={-CELL_W} y={0} width={CELL_W * 3} height={CELL_H} fill={`url(#s${uid})`} />
        )}
      </svg>
      <rect x={ART_X} y={ART_Y} width={CELL_W} height={CELL_H} fill="none" stroke={ink} strokeWidth={3} />

      {!bare && (
        <g fontFamily="var(--font-display), system-ui, sans-serif">
          <text x={ART_X} y={352} fontSize={26} fontWeight={800} fill={ink} letterSpacing={-0.5}>
            {symbol}
          </text>
          <text
            x={STAMP_W - ART_X - 22}
            y={343}
            fontSize={10.5}
            fontWeight={600}
            textAnchor="end"
            fill={ink}
            fontFamily="var(--font-mono), ui-monospace, monospace"
            letterSpacing={0.8}
          >
            {locked ? "LOCKED" : TIER_LABEL[tier].toUpperCase()}
          </text>
          {sub && (
            <text x={STAMP_W - ART_X - 22} y={356} fontSize={9.5} textAnchor="end" fill={ink} opacity={0.7} fontFamily="var(--font-mono), ui-monospace, monospace">
              {sub}
            </text>
          )}
        </g>
      )}
      {!bare && <TierMark tier={tier} x={STAMP_W - ART_X - 8} y={sub ? 345 : 340} s={7} fill={locked ? ink : TIER_COLOR[tier]} />}
    </svg>
  );
}
