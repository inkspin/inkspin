import type { ReactNode } from "react";
import type { PrintPalette } from "./palette";

/**
 * "The Print Shop Under the Sea" — one original composition, five cells in a row
 * (one per token). The other nine vignettes below are kept for future, larger editions.
 * Each cell is the artwork for one stamp; together they form the Inkbook panorama.
 * Pure SVG, no text, no hooks: safe for static rendering and image export.
 */

export const CELL_W = 240;
export const CELL_H = 300;
export const COLS = 5;
export const ROWS = 1;
export const PANO_W = CELL_W * COLS;
export const PANO_H = CELL_H * ROWS;

export function cellOrigin(i: number): { x: number; y: number } {
  return { x: (i % COLS) * CELL_W, y: Math.floor(i / COLS) * CELL_H };
}

type P = PrintPalette;
type CellProps = { P: P };

const J = { strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function dropPath(cx: number, cy: number, s: number): string {
  const r = 0.72 * s;
  return `M${cx} ${cy - s}C${cx} ${cy - s} ${cx + r} ${cy - 0.05 * s} ${cx + r} ${cy + 0.4 * s}A${r} ${r} 0 1 1 ${cx - r} ${cy + 0.4 * s}C${cx - r} ${cy - 0.05 * s} ${cx} ${cy - s} ${cx} ${cy - s}Z`;
}

function sparkle(cx: number, cy: number, s: number): string {
  const k = s * 0.22;
  return `M${cx} ${cy - s}L${cx + k} ${cy - k}L${cx + s} ${cy}L${cx + k} ${cy + k}L${cx} ${cy + s}L${cx - k} ${cy + k}L${cx - s} ${cy}L${cx - k} ${cy - k}Z`;
}

function Bubbles({ P, pts }: { P: P; pts: [number, number, number][] }) {
  return (
    <g fill="none" stroke={P.ink} strokeWidth={2.5} opacity={0.7}>
      {pts.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={P.paper} />
          <path d={`M${x - r * 0.45} ${y - r * 0.1}A${r * 0.5} ${r * 0.5} 0 0 1 ${x - r * 0.05} ${y - r * 0.5}`} strokeWidth={1.6} />
        </g>
      ))}
    </g>
  );
}

function Cap({ P, x, y, r, rot = -18 }: { P: P; x: number; y: number; r: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} {...J}>
      <circle r={r} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <path d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <path d={`M${-r * 0.55} ${-r * 0.45}A${r * 0.7} ${r * 0.7} 0 0 1 ${-r * 0.1} ${-r * 0.72}`} stroke={P.paper} strokeWidth={2.5} fill="none" />
    </g>
  );
}

/* ───────────── top row: the upper shop (shelf at y = 270) ───────────── */

function InkWell({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M92 14L101 72M148 14L139 72" stroke={P.ink} strokeWidth={3.5} strokeDasharray="1 7" />
      <rect x={108} y={54} width={24} height={16} rx={3} fill={P.ink} />
      <rect x={102} y={68} width={36} height={28} rx={4} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={158} r={66} fill={P.paper} />
      <path d="M56.5 176Q88 164 120 176T183.5 176A66 66 0 0 1 56.5 176Z" fill={P.spot} />
      <circle cx={120} cy={158} r={66} fill="none" stroke={P.ink} strokeWidth={4} />
      <path d="M72 138A52 52 0 0 1 100 108" stroke={P.tint} strokeWidth={7} fill="none" />
      <rect x={95} y={124} width={50} height={40} rx={5} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <path d={dropPath(120, 146, 12)} fill={P.ink} />
      <rect x={112} y={221} width={16} height={12} rx={2} fill={P.ink} />
      <path d={dropPath(120, 250, 9)} fill={P.spot} stroke={P.ink} strokeWidth={2.5} />
      <ellipse cx={120} cy={268} rx={20} ry={3.5} fill={P.spot} />
      <Bubbles P={P} pts={[[32, 120, 7], [44, 92, 4], [208, 210, 6], [214, 60, 9]]} />
    </g>
  );
}

function DryingLine({ P }: CellProps) {
  const peg = <rect x={-5} y={-9} width={10} height={20} rx={2.5} fill={P.ink} />;
  return (
    <g {...J}>
      <path d="M0 60Q120 96 240 66" stroke={P.ink} strokeWidth={3} fill="none" />
      <g transform="translate(50 80) rotate(-7)">
        <rect x={-30} y={0} width={60} height={86} fill={P.paper} stroke={P.ink} strokeWidth={4} />
        <circle cx={0} cy={38} r={18} fill={P.spot} />
        <path d="M-18 68H18" stroke={P.ink} strokeWidth={3} />
        {peg}
      </g>
      <g transform="translate(122 92) rotate(3)">
        <rect x={-35} y={0} width={70} height={100} fill={P.paper} stroke={P.ink} strokeWidth={4} />
        <path d="M-24 30q8-10 16 0t16 0t16 0M-24 52q8-10 16 0t16 0t16 0M-24 74q8-10 16 0t16 0t16 0" stroke={P.spot} strokeWidth={6} fill="none" />
        {peg}
      </g>
      <g transform="translate(194 82) rotate(9)">
        <rect x={-28} y={0} width={56} height={80} fill={P.paper} stroke={P.ink} strokeWidth={4} />
        <path d={dropPath(0, 36, 17)} fill={P.ink} />
        <circle cx={0} cy={41} r={5} fill={P.spot} />
        {peg}
      </g>
      <path d={dropPath(46, 196, 6)} fill={P.spot} />
      <path d={dropPath(128, 214, 5)} fill={P.spot} />
      <rect x={64} y={250} width={112} height={20} rx={4} fill={P.tint} stroke={P.ink} strokeWidth={4} />
      <rect x={84} y={238} width={56} height={14} rx={7} fill={P.spot} stroke={P.ink} strokeWidth={3.5} />
      <path d="M140 245H166" stroke={P.ink} strokeWidth={5} />
      <Bubbles P={P} pts={[[214, 196, 6], [222, 172, 4], [22, 200, 5]]} />
    </g>
  );
}

function NightShift({ P }: CellProps) {
  const bolts = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    return <circle key={i} cx={Math.round(120 + Math.cos(a) * 73)} cy={Math.round(126 + Math.sin(a) * 73)} r={3.4} fill={P.paper} />;
  });
  return (
    <g {...J}>
      <circle cx={120} cy={126} r={82} fill={P.ink} />
      <circle cx={120} cy={126} r={64} fill={P.spot} />
      <path d="M72 108q10-8 20 0t20 0M132 92q9-7 18 0t18 0M82 150q9-7 18 0" stroke={P.paper} strokeWidth={3} fill="none" opacity={0.75} />
      {bolts}
      <path d="M104 120C150 96 204 138 176 190C158 224 110 212 112 246" stroke={P.ink} strokeWidth={28} fill="none" />
      {[[150, 113], [176, 138], [180, 170], [162, 200], [132, 214]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4.5} fill={P.paper} />
      ))}
      <g transform="translate(112 254) rotate(14)">
        <rect x={-46} y={-8} width={92} height={13} rx={4} fill={P.paper} stroke={P.ink} strokeWidth={4} />
        <rect x={-46} y={5} width={92} height={7} rx={2} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      </g>
      <Bubbles P={P} pts={[[30, 60, 6], [212, 56, 8], [220, 236, 5]]} />
    </g>
  );
}

function TypeDrawer({ P }: CellProps) {
  const rows = [110, 162, 214];
  return (
    <g {...J}>
      <rect x={44} y={98} width={152} height={172} rx={5} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={36} y={88} width={168} height={14} rx={4} fill={P.ink} />
      {rows.map((y, r) => (
        <g key={y}>
          <rect x={54} y={y} width={132} height={44} fill={P.tint} stroke={P.ink} strokeWidth={3} />
          {[0, 1, 2, 3].map((c) => (
            <rect key={c} x={60 + c * 32} y={y + 8} width={22} height={22} rx={2} fill={(c + r) % 3 === 0 ? P.spot : (c + r) % 3 === 1 ? P.ink : P.paper} stroke={P.ink} strokeWidth={2.5} />
          ))}
          <path d={`M110 ${y + 38}H130`} stroke={P.ink} strokeWidth={4} />
        </g>
      ))}
      <g transform="translate(82 50) rotate(-14)">
        <rect x={-15} y={-15} width={30} height={30} rx={3} fill={P.ink} />
        <path d="M-7 8L0-8L7 8M-4 3H4" stroke={P.paper} strokeWidth={3} fill="none" />
      </g>
      <g transform="translate(138 34) rotate(10)">
        <rect x={-15} y={-15} width={30} height={30} rx={3} fill={P.spot} stroke={P.ink} strokeWidth={3} />
        <circle r={6.5} stroke={P.paper} strokeWidth={3.5} fill="none" />
      </g>
      <g transform="translate(182 62) rotate(22)">
        <rect x={-14} y={-14} width={28} height={28} rx={3} fill={P.paper} stroke={P.ink} strokeWidth={4} />
        <path d="M-5-7V7M-5 0L6-7M-5 0L6 7" stroke={P.ink} strokeWidth={3} fill="none" />
      </g>
      <Bubbles P={P} pts={[[24, 150, 5], [220, 130, 6], [216, 104, 3.5]]} />
    </g>
  );
}

function PigmentShelf({ P }: CellProps) {
  return (
    <g {...J}>
      <rect x={24} y={196} width={46} height={74} rx={6} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={27} y={224} width={40} height={43} rx={3} fill={P.spot} />
      <rect x={20} y={186} width={54} height={13} rx={3} fill={P.ink} />
      <rect x={34} y={236} width={26} height={18} rx={2} fill={P.paper} stroke={P.ink} strokeWidth={2.5} />
      <rect x={82} y={164} width={40} height={106} rx={6} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={85} y={186} width={34} height={81} rx={3} fill={P.ink} />
      <rect x={78} y={154} width={48} height={13} rx={3} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <path d="M92 196V250" stroke={P.paper} strokeWidth={4} opacity={0.6} />
      <path d="M140 224C140 170 226 170 226 224Z" fill={P.tint} stroke={P.ink} strokeWidth={4} transform="rotate(-30 226 224)" />
      <Cap P={P} x={158} y={214} r={14} rot={-30} />
      <Cap P={P} x={186} y={208} r={14} rot={20} />
      <Cap P={P} x={210} y={216} r={12} rot={-8} />
      <rect x={134} y={222} width={96} height={48} rx={4} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M152 222V270M212 222V270" stroke={P.ink} strokeWidth={4} />
      <rect x={174} y={234} width={16} height={18} rx={3} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <circle cx={182} cy={242} r={2.5} fill={P.ink} />
      <path d="M30 60q10-12 20 0t20 0M150 80q10-12 20 0t20 0" stroke={P.spot} strokeWidth={4} fill="none" opacity={0.6} />
      <Bubbles P={P} pts={[[124, 120, 6], [112, 96, 4], [206, 130, 8]]} />
    </g>
  );
}

function LanternFish({ P }: CellProps) {
  return (
    <g {...J}>
      <circle cx={46} cy={98} r={30} fill={P.spot} opacity={0.22} />
      <path d="M116 124C104 66 60 54 46 88" stroke={P.ink} strokeWidth={4} fill="none" />
      <circle cx={46} cy={98} r={12} fill={P.spot} stroke={P.ink} strokeWidth={3.5} />
      <path d="M46 62V52M20 76l-8-6M12 104H2M72 76l8-6M24 126l-6 8" stroke={P.spot} strokeWidth={3.5} />
      <path d="M194 168L234 136L226 168L234 202Z" fill={P.ink} />
      <path d="M108 124L138 92L154 126Z" fill={P.ink} />
      <ellipse cx={130} cy={170} rx={72} ry={54} fill={P.ink} />
      <ellipse cx={126} cy={196} rx={44} ry={16} fill={P.spot} />
      <path d="M150 200L166 226L134 216Z" fill={P.ink} />
      <circle cx={94} cy={152} r={15} fill={P.paper} />
      <circle cx={90} cy={153} r={6.5} fill={P.ink} />
      <path d="M62 176L73 170L82 181L92 173L101 184L112 177" stroke={P.paper} strokeWidth={4} fill="none" />
      <rect x={150} y={254} width={72} height={16} rx={2} fill={P.paper} stroke={P.ink} strokeWidth={3.5} />
      <rect x={158} y={241} width={56} height={13} rx={2} fill={P.spot} stroke={P.ink} strokeWidth={3.5} />
      <Bubbles P={P} pts={[[40, 180, 5], [30, 158, 3.5], [206, 70, 7], [36, 232, 6]]} />
    </g>
  );
}

function ShelfCatfish({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M150 100L190 100L216 204L124 204Z" fill={P.spot} opacity={0.13} />
      <path d="M170 14V70" stroke={P.ink} strokeWidth={3.5} />
      <path d="M144 102L170 68L196 102Z" fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M22 214Q41 176 60 214" stroke={P.ink} strokeWidth={3.5} fill="none" />
      <rect x={18} y={214} width={46} height={56} rx={4} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={18} y={232} width={46} height={16} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <rect x={186} y={206} width={42} height={64} rx={4} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M184 206H230M198 206V226a5 5 0 0 0 10 0V206" stroke={P.ink} strokeWidth={4} fill={P.paper} />
      <path d="M112 224L126 196L142 226Z" fill={P.ink} />
      <path d="M62 258C62 226 96 214 130 222C160 228 172 246 184 228C192 216 206 224 200 240C194 258 180 268 150 268L80 268C70 268 62 266 62 258Z" fill={P.ink} />
      <path d="M78 258Q112 248 150 260" stroke={P.spot} strokeWidth={6} fill="none" />
      <path d="M82 240q6 6 13 0" stroke={P.paper} strokeWidth={3} fill="none" />
      <path d="M64 248C44 240 38 256 28 250M66 256C48 264 46 274 36 268M72 236C58 220 50 226 44 214" stroke={P.ink} strokeWidth={3} fill="none" />
      <Bubbles P={P} pts={[[98, 194, 4], [106, 172, 6.5], [120, 146, 9]]} />
    </g>
  );
}

/* ───────────── bottom row: the shop floor (floor at y = 260) ───────────── */

function DiverCat({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M120 46C120 16 172 30 178 0" stroke={P.ink} strokeWidth={4} fill="none" />
      <path d="M156 176C192 178 198 150 180 142" stroke={P.ink} strokeWidth={11} fill="none" />
      <path d="M84 188C80 142 100 128 120 128C140 128 160 142 156 188Z" fill={P.ink} />
      <ellipse cx={120} cy={168} rx={13} ry={17} fill={P.spot} />
      <circle cx={120} cy={90} r={47} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <rect x={162} y={80} width={14} height={20} rx={3} fill={P.ink} />
      <rect x={84} y={128} width={72} height={13} rx={4} fill={P.ink} />
      <circle cx={120} cy={90} r={31} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d="M99 84L103 66L115 79ZM141 84L137 66L125 79Z" fill={P.ink} />
      <ellipse cx={120} cy={97} rx={23} ry={18} fill={P.ink} />
      <circle cx={111} cy={94} r={4.5} fill={P.paper} />
      <circle cx={129} cy={94} r={4.5} fill={P.paper} />
      <path d="M111 91.5V96.5M129 91.5V96.5" stroke={P.ink} strokeWidth={2} />
      <path d="M117 102L120 105L123 102Z" fill={P.spot} />
      <path d="M100 103L88 100M100 107L89 110M140 103L152 100M140 107L151 110" stroke={P.paper} strokeWidth={1.8} />
      {[40, 90, 140, 220, 270, 320].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return <circle key={deg} cx={Math.round(120 + Math.cos(a) * 39)} cy={Math.round(90 + Math.sin(a) * 39)} r={2.6} fill={P.ink} />;
      })}
      <ellipse cx={104} cy={186} rx={10} ry={6} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <ellipse cx={136} cy={186} rx={10} ry={6} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <rect x={20} y={196} width={200} height={64} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={12} y={188} width={216} height={13} rx={3} fill={P.ink} />
      <rect x={36} y={212} width={168} height={36} fill={P.tint} stroke={P.ink} strokeWidth={3} />
      <path d={dropPath(120, 230, 11)} fill={P.spot} stroke={P.ink} strokeWidth={2.5} />
      <path d="M180 188A14 14 0 0 1 208 188Z" fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <circle cx={194} cy={171} r={3} fill={P.ink} />
      <Bubbles P={P} pts={[[34, 80, 6], [46, 52, 4], [212, 120, 5]]} />
    </g>
  );
}

function HookPulley({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M26 260C14 236 38 222 26 198C16 178 36 166 28 148" stroke={P.spot} strokeWidth={9} fill="none" />
      <path d="M120 0V34M120 72V92" stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={52} r={21} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={52} r={12} fill="none" stroke={P.spot} strokeWidth={4} />
      <circle cx={120} cy={52} r={5} fill={P.ink} />
      <rect x={109} y={88} width={22} height={15} rx={3} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <path d="M120 103V120C120 144 152 144 152 122" stroke={P.ink} strokeWidth={8} fill="none" />
      <path d="M132 142L70 186M134 142L190 186" stroke={P.ink} strokeWidth={3} />
      <rect x={76} y={172} width={106} height={14} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <path d="M82 177H176" stroke={P.paper} strokeWidth={2} />
      <rect x={62} y={186} width={134} height={62} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d="M96 186V248M162 186V248M96 248L162 186" stroke={P.ink} strokeWidth={3} />
      <rect x={112} y={206} width={34} height={22} fill={P.tint} stroke={P.ink} strokeWidth={2.5} />
      <path d={dropPath(129, 217, 6)} fill={P.ink} />
      <ellipse cx={130} cy={262} rx={62} ry={4} fill={P.tint} />
      <Bubbles P={P} pts={[[206, 96, 7], [214, 68, 4.5], [54, 110, 5]]} />
    </g>
  );
}

function DoorCrab({ P }: CellProps) {
  const claw = (x: number, y: number, r: number, rot: number) => (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <circle r={r} fill={P.ink} />
      <path d={`M0 0L${r + 2} ${-r * 0.5}L${r + 2} ${r * 0.3}Z`} fill={P.paper} />
    </g>
  );
  return (
    <g {...J}>
      <path d="M74 260V112A50 50 0 0 1 174 112V260Z" fill={P.tint} stroke={P.ink} strokeWidth={4} />
      <circle cx={124} cy={118} r={23} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M124 95V141M101 118H147" stroke={P.ink} strokeWidth={3} />
      <path d="M90 170H158V244H90Z" fill="none" stroke={P.ink} strokeWidth={2.5} opacity={0.6} />
      <circle cx={160} cy={176} r={5} fill={P.ink} />
      <path d="M80 196V92" stroke={P.ink} strokeWidth={5} />
      <path d="M62 92H98M62 92V80M98 92V80" stroke={P.ink} strokeWidth={4} fill="none" />
      <rect x={56} y={62} width={48} height={20} rx={10} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M114 218L86 200" stroke={P.ink} strokeWidth={9} />
      {claw(80, 194, 13, -120)}
      <path d="M190 216L212 198" stroke={P.ink} strokeWidth={8} />
      {claw(218, 190, 11, -60)}
      <path d="M112 230L94 242L90 258M116 238L104 252L104 260M190 230L208 242L212 258M186 238L198 252L198 260" stroke={P.ink} strokeWidth={5} fill="none" />
      <path d="M140 202L136 182M164 202L168 182" stroke={P.ink} strokeWidth={4} />
      <ellipse cx={152} cy={224} rx={45} ry={27} fill={P.ink} />
      <path d="M122 214Q152 196 182 214" stroke={P.spot} strokeWidth={6} fill="none" />
      <circle cx={136} cy={180} r={7.5} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <circle cx={168} cy={180} r={7.5} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <circle cx={137} cy={181} r={2.6} fill={P.ink} />
      <circle cx={167} cy={181} r={2.6} fill={P.ink} />
      <path d="M142 232q10 7 20 0" stroke={P.paper} strokeWidth={3} fill="none" />
      <Bubbles P={P} pts={[[30, 150, 6], [38, 124, 4], [214, 110, 5]]} />
    </g>
  );
}

function Registration({ P }: CellProps) {
  return (
    <g {...J}>
      <rect x={40} y={204} width={13} height={56} fill={P.ink} />
      <rect x={187} y={204} width={13} height={56} fill={P.ink} />
      <path d="M53 252L187 214" stroke={P.ink} strokeWidth={3.5} />
      <path d="M58 188L82 92H198L174 188Z" fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <circle cx={128} cy={140} r={25} fill="none" stroke={P.spot} strokeWidth={7} />
      <circle cx={128} cy={140} r={9} fill={P.spot} />
      <path d="M128 104V176M92 140H164" stroke={P.ink} strokeWidth={3} />
      <path d="M92 104h10M92 104v10M176 104h-10M176 104v10M84 176h10M168 176h-10" stroke={P.ink} strokeWidth={2.5} fill="none" opacity={0.8} />
      <rect x={24} y={186} width={192} height={22} rx={4} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d="M36 197H132" stroke={P.spot} strokeWidth={5} />
      <rect x={146} y={164} width={60} height={22} rx={7} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <circle cx={206} cy={176} r={21} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d="M206 155V197M185 176H227M191 161L221 191M221 161L191 191" stroke={P.ink} strokeWidth={2.5} />
      <circle cx={206} cy={176} r={5} fill={P.ink} />
      <circle cx={224} cy={160} r={5.5} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <rect x={84} y={236} width={34} height={24} rx={3} fill={P.spot} stroke={P.ink} strokeWidth={3.5} />
      <path d="M84 244H118" stroke={P.ink} strokeWidth={3} />
      <Bubbles P={P} pts={[[30, 90, 7], [40, 60, 4.5], [222, 70, 6]]} />
    </g>
  );
}

function PaperStack({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M26 196L72 82" stroke={P.ink} strokeWidth={7} />
      <rect x={-20} y={-6} width={40} height={12} rx={3} fill={P.spot} stroke={P.ink} strokeWidth={3} transform="translate(72 82) rotate(22)" />
      <rect x={18} y={196} width={80} height={64} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d="M18 206H98M18 216H98M18 226H98M18 236H98M18 246H98" stroke={P.ink} strokeWidth={1.4} opacity={0.5} />
      <rect x={48} y={196} width={20} height={64} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <rect x={118} y={94} width={13} height={108} fill={P.ink} />
      <rect x={201} y={94} width={13} height={108} fill={P.ink} />
      <rect x={110} y={84} width={112} height={15} rx={3} fill={P.ink} />
      <path d="M131 114H201V162L131 138Z" fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M140 124H192" stroke={P.paper} strokeWidth={3} opacity={0.8} />
      <path d="M212 92L234 54" stroke={P.ink} strokeWidth={6} />
      <circle cx={232} cy={56} r={8} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <rect x={134} y={184} width={64} height={16} fill={P.paper} stroke={P.ink} strokeWidth={3} />
      <path d="M134 190H198M134 195H198" stroke={P.ink} strokeWidth={1.2} opacity={0.5} />
      <rect x={108} y={200} width={116} height={60} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <rect x={122} y={214} width={88} height={32} fill={P.tint} stroke={P.ink} strokeWidth={3} />
      <path d="M150 230H182" stroke={P.ink} strokeWidth={4} />
      <Bubbles P={P} pts={[[90, 150, 5], [98, 128, 3.5], [36, 60, 7]]} />
    </g>
  );
}

function DivingBell({ P }: CellProps) {
  return (
    <g {...J}>
      <path d="M120 0V50" stroke={P.ink} strokeWidth={4} strokeDasharray="1 8" />
      <circle cx={120} cy={58} r={9} fill="none" stroke={P.ink} strokeWidth={4} />
      <path d="M120 66L176 96L192 170L176 226H64L48 170L64 96Z" fill={P.paper} />
      <path d="M120 66L96 150H144Z" fill={P.spot} />
      <path d="M96 150L120 226H64L48 170Z" fill={P.tint} />
      <path d="M176 96L144 150L192 170Z" fill={P.tint} />
      <path d="M64 96L96 150L48 170M176 96L144 150L192 170M120 66L96 150L120 226L144 150Z" stroke={P.ink} strokeWidth={2.5} fill="none" />
      <path d="M120 66L176 96L192 170L176 226H64L48 170L64 96Z" fill="none" stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={172} r={19} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={172} r={10} fill={P.spot} />
      <path d="M112 166a10 10 0 0 1 7-5" stroke={P.paper} strokeWidth={2.5} fill="none" />
      <rect x={54} y={224} width={132} height={13} rx={4} fill={P.ink} />
      <path d="M72 237L62 260M168 237L178 260" stroke={P.ink} strokeWidth={6} />
      <Bubbles P={P} pts={[[208, 212, 5], [214, 182, 8], [205, 148, 6], [216, 112, 10], [207, 76, 5], [214, 44, 7], [28, 130, 5]]} />
    </g>
  );
}

function GoldPress({ P }: CellProps) {
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI + (i * Math.PI) / 6;
    const x1 = 120 + Math.cos(a) * 30, y1 = 190 + Math.sin(a) * 30;
    const x2 = 120 + Math.cos(a) * 40, y2 = 190 + Math.sin(a) * 40;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join("");
  return (
    <g {...J}>
      <path d={sparkle(30, 64, 12)} fill={P.spot} stroke={P.ink} strokeWidth={2} />
      <path d={sparkle(214, 52, 9)} fill={P.spot} stroke={P.ink} strokeWidth={2} />
      <path d={sparkle(26, 176, 7)} fill={P.spot} stroke={P.ink} strokeWidth={2} />
      <path d={sparkle(218, 196, 6)} fill={P.spot} stroke={P.ink} strokeWidth={2} />
      <path d="M50 86Q120 26 190 86Z" fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <circle cx={120} cy={66} r={9} fill={P.ink} />
      <circle cx={120} cy={36} r={11} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d={dropPath(120, 37, 6)} fill={P.spot} />
      <rect x={58} y={84} width={18} height={124} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <rect x={164} y={84} width={18} height={124} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <rect x={111} y={84} width={18} height={44} fill={P.ink} />
      <path d="M113 94H127M113 103H127M113 112H127" stroke={P.paper} strokeWidth={2.2} />
      <path d="M120 104L206 122" stroke={P.ink} strokeWidth={7} />
      <circle cx={210} cy={123} r={9} fill={P.spot} stroke={P.ink} strokeWidth={3} />
      <rect x={78} y={126} width={84} height={17} rx={3} fill={P.paper} stroke={P.ink} strokeWidth={4} />
      <path d={rays} stroke={P.spot} strokeWidth={3.5} />
      <Cap P={P} x={120} y={189} r={17} />
      <rect x={50} y={206} width={140} height={30} fill={P.spot} stroke={P.ink} strokeWidth={4} />
      <path d="M64 221H176" stroke={P.paper} strokeWidth={3} opacity={0.8} />
      <rect x={38} y={236} width={164} height={24} rx={4} fill={P.ink} />
    </g>
  );
}

/** Every vignette drawn so far. Floor-standing scenes work in a single-row panorama. */
export const ALL_CELLS = { InkWell, DryingLine, NightShift, TypeDrawer, PigmentShelf, LanternFish, ShelfCatfish, DiverCat, HookPulley, DoorCrab, Registration, PaperStack, DivingBell, GoldPress };

/** Slot order: HKT, SENTRY, BEAST, WIRED, QUOTRON. */
export const CELLS: ((p: CellProps) => ReactNode)[] = [HookPulley, DoorCrab, DiverCat, DivingBell, GoldPress];

/** Continuous background for the whole composition, in panorama coordinates (one floor row). */
export function Backdrop({ P }: CellProps) {
  const planks: string[] = [];
  for (let y = 82; y < 250; y += 56) planks.push(`M0 ${y}H${PANO_W}`);
  return (
    <g>
      <rect width={PANO_W} height={PANO_H} fill={P.paper} />
      <path d={planks.join("")} stroke={P.ink} strokeWidth={1.5} opacity={0.08} />
      <g fill={P.spot} opacity={0.07}>
        <path d="M80 0L230 0L120 300L-30 300Z" />
        <path d="M520 0L640 0L540 300L420 300Z" />
        <path d="M960 0L1110 0L1010 300L860 300Z" />
      </g>
      <rect width={PANO_W} height={14} fill={P.ink} />
      <path d={`M0 28H${PANO_W}`} stroke={P.spot} strokeWidth={8} />
      {Array.from({ length: COLS + 1 }, (_, c) => (
        <rect key={c} x={c * CELL_W - 7} y={20} width={14} height={16} rx={2} fill={P.ink} />
      ))}
      <rect y={260} width={PANO_W} height={40} fill={P.ink} />
      <path d={`M0 280H${PANO_W}`} stroke={P.paper} strokeWidth={2} strokeDasharray="34 26" opacity={0.5} />
    </g>
  );
}

/** One cell's art over its slice of the backdrop, in 240 × 300 local coordinates. */
export function CellScene({ index, P, backdrop = true }: { index: number; P: P; backdrop?: boolean }) {
  const o = cellOrigin(index);
  const Art = CELLS[index];
  return (
    <>
      {backdrop && (
        <g transform={`translate(${-o.x} ${-o.y})`}>
          <Backdrop P={P} />
        </g>
      )}
      <Art P={P} />
    </>
  );
}
