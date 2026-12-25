import { NextResponse } from "next/server";
import { ethUsd } from "@/lib/server/kyber";

export const dynamic = "force-dynamic";

const USDC_INK = "0x2D270e6886d130D724215A266106e6832161EAEd";
let cache: { at: number; value: number | null } = { at: 0, value: null };

/** ETH price in USD on Ink (from a KyberSwap quote), cached for a minute. For display only. */
export async function GET() {
  if (Date.now() - cache.at > 60_000) cache = { at: Date.now(), value: await ethUsd(USDC_INK) };
  return NextResponse.json({ ethUsd: cache.value }, { headers: { "Cache-Control": "public, max-age=60" } });
}
