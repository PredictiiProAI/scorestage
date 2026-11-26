import type { Metadata } from "next";
import { Hub } from "@/components/Hub";

export const metadata: Metadata = { title: "ScoreStage — jurizare live" };

export default function Page() {
  return <Hub />;
}
