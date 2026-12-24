import type { DrawReceipt } from "@/domain/types";

export interface CollectedStamp {
  slug: string;
  count: number;
  first: DrawReceipt;
  latest: DrawReceipt;
}

/** A settled draw whose outcome the player may see (the capsule has been opened). */
export function isRevealed(d: DrawReceipt): boolean {
  return Boolean(d.slug && d.openedAt && (d.status === "settled" || d.status === "claimed"));
}

export function isUnopened(d: DrawReceipt): boolean {
  return Boolean(d.slug && !d.openedAt && (d.status === "settled" || d.status === "claimed"));
}

export function isInFlight(d: DrawReceipt): boolean {
  return d.status === "swapping" || d.status === "signing" || d.status === "confirming" || d.status === "randomness" || d.status === "finalizing" || d.status === "stalled";
}

/** The Inkbook is an app collection derived from opened draws. It is not an NFT or a balance. */
export function collectionOf(draws: readonly DrawReceipt[]): Map<string, CollectedStamp> {
  const map = new Map<string, CollectedStamp>();
  for (const d of draws) {
    if (!isRevealed(d) || !d.slug) continue;
    const cur = map.get(d.slug);
    if (cur) {
      cur.count += 1;
      cur.latest = d;
    } else {
      map.set(d.slug, { slug: d.slug, count: 1, first: d, latest: d });
    }
  }
  return map;
}
