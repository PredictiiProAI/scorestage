import type { Metadata } from "next";
import Link from "next/link";
import { TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Demo video pentru jurați" };

const STEPS = [
  { title: "Intrarea pe loc", text: "Deschizi linkul primit, scrii codul competiției, alegi locul și PIN-ul." },
  { title: "Check-in", text: "Numele complet, așa cum apare pe diplome, și semnătura cu degetul. Masa tehnică te aprobă." },
  { title: "Notarea", text: "Pe fiecare criteriu apeși o cifră și reglezi fin cu − și +. Apoi Trimite nota și Confirmă." },
  { title: "Vezi categoria și notele", text: "Banda colorată de sus arată dansurile din categorie, notele juriului, nota finală și locul." },
  { title: "Corectura", text: "Atingi un dans, îți modifici doar nota ta și apeși Salvează. Locurile se recalculează la tot juriul. Dansurile publicate sunt blocate." },
  { title: "Pauza", text: "Lacătul din colț blochează ecranul. Revii cu PIN-ul locului, iar notele rămân salvate." },
];

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Demo juriu" />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10 md:flex-row md:items-start">
        <video
          src="/demo/jurizare.mp4"
          poster="/demo/jurizare.jpg"
          controls
          playsInline
          preload="metadata"
          className="mx-auto w-full max-w-[390px] shrink-0 rounded-[1.75rem] bg-black shadow-[0_20px_60px_-20px_#7c3aed] ring-1 ring-white/15"
        />
        <section className="flex min-w-0 flex-1 flex-col gap-4">
          <div>
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-200">Pentru jurați · 2 min</span>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white [text-wrap:balance] sm:text-4xl">Cum jurizezi pe ScoreStage</h1>
            <p className="mt-2 text-slate-400">De la intrarea pe loc până la notare și corectură. Demonstrația folosește o competiție de test.</p>
          </div>
          <ol className="flex flex-col gap-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="glass flex items-start gap-3 p-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#c026d3)] text-sm font-black text-white">{i + 1}</span>
                <div>
                  <h2 className="font-bold text-white">{s.title}</h2>
                  <p className="text-sm leading-relaxed text-slate-400">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/judge" className="text-sm text-slate-400 underline transition hover:text-white">Deschide ecranul juriului</Link>
        </section>
      </main>
    </div>
  );
}
