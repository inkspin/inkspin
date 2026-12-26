import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { FIRST_PRESS } from "@/domain/manifest";
import { deploymentSchema } from "@/lib/chain/deployment";
import { RPC_URLS } from "@/lib/chain/networks";
import { buildPurchase, simulatePurchase } from "@/lib/server/kyber";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Quote + simulate one ETH → prize-token purchase on Ink for the operator's own wallet.
 * Only the edition's prize tokens can be quoted. The response is an unsigned transaction; the
 * operator's wallet shows it and the operator decides whether to sign it.
 */
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    if (hits.size > 2000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 20;
}

export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_MAINNET_REWARDS !== "1") return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  if (limited((req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim())) return NextResponse.json({ error: "Too many quotes. Wait a minute." }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as { token?: string; wallet?: string; target?: string };
  if (!body.token || !body.wallet || !body.target || !isAddress(body.token) || !isAddress(body.wallet) || !/^[1-9]\d{0,40}$/.test(body.target)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  // Allow only prize tokens: from the published deployment, plus the edition manifest.
  const allowed = new Set(FIRST_PRESS.slots.map((s) => s.candidateAddress.toLowerCase()));
  try {
    const dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", "ink.json"), "utf8")));
    dep.tokens.forEach((t) => allowed.add(t.address.toLowerCase()));
  } catch {}
  // Plus every token listed in the prize pool record (tokens added to the pool after edition 3).
  try {
    const pool = JSON.parse(await readFile(path.join(process.cwd(), "deployments", "ink-pool.json"), "utf8")) as { tokens?: { address: string }[] };
    pool.tokens?.forEach((t) => allowed.add(t.address.toLowerCase()));
  } catch {}
  if (!allowed.has(body.token.toLowerCase())) return NextResponse.json({ error: "Only InkSpin prize tokens can be quoted." }, { status: 400 });

  try {
    const purchase = await buildPurchase(body.token, body.wallet, body.target);
    const simulation = await simulatePurchase(RPC_URLS.ink[0], purchase);
    return NextResponse.json({ purchase, simulation }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Quote failed." }, { status: 502 });
  }
}
