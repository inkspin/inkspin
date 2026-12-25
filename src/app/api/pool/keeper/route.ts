import { NextResponse } from "next/server";
import { keepPool } from "@/lib/server/keeper";
import { guard, loadPool, poolClients, poolNetwork, poolSecrets } from "@/lib/server/pool";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Runs one keeper pass: publish commitments if low, reveal, settle, refund. Every step is public
 * and deterministic, so anyone may trigger it: players' pages do after each spin, and a scheduled
 * job does every few minutes.
 */
export async function POST(req: Request) {
  const network = poolNetwork(new URL(req.url).searchParams.get("network"));
  if (!network) return NextResponse.json({ state: "disabled" }, { status: 404 });
  const g = guard(req, 60);
  if (g) return NextResponse.json({ state: "busy", message: g }, { status: g === "bad origin" ? 403 : 429 });
  const dep = await loadPool(network);
  if (!dep) return NextResponse.json({ state: "no-pool" }, { status: 200 });
  const secrets = poolSecrets(network);
  if (!secrets) return NextResponse.json({ state: "not-configured" }, { status: 503 });
  const { pub, wallet } = poolClients(dep, secrets.key);
  try {
    const r = await keepPool({ pub, wallet, dep, secret: secrets.secret, maxTx: 6 });
    const failed = r.actions.some((a) => !a.ok);
    return NextResponse.json({ state: failed ? "partial" : r.actions.length ? "worked" : "idle", pending: r.pending, actions: r.actions }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    // Often another caller took the same step first; the next pass sees the new state.
    return NextResponse.json({ state: "retry", message: (e instanceof Error ? e.message : String(e)).split("\n")[0].slice(0, 200) }, { headers: { "Cache-Control": "no-store" } });
  }
}
