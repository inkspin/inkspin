import type { Metadata } from "next";
import { DrawPage } from "@/components/DrawPage";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DrawPage id={decodeURIComponent(id)} />;
}
