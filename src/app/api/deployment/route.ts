import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { deploymentSchema } from "@/lib/chain/deployment";
import { CHAIN_IDS } from "@/lib/chain/networks";

export const dynamic = "force-dynamic";

const ENABLED: Record<string, boolean> = {
  local: process.env.NEXT_PUBLIC_ENABLE_LOCAL_CHAIN === "1",
  sepolia: process.env.NEXT_PUBLIC_ENABLE_SEPOLIA === "1",
  ink: process.env.NEXT_PUBLIC_MAINNET_REWARDS === "1",
};

/** Serves a validated deployment manifest from /deployments. Fixed file names only; no user-controlled paths. */
export async function GET(req: Request) {
  const network = new URL(req.url).searchParams.get("network") ?? "";
  if (!(network in CHAIN_IDS) || !ENABLED[network]) return NextResponse.json({ error: "not enabled" }, { status: 404 });
  try {
    const raw = await readFile(path.join(process.cwd(), "deployments", `${network}.json`), "utf8");
    const dep = deploymentSchema.parse(JSON.parse(raw));
    if (dep.chainId !== CHAIN_IDS[network as keyof typeof CHAIN_IDS] || dep.network !== network) {
      return NextResponse.json({ error: "manifest chain mismatch" }, { status: 409 });
    }
    return NextResponse.json(dep, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "no deployment" }, { status: 404 });
  }
}
