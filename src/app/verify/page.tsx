import type { Metadata } from "next";
import { VerifyPage } from "@/components/VerifyPage";

export const metadata: Metadata = { title: "Verify a draw" };

export default function Page() {
  return <VerifyPage />;
}
