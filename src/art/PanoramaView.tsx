import { useId } from "react";
import { PAL_DEFAULT, PAL_LOCKED, type PrintPalette } from "./palette";
import { Backdrop, CELL_H, CELL_W, CELLS, cellOrigin, PANO_H, PANO_W } from "./cells";

function Layer({ P }: { P: PrintPalette }) {
  return (
    <>
      <Backdrop P={P} />
      {CELLS.map((Art, i) => {
        const o = cellOrigin(i);
        return (
          <g key={i} transform={`translate(${o.x} ${o.y})`}>
            <Art P={P} />
          </g>
        );
      })}
    </>
  );
}

/**
 * The whole underwater print shop as one SVG. Collected cells are revealed through a
 * mapped clip; everything else stays an embossed, uninked silhouette.
 */
export function PanoramaView({
  revealed,
  className,
  onCell,
  labels,
  palette = PAL_DEFAULT,
}: {
  /** Slot indexes that are collected. */
  revealed: ReadonlySet<number>;
  className?: string;
  onCell?: (index: number) => void;
  /** Accessible names per cell, used when cells are interactive. */
  labels?: string[];
  palette?: PrintPalette;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const all = revealed.size === CELLS.length;
  return (
    <svg viewBox={`0 0 ${PANO_W} ${PANO_H}`} className={className} role="img" aria-label={`Inkbook panorama: the print shop under the sea. ${revealed.size} of ${CELLS.length} pieces revealed.`} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={`c${uid}`}>
          {[...revealed].map((i) => {
            const o = cellOrigin(i);
            return <rect key={i} x={o.x} y={o.y} width={CELL_W} height={CELL_H} />;
          })}
        </clipPath>
      </defs>
      {!all && <Layer P={PAL_LOCKED} />}
      <g clipPath={all ? undefined : `url(#c${uid})`}>
        <Layer P={palette} />
      </g>
      {!all &&
        CELLS.map((_, i) => {
          const o = cellOrigin(i);
          return <rect key={i} x={o.x} y={o.y} width={CELL_W} height={CELL_H} fill="none" stroke="#B9AEDD" strokeWidth={1.5} strokeDasharray="3 7" />;
        })}
      {onCell &&
        CELLS.map((_, i) => {
          const o = cellOrigin(i);
          return (
            <rect
              key={i}
              x={o.x}
              y={o.y}
              width={CELL_W}
              height={CELL_H}
              fill="transparent"
              role="button"
              tabIndex={0}
              aria-label={labels?.[i] ?? `Piece ${i + 1}`}
              style={{ cursor: "pointer" }}
              onClick={() => onCell(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onCell(i);
                }
              }}
            />
          );
        })}
    </svg>
  );
}
