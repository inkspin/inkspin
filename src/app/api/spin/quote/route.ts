import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createPublicClient, erc20Abi, getAddress, http, isAddress } from "viem";
import { ink } from "viem/chains";
import { deploymentSchema } from "@/lib/chain/deployment";
import { RPC_URLS } from "@/lib/chain/networks";
import { buildPurchase, simulatePurchase } from "@/lib/server/kyber";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Pay-with-ETH for players: quotes ETH → exactly the USDC still missing for one spin (never more
 * than the entry price), simulates it, and returns an unsigned swap for the player's own wallet.
 * The machine itself only ever receives USDC.
 */
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n += 1;
  return h.n > 12;
}

export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_MAINNET_REWARDS !== "1") return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  if (limited((req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim())) return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { wallet?: string };
  if (!body.wallet || !isAddress(body.wallet)) return NextResponse.json({ error: "Invalid wallet." }, { status: 400 });
  const wallet = getAddress(body.wallet);

  try {
    const dep = deploymentSchema.parse(JSON.parse(await readFile(path.join(process.cwd(), "deployments", "ink.json"), "utf8")));
    const price = BigInt(dep.entry.price);
    const pub = createPublicClient({ chain: ink, transport: http(RPC_URLS.ink[0], { timeout: 8000 }) });
    const have = await pub.readContract({ address: dep.entry.token, abi: erc20Abi, functionName: "balanceOf", args: [wallet] });
    const need = have >= price ? 0n : price - have;
    if (need === 0n) return NextResponse.json({ need: "0" }, { headers: { "Cache-Control": "no-store" } });
    // USDC is deep and stable: tight 0.5% slippage limit and a small 0.3% cushion.
    const purchase = await buildPurchase(dep.entry.token, wallet, need.toString(), 50, 30);
    const simulation = await simulatePurchase(RPC_URLS.ink[0], purchase);
    return NextResponse.json({ need: need.toString(), purchase, simulation }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Quote failed." }, { status: 502 });
  }
}
