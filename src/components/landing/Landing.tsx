"use client";

import {
  ArrowRight, BadgeCheck, Check, ChevronDown, Clock3, CloudOff, FileSpreadsheet, HeartHandshake, Mail, Megaphone, MessageCircle,
  MonitorPlay, Phone, Scale, ScrollText, Smartphone, Star, TabletSmartphone, Upload, Users, X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "../ui";

export const CONTACT = {
  phone: "0770 640 576",
  tel: "tel:+40770640576",
  whatsapp: `https://wa.me/40770640576?text=${encodeURIComponent("Bună ziua! Aș dori o ofertă ScoreStage pentru o competiție.")}`,
  email: "contact@siguranta-digitala.ro",
  mailto: `mailto:contact@siguranta-digitala.ro?subject=${encodeURIComponent("Ofertă ScoreStage")}`,
};

const BTN_PRIMARY = "btn-shine inline-flex h-12 items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#7c3aed,#4f46e5_55%,#0891b2)] px-6 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_14px_40px_-12px_#7c3aed] transition active:scale-[0.98]";
const BTN_GHOST = "inline-flex h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 font-medium text-slate-200 backdrop-blur transition hover:border-white/20 hover:bg-white/[0.08]";
export { BTN_PRIMARY, BTN_GHOST };

/* eslint-disable @next/next/no-img-element */
export function HeroDevices() {
  return (
    <div className="enter relative mx-auto w-full max-w-xl pb-10 lg:pb-0" style={{ ["--d" as string]: "200ms" }} aria-hidden>
      <div className="pointer-events-none absolute inset-x-0 -inset-y-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(124_58_237/0.35),transparent)] blur-2xl" />
      <div className="theme-dark relative rounded-[1.4rem] bg-[#0b0d18] p-2 shadow-[0_40px_80px_-30px_rgb(76_29_149/0.7)] ring-1 ring-white/15">
        <img src="/art/landing-tv.webp" alt="" width={1280} height={720} className="block w-full rounded-2xl" />
        <span className="absolute -bottom-3 left-1/2 h-3 w-24 -translate-x-1/2 rounded-b-xl bg-[#0b0d18] ring-1 ring-white/10" />
      </div>
      <div className="float absolute -bottom-2 -right-2 w-[34%] rounded-[1.9rem] bg-[#0b0d18] p-1.5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)] ring-1 ring-white/20 sm:-right-6 lg:-bottom-10">
        <img src="/art/landing-phone.webp" alt="" width={780} height={1688} className="block aspect-[390/700] w-full rounded-[1.5rem] object-cover object-top" />
        <span className="absolute left-1/2 top-3 h-1.5 w-10 -translate-x-1/2 rounded-full bg-black/70" />
      </div>
      <div className="glass float absolute -left-3 bottom-4 hidden items-center gap-2 px-3 py-2 text-xs font-semibold text-white sm:flex" style={{ animationDelay: "-2s" }}>
        <Star className="size-4 fill-amber-400 text-amber-400" /> Mai sunt 3 dansuri până urcă pe scenă
      </div>
    </div>
  );
}

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

function CountUp({ to, run }: { to: number; run: boolean }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 1400);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, to]);
  return <>{v}</>;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="text-xs font-bold uppercase tracking-[0.22em] text-violet-300">{children}</div>;
}

function Heading({ eyebrow, title, sub, center }: { eyebrow: string; title: ReactNode; sub?: string; center?: boolean }) {
  return (
    <div className={cx("flex max-w-2xl flex-col gap-3", center && "mx-auto items-center text-center")}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">{title}</h2>
      {sub && <p className="text-base text-slate-400">{sub}</p>}
    </div>
  );
}

const STATS = [
  { n: 65, label: "dansuri" },
  { n: 350, label: "sportivi" },
  { n: 26, label: "categorii" },
  { n: 0, label: "calcule de mână", suffix: "" },
];

function Stats() {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <section ref={ref} className="glass relative overflow-hidden px-5 py-8 sm:px-10">
      <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="relative grid grid-cols-2 gap-6 md:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="text-center">
            <div className="tabular text-gradient text-4xl font-black tracking-tight sm:text-5xl"><CountUp to={s.n} run={seen} /></div>
            <div className="mt-1 text-sm text-slate-400">{s.label}</div>
          </div>
        ))}
      </div>
      <p className="relative mt-6 text-center text-xs text-slate-500">Gala Talentelor de Iarnă · Chișinău · 5 decembrie 2026, organizată cu ScoreStage</p>
    </section>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3 text-[15px] text-slate-300">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30"><Check className="size-3" /></span>
      <span>{children}</span>
    </li>
  );
}

function Audiences() {
  return (
    <section className="grid gap-5 lg:grid-cols-2">
      <div className="glass relative flex flex-col overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-pink-500/20 blur-3xl" />
        <span className="relative flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#ec4899,#f59e0b)] text-white on-solid"><HeartHandshake className="size-6" /></span>
        <h3 className="relative mt-5 text-2xl font-black tracking-tight text-white">Pentru părinți și spectatori</h3>
        <p className="relative mt-2 text-slate-400">Nu mai ratezi momentul în care copilul tău urcă pe scenă.</p>
        <ul className="relative mt-5 flex flex-col gap-3">
          <Bullet>Vezi live cine e pe scenă și ordinea de intrare.</Bullet>
          <Bullet>Dai stea dansului tău și afli „Mai sunt 3 dansuri”.</Bullet>
          <Bullet>Fără cont și fără aplicație: scanezi codul QR din sală.</Bullet>
          <Bullet>Rezultatele apar pe telefon imediat după premiere.</Bullet>
        </ul>
        <Link href="/ghid" className={cx(BTN_GHOST, "relative mt-7 self-start")}>Cum urmăresc gala <ArrowRight className="size-4" /></Link>
      </div>
      <div className="glass relative flex flex-col overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-cyan-500/20 blur-3xl" />
        <span className="relative flex size-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7c3aed,#0891b2)] text-white on-solid"><BadgeCheck className="size-6" /></span>
        <h3 className="relative mt-5 text-2xl font-black tracking-tight text-white">Pentru organizatori și cluburi</h3>
        <p className="relative mt-2 text-slate-400">O gală profesionistă, fără foi de calcul și fără nopți pierdute.</p>
        <ul className="relative mt-5 flex flex-col gap-3">
          <Bullet>Jurații notează pe tabletă, iar clasamentul se face singur.</Bullet>
          <Bullet>Egalitățile se departajează după criterii clare.</Bullet>
          <Bullet>Diplomele și fișele tehnice, cu semnăturile juriului, ies în PDF pe fiecare club.</Bullet>
          <Bullet>Publici rezultatele când vrei tu, la premiere.</Bullet>
        </ul>
        <a href="#oferta" className={cx(BTN_PRIMARY, "relative mt-7 self-start")}>Cere o ofertă <ArrowRight className="size-4" /></a>
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: TabletSmartphone, title: "Juriu pe tabletă", text: "Check-in cu PIN și semnătură, note pe criterii, merge și când internetul cade câteva minute.", c: "#a78bfa" },
  { icon: Scale, title: "Departajare automată", text: "Media, locurile și calificativele se calculează pe loc. La egalitate decid criteriile alese de tine.", c: "#22d3ee" },
  { icon: MonitorPlay, title: "Ecran TV live", text: "Acum pe scenă, Urmează, progresul galei și rezultatele, pe proiectorul din sală.", c: "#f472b6" },
  { icon: ScrollText, title: "Diplome și fișe", text: "PDF-uri gata de printat, cu semnăturile juraților, grupate pe fiecare club.", c: "#fbbf24" },
  { icon: Megaphone, title: "Anunțuri pentru public", text: "Pauze, mulțumiri sau informări, trimise de la masa tehnică direct pe telefoane și pe TV.", c: "#34d399" },
  { icon: FileSpreadsheet, title: "Backup și Excel", text: "Import participanți din Excel, backup cu toate notele și fișe de rezervă pe hârtie.", c: "#60a5fa" },
];

function Features() {
  return (
    <section className="flex flex-col gap-8">
      <Heading eyebrow="Tot ce îți trebuie" title="O singură platformă pentru toată gala" sub="De la înscrieri până la ultima diplomă, totul într-un singur loc, pe orice dispozitiv." center />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <div key={f.title} className="glass glass-hover enter group relative overflow-hidden p-6" style={{ ["--d" as string]: `${i * 60}ms` }}>
            <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-20 blur-2xl transition group-hover:opacity-40" style={{ background: f.c }} />
            <span className="relative flex size-11 items-center justify-center rounded-xl ring-1 ring-white/15" style={{ background: `radial-gradient(circle at 30% 25%, ${f.c}66, ${f.c}14 70%)`, boxShadow: `0 0 28px -10px ${f.c}` }}>
              <f.icon className="size-5 text-white" />
            </span>
            <h3 className="relative mt-4 text-lg font-bold tracking-tight text-white">{f.title}</h3>
            <p className="relative mt-1.5 text-sm leading-relaxed text-slate-400">{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Upload, title: "Creezi competiția", text: "Alegi criteriile, categoriile și premiile, apoi încarci participanții din Excel." },
  { icon: Smartphone, title: "Jurații scanează QR-ul", text: "Fiecare jurat se conectează cu PIN-ul lui pe tabletă sau telefon." },
  { icon: Star, title: "Gala merge singură", text: "Masa tehnică cheamă dansurile, notele vin live, rezultatele le publici la premiere." },
];

function Steps() {
  return (
    <section className="flex flex-col gap-8">
      <Heading eyebrow="Cum funcționează" title="Pornești în 3 pași" center />
      <ol className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="glass relative p-6">
            <span className="text-gradient absolute right-5 top-3 text-6xl font-black opacity-30">{i + 1}</span>
            <span className="flex size-11 items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/10"><s.icon className="size-5 text-violet-300" /></span>
            <h3 className="mt-4 text-lg font-bold text-white">{s.title}</h3>
            <p className="mt-1.5 text-sm text-slate-400">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const ROWS = [
  ["Calculul rezultatelor", "Zeci de minute, cu calculatorul", "Imediat după ultima notă"],
  ["Greșeli de adunare", "Se pot strecura", "Calcul automat, fără greșeli"],
  ["Egalități", "Discuții la masa juriului", "Criterii clare și vot pe tabletă"],
  ["Diplome", "Completate de mână", "PDF cu semnăturile juriului"],
  ["Publicul", "Așteaptă și întreabă", "Urmărește live pe telefon"],
];

function Compare() {
  return (
    <section className="flex flex-col gap-8">
      <Heading eyebrow="De ce ScoreStage" title="Hârtie vs ScoreStage" center />
      <div className="glass overflow-hidden">
        <div className="grid grid-cols-[1fr_1fr_1fr] border-b border-white/10 text-xs font-bold uppercase tracking-[0.14em] sm:text-sm">
          <div className="p-3 text-slate-500 sm:p-4" />
          <div className="p-3 text-slate-400 sm:p-4">Pe hârtie</div>
          <div className="bg-violet-500/10 p-3 text-violet-300 sm:p-4">Cu ScoreStage</div>
        </div>
        {ROWS.map(([k, a, b]) => (
          <div key={k} className="grid grid-cols-[1fr_1fr_1fr] border-b border-white/[0.06] text-[13px] last:border-0 sm:text-[15px]">
            <div className="p-3 font-semibold text-white sm:p-4">{k}</div>
            <div className="flex gap-2 p-3 text-slate-400 sm:p-4"><X className="mt-0.5 size-4 shrink-0 text-rose-400" />{a}</div>
            <div className="flex gap-2 bg-violet-500/10 p-3 text-slate-200 sm:p-4"><Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />{b}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const DISCIPLINES = ["Dans sportiv", "Dans modern", "Gimnastică", "Acrobatică", "Majorete", "Talent show", "Balet", "Arte marțiale", "Patinaj", "Concursuri școlare"];

function Disciplines() {
  return (
    <section className="flex flex-col items-center gap-5 text-center">
      <Eyebrow>Pentru orice competiție cu juriu</Eyebrow>
      <div className="flex max-w-3xl flex-wrap justify-center gap-2">
        {DISCIPLINES.map((d) => (
          <span key={d} className="rounded-full bg-white/[0.05] px-4 py-2 text-sm font-medium text-slate-200 ring-1 ring-inset ring-white/10">{d}</span>
        ))}
      </div>
    </section>
  );
}

function Offer() {
  return (
    <section id="oferta" className="relative scroll-mt-20 overflow-hidden rounded-[2rem] p-[1px] [background:linear-gradient(135deg,#7c3aed,#0891b2,#ec4899)]">
      <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-[var(--background)] px-6 py-10 text-center sm:px-12 sm:py-14">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[min(700px,100%)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(124_58_237/0.35),transparent)] blur-2xl" />
        <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-4">
          <Eyebrow>Organizezi o competiție?</Eyebrow>
          <h2 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">Fă din gala ta un <span className="text-gradient">eveniment live</span></h2>
          <p className="text-slate-400">Spune-ne data, numărul de participanți și de jurați. Îți trimitem o ofertă și te ajutăm să configurezi totul înainte de eveniment.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="btn-shine on-solid inline-flex h-12 items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#22c55e,#059669)] px-6 font-semibold text-white shadow-[0_14px_40px_-12px_#22c55e] transition active:scale-[0.98]">
              <MessageCircle className="size-5" /> Cere o ofertă pe WhatsApp
            </a>
            <a href={CONTACT.tel} className={BTN_GHOST}><Phone className="size-4" /> {CONTACT.phone}</a>
            <a href={CONTACT.mailto} className={BTN_GHOST}><Mail className="size-4" /> {CONTACT.email}</a>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" /> Fără instalare</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> Telefon, tabletă, laptop și TV</span>
            <span className="inline-flex items-center gap-1"><CloudOff className="size-3.5" /> Plan de rezervă inclus</span>
          </div>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  ["Trebuie să instalez ceva?", "Nu. ScoreStage merge în browser pe telefon, tabletă, laptop și TV. Opțional, se poate instala ca aplicație pe ecranul principal."],
  ["Ce se întâmplă dacă pică internetul?", "Tabletele păstrează notele și le trimit singure când revine conexiunea. Ai și backup Excel și fișe de jurizare pe hârtie."],
  ["Pot ascunde notele până la premiere?", "Da. Publicul vede doar ordinea de intrare. Rezultatele, premiile și diplomele apar doar când le publici tu."],
  ["Pot folosi criteriile mele de jurizare?", "Da. Alegi criteriile, notele minime și maxime, pragurile pentru calificative și regulile de departajare."],
  ["Cum ajung diplomele la cluburi?", "De la masa tehnică descarci fișele tehnice și diplomele pe fiecare club, câte un PDF, gata de printat sau trimis antrenorului."],
];

function Faq() {
  return (
    <section className="flex flex-col gap-8">
      <Heading eyebrow="Întrebări frecvente" title="Ai întrebări? Avem răspunsuri." center />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="glass group p-0 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold text-white">
              {q} <ChevronDown className="size-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <>
      <Stats />
      <Audiences />
      <Features />
      <Steps />
      <Compare />
      <Disciplines />
      <Offer />
      <Faq />
    </>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-white/[0.06] px-4 py-8 text-sm text-slate-500">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="text-center sm:text-left">
          <div className="font-bold text-white">ScoreStage</div>
          <div className="text-xs">Platformă live de jurizare și competiții</div>
        </div>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-white"><MessageCircle className="size-4" /> WhatsApp</a>
          <a href={CONTACT.tel} className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="size-4" /> {CONTACT.phone}</a>
          <a href={CONTACT.mailto} className="inline-flex items-center gap-1.5 hover:text-white"><Mail className="size-4" /> {CONTACT.email}</a>
          <Link href="/ghid" className="hover:text-white">Ghid pentru spectatori</Link>
        </div>
      </div>
    </footer>
  );
}
