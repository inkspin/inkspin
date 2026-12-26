import Image from "next/image";

/**
 * Token logo, served from /public/tokens (fetched once from DEX Screener, checked to be a plain
 * JPEG, and stored in the repo so visitors never load third-party images). Tokens without a
 * logo get a lettered badge.
 */
const LOGOS: Record<string, string> = {
  "hkt-8258": "/tokens/hkt-8258.jpg",
  "sentry-46b8": "/tokens/sentry-46b8.jpg",
  "beast-194a": "/tokens/beast-194a.jpg",
  "wired-006c": "/tokens/wired-006c.jpg",
  "quotron-2012": "/tokens/quotron-2012.jpg",
  "mim-a248": "/tokens/mim-a248.jpg",
};

export function TokenIcon({ slug, symbol, size = 20, className = "" }: { slug: string; symbol: string; size?: number; className?: string }) {
  const src = LOGOS[slug];
  if (src) {
    return <Image src={src} alt="" width={size} height={size} unoptimized className={`inline-block shrink-0 rounded-full border border-line bg-card object-cover ${className}`} style={{ width: size, height: size }} />;
  }
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full border border-ink bg-lilac font-display font-bold text-ink ${className}`} style={{ width: size, height: size, fontSize: Math.max(8, size * 0.42) }}>
      {symbol.slice(0, 2).toUpperCase()}
    </span>
  );
}
