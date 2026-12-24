import { C } from "./palette";
import { dropPath } from "./cells";

/**
 * InkSpin mark: a split capsule tilted 24° with one ink drop cut out of its negative space.
 * Original artwork. Works at 16 px and as a circular avatar.
 */
export function LogoMark({ size = 32, className, bg = false }: { size?: number; className?: string; bg?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      {bg && <circle cx="32" cy="32" r="32" fill={C.paper} />}
      <LogoMarkPaths />
    </svg>
  );
}

export function LogoMarkPaths({ top = C.violet, bottom = C.ink }: { top?: string; bottom?: string }) {
  // The drop is cut out with even-odd fill so whatever is behind the mark shows through.
  const drop = dropPath(32, 33.5, 13.5);
  return (
    <g transform="rotate(24 32 32)">
      <path fillRule="evenodd" fill={top} d={`M7 29.6A25 25 0 0 1 57 29.6Z ${drop}`} />
      <path fillRule="evenodd" fill={bottom} d={`M7 34.4A25 25 0 0 0 57 34.4Z ${drop}`} />
    </g>
  );
}

/**
 * Wordmark: original monoline letterforms drawn as strokes. The dot of the second "i" is an ink drop.
 */
export function Wordmark({ height = 22, className, color = "currentColor", accent = C.violet }: { height?: number; className?: string; color?: string; accent?: string }) {
  const w = (height * 290) / 100;
  return (
    <svg width={w} height={height} viewBox="0 0 290 100" className={className} role="img" aria-label="InkSpin" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke={color} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round">
        {/* I */}
        <path d="M10 16V70" />
        {/* n */}
        <path d="M34 36V70M34 50a13.5 14 0 0 1 27 0V70" />
        {/* k */}
        <path d="M84 16V70M108 36L86 54L110 70" />
        {/* S */}
        <path d="M160 26C154 13 128 13 128 29C128 44 161 40 161 57C161 73 132 73 126 60" />
        {/* p */}
        <path d="M184 36V92" />
        <ellipse cx="201" cy="53" rx="17" ry="17" />
        {/* i */}
        <path d="M241 38V70" />
        {/* n */}
        <path d="M263 36V70M263 50a13.5 14 0 0 1 27 0V70" transform="translate(-7 0)" />
      </g>
      <path d={dropPath(241, 15, 11)} fill={accent} />
    </svg>
  );
}

export function Logo({ className, height = 22 }: { className?: string; height?: number }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <LogoMark size={Math.round(height * 1.35)} />
      <Wordmark height={height} />
    </span>
  );
}
