import type { Metadata } from "next";
import Link from "next/link";
import { DemoVideo } from "@/components/DemoVideo";
import { TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Demo video pentru jurați" };

const STEPS = [
  { title: "Intrarea pe loc", text: "Deschizi linkul primit, scrii codul competiției, alegi locul și PIN-ul." },
  { title: "Check-in", text: "Numele complet, așa cum apare pe diplome, și semnătura: o desenezi cu degetul sau apeși Tastează și alegi un stil. Masa tehnică te aprobă." },
  { title: "Intrare greșită", text: "Pe scenă e alt participant decât cel afișat? Apeși Intrare greșită și trimiți alerta la masa tehnică." },
  { title: "Notarea", text: "Pe fiecare criteriu apeși o cifră și reglezi fin cu − și +. Adaugi penalizări și observații dacă e cazul, apoi Trimite nota și Confirmă." },
  { title: "Fără internet", text: "Nota se salvează pe telefon și se trimite singură când revine conexiunea. Nu închide aplicația până atunci." },
  { title: "Vezi categoria și notele", text: "Banda colorată de sus arată dansurile din categorie, notele juriului, nota finală și locul." },
  { title: "Corectura", text: "Atingi un dans, îți modifici doar nota ta și apeși Salvează. Locurile se recalculează la tot juriul. Dansurile publicate sunt blocate." },
  { title: "Vot de departajare", text: "La egalitate perfectă pe podium, masa tehnică poate cere un vot: alegi un singur dans." },
  { title: "Pauza și alte dispozitive", text: "Lacătul din colț blochează ecranul. Revii cu PIN-ul locului. Poți intra pe același loc și de pe alt dispozitiv." },
  { title: "Ajutor", text: "Ghidul are toate regulile, inclusiv departajarea. Asistentul AI răspunde pe loc la întrebări." },
];

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Demo juriu" />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10 md:flex-row md:items-start">
        <DemoVideo src="/demo/jurizare.mp4" poster="/demo/jurizare.jpg" />
        <section className="flex min-w-0 flex-1 flex-col gap-4">
          <div>
            <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-200">Pentru jurați · 4 min</span>
            <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white [text-wrap:balance] sm:text-4xl">Cum jurizezi pe ScoreStage</h1>
            <p className="mt-2 text-slate-400">Tot ce face un jurat: de la intrarea pe loc până la notare, corectură și vot. Demonstrația folosește o competiție de test.</p>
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
