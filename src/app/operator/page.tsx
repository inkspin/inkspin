import type { Metadata } from "next";
import { OperatorPage } from "@/components/OperatorPage";

export const metadata: Metadata = { title: "Operator", robots: { index: false } };

export default function Page() {
  return <OperatorPage />;
}
