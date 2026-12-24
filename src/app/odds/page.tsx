import type { Metadata } from "next";
import { OddsPage } from "@/components/OddsPage";

export const metadata: Metadata = { title: "Odds" };

export default function Page() {
  return <OddsPage />;
}
