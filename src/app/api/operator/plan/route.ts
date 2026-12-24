import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { deploymentSchema } from "@/lib/chain/deployment";
import { ethUsd, planSlots } from "@/lib/server/kyber";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Prize amounts for a new edition, sized from live executable prices so each capsule costs
 * about `usd` (default $4) to stock. Same tokens and capsule counts as the published edition.
 */
export async function GET(req: Request) {
  if (process.env.NEXT_PUBLIC_MAINNET_REWARDS !== "1") return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const usd = Number(new URL(req.url).searchParams.get("usd") ?? "4");
  if (!(usd >= 1 && usd <= 4.5)) return NextResponse.json({ error: "Capsule value must be between $1 and $4.50." }, { status: 400 });
  try {
    const dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", "ink.json"), "utf8")));
    const price = await ethUsd(dep.entry.token);
    if (!price) return NextResponse.json({ error: "ETH price unavailable right now." }, { status: 502 });
    const slots = await planSlots(
      dep.tokens.map((t) => ({ address: t.address, symbol: t.symbol, decimals: t.decimals, count: t.initialCount })),
      usd,
      price,
    );
    const stockUsd = slots.reduce((a, s) => a + s.usdPerCapsule * s.count, 0);
    return NextResponse.json({ slots, stockUsd, ethUsd: price, targetUsd: usd, plannedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Planning failed." }, { status: 502 });
  }
}
