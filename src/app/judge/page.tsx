import type { Metadata } from "next";
import { Suspense } from "react";
import { JudgeApp } from "@/components/judge/JudgeApp";
import { Spinner } from "@/components/ui";

export const metadata: Metadata = { title: "Juriu" };

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <JudgeApp />
    </Suspense>
  );
}
