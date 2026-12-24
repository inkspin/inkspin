import type { Metadata } from "next";
import { InkbookSheet } from "@/components/InkbookSheet";

export const metadata: Metadata = { title: "Inkbook" };

export default function Page() {
  return <InkbookSheet />;
}
