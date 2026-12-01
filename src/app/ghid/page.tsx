import type { Metadata } from "next";
import Link from "next/link";
import { PublicGuide } from "@/components/guide/GuideContent";
import { TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Ghid pentru public" };

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Ghid" />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Cum urmărești o competiție</h1>
          <p className="text-sm text-slate-400">Apasă pe un subiect ca să-l deschizi.</p>
        </div>
        <PublicGuide />
        <Link href="/" className="pb-4 text-center text-sm text-slate-500 transition hover:text-slate-200">← ScoreStage</Link>
      </main>
    </div>
  );
}
