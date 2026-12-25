import { NextResponse } from "next/server";
import { loadPool, poolNetwork } from "@/lib/server/pool";

export const dynamic = "force-dynamic";

/** The published pool record (addresses, code hashes, token display names), or { published: false } before launch. */
export async function GET(req: Request) {
  const network = poolNetwork(new URL(req.url).searchParams.get("network"));
  if (!network) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  const dep = await loadPool(network);
  if (!dep) return NextResponse.json({ published: false }, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json(dep, { headers: { "Cache-Control": "no-store" } });
}
