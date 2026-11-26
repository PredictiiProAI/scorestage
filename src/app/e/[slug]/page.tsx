import type { Metadata } from "next";
import { PublicEvent } from "@/components/public/PublicEvent";

export const metadata: Metadata = { title: "Rezultate live" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PublicEvent slug={slug} />;
}
