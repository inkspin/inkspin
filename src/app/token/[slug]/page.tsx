import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TokenPage } from "@/components/TokenPage";
import { FIRST_PRESS, slotBySlug } from "@/domain/manifest";

export function generateStaticParams() {
  return FIRST_PRESS.slots.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = slotBySlug(slug);
  return { title: s ? `${s.symbol} · ${s.name}` : "Token" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!slotBySlug(slug)) notFound();
  return <TokenPage slug={slug} />;
}
