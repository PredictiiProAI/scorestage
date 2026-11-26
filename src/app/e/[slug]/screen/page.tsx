import type { Metadata } from "next";
import { BroadcastScreen } from "@/components/public/BroadcastScreen";

export const metadata: Metadata = { title: "Ecran live" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BroadcastScreen slug={slug} />;
}
