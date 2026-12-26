import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { poolDeploymentSchema } from "@/lib/pool/deployment";
import { ethUsd } from "@/lib/server/kyber";
import { planPool } from "@/lib/server/poolPlan";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const USDC_INK = "0x2D270e6886d130D724215A266106e6832161EAEd";

/**
 * Suggested prize table for the pool, sized from live executable prices on Ink. The operator
 * reviews it before publishing; the contract stores whatever is published.
 */
export async function GET(req: Request) {
  if (process.env.NEXT_PUBLIC_MAINNET_REWARDS !== "1") return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const priceUsd = Number(new URL(req.url).searchParams.get("priceUsd") ?? "1");
  if (!(priceUsd >= 0.25 && priceUsd <= 1.5)) return NextResponse.json({ error: "Spin price must be between $0.25 and $1.50." }, { status: 400 });
  try {
    // Token list from the prize pool record (it includes tokens added after edition 3).
    const pool = poolDeploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", "ink-pool.json"), "utf8")));
    const eth = await ethUsd(USDC_INK);
    if (!eth) return NextResponse.json({ error: "ETH price unavailable right now." }, { status: 502 });
    const plan = await planPool(pool.tokens, priceUsd, eth);
    return NextResponse.json({ ...plan, priceWei: plan.priceWei.toString(), priceUsd, ethUsd: eth, plannedAt: Date.now() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Planning failed." }, { status: 502 });
  }
}
