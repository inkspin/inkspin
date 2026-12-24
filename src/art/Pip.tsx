import { dropPath } from "./cells";

/**
 * Pip — a tiny four-armed ink-drop printmaker. Original character.
 * Drawn around (0,0), roughly 64 × 72 units. Pose is switched with data-pose and CSS.
 */
export type PipPose = "idle" | "brace" | "stamp";

export function Pip({ pose = "idle" }: { pose?: PipPose }) {
  const arm = { stroke: "#8E6CF5", strokeWidth: 5, strokeLinecap: "round" as const, fill: "none" };
  return (
    <g className="pip" data-pose={pose}>
      <g className="pip-body">
        {/* arms: idle */}
        <g className="pip-arms pip-arms-idle" {...arm}>
          <path d="M-15 2Q-26 -2 -27 -14" />
          <path d="M15 2Q26 -2 27 -14" />
          <path d="M-16 16Q-27 18 -29 28" />
          <path d="M16 16Q27 18 29 28" />
        </g>
        {/* arms: braced against the window */}
        <g className="pip-arms pip-arms-brace" {...arm}>
          <path d="M-15 2L-36 -12" />
          <path d="M15 2L36 -12" />
          <path d="M-16 14L-36 24" />
          <path d="M16 14L36 24" />
        </g>
        {/* arms: stamping */}
        <g className="pip-arms pip-arms-stamp" {...arm}>
          <path d="M-15 2Q-26 -2 -27 -14" />
          <path d="M-16 16Q-27 18 -29 28" />
          <path d="M16 16Q24 22 22 30" />
          <g className="pip-stamp-arm">
            <path d="M15 2Q30 4 30 16" />
            <rect x={22} y={16} width={16} height={8} rx={2} fill="#69F1CA" stroke="none" />
            <rect x={19} y={24} width={22} height={6} rx={1.5} fill="#FF663F" stroke="none" />
          </g>
        </g>
        <path d={dropPath(0, 2, 27)} fill="#8E6CF5" />
        <path d="M-11 4a14 14 0 0 1 5-12" stroke="#C9B8FF" strokeWidth={3.5} strokeLinecap="round" fill="none" />
        {/* eyes */}
        <g className="pip-eyes">
          <ellipse cx={-7} cy={10} rx={5.2} ry={6} fill="#fff" />
          <ellipse cx={7} cy={10} rx={5.2} ry={6} fill="#fff" />
          <circle cx={-6} cy={11} r={2.6} fill="#1A1033" />
          <circle cx={8} cy={11} r={2.6} fill="#1A1033" />
        </g>
        <g className="pip-squint" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none">
          <path d="M-11 8L-4 11L-11 14" />
          <path d="M11 8L4 11L11 14" />
        </g>
        <path className="pip-mouth" d="M-4 20q4 4 8 0" stroke="#1A1033" strokeWidth={2.2} strokeLinecap="round" fill="none" />
      </g>
    </g>
  );
}
