import type { Metadata } from "next";
import { PoolConsole } from "@/components/pool/PoolConsole";

export const metadata: Metadata = { title: "Operator", robots: { index: false } };

export default function Page() {
  return <PoolConsole />;
}
