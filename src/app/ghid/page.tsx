/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Camera, Filter, Lock, QrCode, Search, Smartphone, Star, Trophy, Volume2, Wifi } from "lucide-react";
import { TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Ghid pentru spectatori" };

const STEPS = [
  { icon: <QrCode className="size-6" />, title: "Scanează codul QR", text: "Îl găsești pe ecranul din sală, pe afiș sau îl primești de la club. Nu ai nevoie de cont sau aplicație." },
  { icon: <Star className="size-6" />, title: "Dă stea dansului tău", text: "Apasă ★ pe cardul copilului sau „Urmărește clubul”. Apare sus, la „Urmărite de tine”." },
  { icon: <Bell className="size-6" />, title: "Vezi când urcă pe scenă", text: "„Mai sunt 4 dansuri”, „Urmează pe scenă!”, „Acum pe scenă!”. Pagina se actualizează singură." },
];

const FEATURES = [
  { art: "stage", title: "Acum pe scenă", text: "Dansul care evoluează chiar acum: numărul, numele, sportivii, clubul și antrenorul." },
  { art: "solo", title: "Ordine de intrare", text: "Toate dansurile, grupate pe categorii. Cele încheiate au bifă, iar următorul are eticheta „Urmează”." },
  { art: "group", title: "Filtre și căutare", text: "Alegi vârsta, nivelul, formatul sau clubul, ori cauți după nume sau număr de start." },
  { art: "trophy", title: "Progresul galei", text: "Bara de sus arată câte dansuri au evoluat din total, ca să știi cât mai durează." },
];

const FAQ = [
  { q: "Trebuie să-mi fac cont sau să instalez ceva?", a: "Nu. Pagina se deschide în orice browser. Dacă vrei, o poți adăuga pe ecranul telefonului din meniul browserului, la „Adaugă pe ecranul principal”." },
  { q: "Trebuie să reîncarc pagina?", a: "Nu. „Acum pe scenă”, ordinea și progresul se actualizează singure. Dacă scrie „Actualizare periodică”, conexiunea e slabă și pagina se actualizează la câteva secunde." },
  { q: "Se pierde steaua dacă închid pagina?", a: "Nu. Steaua rămâne salvată pe telefonul tău. Pe alt telefon sau în alt browser trebuie pusă din nou." },
  { q: "Când aflu notele și clasamentul?", a: "La festivitatea de premiere. Până atunci notele nu sunt afișate, ca să păstrăm surpriza. După premiere, rezultatele pot apărea în tabul „Rezultate”, dacă organizatorul le publică." },
  { q: "Unde primesc fișa de notare și diploma?", a: "Fișele tehnice și diplomele sunt confidențiale. Organizatorul le trimite antrenorului fiecărui club după competiție, iar întrebările despre note le adresați antrenorului." },
  { q: "Numele copilului e scris greșit. Ce fac?", a: "Spuneți-i antrenorului, care anunță masa tehnică. Corectura apare imediat pe pagină și pe diplomă." },
  { q: "Nu se deschide pagina competiției.", a: "Verifică adresa primită sau scanează din nou codul QR. Pagina apare doar după ce organizatorul pornește gala." },
];

const ETIQUETTE = [
  { icon: <Camera className="size-5" />, text: "Fotografiați fără blitz, ca să nu-i deranjați pe sportivi." },
  { icon: <Volume2 className="size-5" />, text: "Puneți telefonul pe silențios în timpul evoluțiilor." },
  { icon: <Smartphone className="size-5" />, text: "Reduceți luminozitatea ecranului în sală." },
  { icon: <Trophy className="size-5" />, text: "Rămâneți la premiere: rezultatele se anunță toate atunci." },
];

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Ghid pentru spectatori" />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
        <section className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] p-6 sm:p-10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_120%_at_0%_0%,rgb(124_58_237/0.35),transparent_60%),radial-gradient(60%_100%_at_100%_100%,rgb(34_211_238/0.18),transparent_60%)]" />
          <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-200">Pentru părinți și spectatori</span>
              <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white [text-wrap:balance] sm:text-5xl">Urmărește gala de pe telefon</h1>
              <p className="mt-3 max-w-xl text-base text-slate-300 sm:text-lg">Află în timp real cine e pe scenă și cât mai e până la dansul copilului tău, fără cont și fără aplicație.</p>
            </div>
            <img src="/art/stage.webp" alt="" className="w-32 shrink-0 drop-shadow-[0_20px_40px_rgb(124_58_237/0.5)] [animation:tv-float_5s_ease-in-out_infinite] sm:w-48" />
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-400">În 3 pași</h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="glass relative overflow-hidden p-5">
                <span className="absolute -right-2 -top-4 text-[90px] font-black leading-none text-white/[0.04]">{i + 1}</span>
                <span className="flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-white shadow-[0_10px_30px_-10px_#7c3aed]">{s.icon}</span>
                <h3 className="mt-4 text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Ce găsești pe pagina galei</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="glass flex items-start gap-4 p-5">
                <img src={`/art/${f.art}.webp`} alt="" className="size-14 shrink-0 object-contain" />
                <div>
                  <h3 className="font-bold text-white">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-400">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5"><Search className="size-3.5" /> Caută după nume, club sau nr.</span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5"><Filter className="size-3.5" /> Filtre: vârstă, nivel, format, club</span>
            <span className="flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5"><Wifi className="size-3.5" /> Se actualizează singur</span>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-3xl border border-amber-300/25 bg-[linear-gradient(160deg,rgb(251_191_36/0.12),transparent_60%)] p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <img src="/art/podium.webp" alt="" className="w-24 shrink-0 sm:w-32" />
            <div>
              <h2 className="text-2xl font-black text-white">Rezultatele se anunță la premiere</h2>
              <p className="mt-2 text-slate-300">Ca să păstrăm emoția, notele, clasamentele și premiile speciale nu apar în timpul galei. Le aflați toți în același timp, la festivitatea de premiere.</p>
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-black/20 p-3 text-sm text-slate-300"><Lock className="mt-0.5 size-4 shrink-0 text-amber-300" /><span><b className="text-white">Fișele tehnice și diplomele sunt confidențiale.</b> Le primește antrenorul clubului, de la organizator, după competiție.</span></p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-400">Întrebări frecvente</h2>
          <div className="flex flex-col gap-2">
            {FAQ.map((f) => (
              <details key={f.q} className="glass group p-0 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer select-none items-center gap-3 p-4 font-semibold text-white">
                  <span className="flex-1">{f.q}</span>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-lg leading-none text-slate-300 transition group-open:rotate-45">+</span>
                </summary>
                <p className="px-4 pb-4 text-sm leading-relaxed text-slate-400">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xs font-black uppercase tracking-[0.2em] text-slate-400">În sală</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {ETIQUETTE.map((x) => (
              <li key={x.text} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm text-slate-300">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-200">{x.icon}</span>
                {x.text}
              </li>
            ))}
          </ul>
        </section>

        <Link href="/" className="pb-4 text-center text-sm text-slate-500 transition hover:text-slate-200">← ScoreStage</Link>
      </main>
    </div>
  );
}
