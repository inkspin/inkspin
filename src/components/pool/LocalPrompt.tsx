"use client";

import dynamic from "next/dynamic";
import { env } from "@/lib/env";

const LocalWalletPrompt = dynamic(() => import("./LocalWallet").then((m) => m.LocalWalletPrompt), { ssr: false });

/** Approval prompt for the built-in test wallet, in local chain builds only. */
export function LocalPrompt() {
  if (!(env.enableLocalChain && env.defaultMode === "local")) return null;
  return <LocalWalletPrompt />;
}
