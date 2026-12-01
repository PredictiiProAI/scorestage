import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Ghid de utilizare" };

const SECTIONS = [
  { id: "public", label: "Public" },
  { id: "juriu", label: "Juriu" },
  { id: "departajare", label: "Departajare" },
  { id: "masa", label: "Masa tehnică" },
  { id: "admin", label: "Administrare" },
];

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} className="glass scroll-mt-20 p-4 sm:p-5">
      <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
      <p className="mb-3 text-sm text-slate-400">{intro}</p>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Topic({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 open:bg-white/[0.05]">
      <summary className="cursor-pointer select-none text-sm font-semibold text-slate-100 marker:text-slate-500">{title}</summary>
      <div className="mt-2 text-sm leading-relaxed text-slate-300 [&_b]:text-white [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </details>
  );
}

export default function Page() {
  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Ghid de utilizare" />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Ghid de utilizare ScoreStage</h1>
          <p className="text-sm text-slate-400">Pe scurt, pe roluri. Apasă pe un subiect ca să-l deschizi.</p>
        </div>
        <nav className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm text-slate-200 transition hover:bg-white/[0.1]">
              {s.label}
            </a>
          ))}
        </nav>

        <Section id="public" title="Public (spectatori, părinți, cluburi)" intro="Nu e nevoie de cont. Pagina publică apare doar când competiția e „Live” sau „Încheiată”.">
          <Topic title="Unde găsesc competiția">
            <ul>
              <li>Pe prima pagină, la <b>Competiții</b>, sau direct la adresa primită de la organizator: <b>/e/nume-competiție</b>.</li>
              <li><b>Acum pe scenă</b> arată cine evoluează în acest moment; se actualizează singur.</li>
            </ul>
          </Topic>
          <Topic title="Ordine de intrare, rezultate, premii">
            <ul>
              <li><b>Ordine de intrare</b>: lista completă a participanților, cu căutare după nume, club sau număr de start.</li>
              <li><b>Rezultate</b>: apar pe categorii (grupă de vârstă · nivel · format), doar după ce masa tehnică publică acea categorie.</li>
              <li><b>Premii speciale</b>: apar după ce masa tehnică le publică.</li>
            </ul>
          </Topic>
          <Topic title="Fișă de notare și diplomă (PDF)">
            <ul>
              <li>La un rezultat publicat: <b>Fișă</b> descarcă notele pe criterii, iar <b>Diplomă</b> descarcă diploma participantului.</li>
              <li>La premiile speciale se descarcă diploma premiului.</li>
            </ul>
          </Topic>
          <Topic title="Ecranul TV (broadcast)">
            <p>Butonul <b>Ecran</b> (pe calculator) deschide afișajul pentru proiector/TV: cine e pe scenă, cine urmează și rezultatele publicate. Folosește <b>Ecran complet</b>.</p>
          </Topic>
        </Section>

        <Section id="juriu" title="Juriu (tabletă sau telefon)" intro="Fiecare jurat are un loc numerotat. Notele merg direct la masa tehnică.">
          <Topic title="1. Intrarea pe loc" open>
            <ol>
              <li>Scanează <b>codul QR</b> primit de la masa tehnică sau deschide <b>/judge</b> și scrie <b>codul juriului</b> (ex.: R6XQ8B).</li>
              <li>Alege <b>locul</b> tău (Loc 1, 2, 3…) și introdu <b>PIN-ul locului</b>.</li>
              <li>Fă <b>check-in</b>: nume complet, titlu/rol (opțional) și semnătura cu degetul.</li>
              <li>Aștepți până când masa tehnică te <b>aprobă</b>; ecranul se schimbă singur.</li>
            </ol>
            <p className="mt-1 text-slate-400">Locul rămâne legat de acest dispozitiv. Pentru alt dispozitiv, masa tehnică trebuie să reseteze locul.</p>
          </Topic>
          <Topic title="2. Notarea">
            <ol>
              <li>Participantul apare automat când masa tehnică îl pune <b>Pe scenă</b>.</li>
              <li>Dai notă la fiecare criteriu (butoane rapide, − / + sau glisor). Sub criteriu vezi descrierea și indiciile pentru format.</li>
              <li>Adaugi <b>Penalizări</b> dacă e cazul; se scad din totalul tău.</li>
              <li><b>Trimite nota</b>, verifici rezumatul, apoi <b>Confirmă</b>.</li>
            </ol>
            <p className="mt-1"><b>Totalul jurat</b> = suma notelor pe criterii − penalizări.</p>
          </Topic>
          <Topic title="Corecturi, erori, internet">
            <ul>
              <li>După confirmare nota e blocată. Pentru corectură cere masei tehnice <b>Deblochează pentru corectură</b>, apoi modifici și retrimiți.</li>
              <li>Pe scenă e alt participant decât cel afișat? Apasă <b>Intrare greșită</b> și trimite alerta.</li>
              <li><b>Offline</b>: nota se salvează pe tabletă și se trimite singură la reconectare. Nu închide aplicația până dispare mesajul „în așteptare”.</li>
              <li>Dacă masa a închis notarea („Intrarea este închisă”), nu se mai pot trimite note la acel participant.</li>
            </ul>
          </Topic>
          <Topic title="Votul de departajare">
            <p>Când masa tehnică deschide un vot, pe tabletă apare <b>Departajare — vot juriu</b> cu participanții la egalitate. Alegi <b>unul singur</b>, cel pe care îl consideri mai bun. Votul se dă o singură dată. Regulile complete sunt la <a href="#departajare" className="underline">Departajare</a>.</p>
          </Topic>
        </Section>

        <Section id="departajare" title="Departajare: cum se decide la punctaje egale" intro="Aplicația aplică automat pașii 1–3; pasul 4 e votul juriului. Aceleași reguli pentru jurați, masă și public.">
          <Topic title="Pasul 1 — Nota finală" open>
            <ul>
              <li>Fiecare jurat are un total: suma criteriilor − penalizări.</li>
              <li>Nota finală a participantului se calculează după formula din Setări:
                <ul>
                  <li><b>Medie</b>: media totalurilor juraților.</li>
                  <li><b>Sumă</b>: suma totalurilor juraților.</li>
                  <li><b>Medie fără extreme</b>: cu minimum 3 jurați se elimină cel mai mare și cel mai mic total, apoi se face media celor rămase.</li>
                </ul>
              </li>
              <li>Calculul se face cu 3 zecimale. Nota finală mai mare = loc mai bun.</li>
            </ul>
          </Topic>
          <Topic title="Pasul 2 — Criteriile de departajare" open>
            <ul>
              <li>La notă finală egală se compară <b>media juraților pe criterii</b>, în ordinea de departajare (ex.: 1. Tehnică, 2. Artistic).</li>
              <li>Câștigă cine are media mai mare la primul criteriu din listă. Dacă și acolo e egalitate, se trece la următorul criteriu, și tot așa.</li>
              <li>Ordinea se stabilește în Administrare → Setări („Ordine departajare pe criterii”) sau, dacă nu e bifată, din câmpul „Prioritate departajare” al fiecărui criteriu.</li>
            </ul>
          </Topic>
          <Topic title="Pasul 3 — Egalitate perfectă" open>
            <p>Dacă participanții sunt egali și după toate criteriile, primesc <b>același loc</b>, iar următorul loc se sare (ex.: 1, 1, 3). Egalitățile pe <b>locurile 1–3</b> și la limita unui <b>premiu special</b> sunt semnalate la masa tehnică cu „Departajare necesară”.</p>
          </Topic>
          <Topic title="Pasul 4 — Votul juriului" open>
            <ol>
              <li>Masa tehnică apasă <b>Vot pe tablete</b>; fiecare jurat aprobat votează un singur participant dintre cei egali.</li>
              <li>Masa vede voturile în timp real (ex.: 2/3) și apasă <b>Închide votul</b>: câștigă cel cu cele mai multe voturi.</li>
              <li>La voturi egale sau fără voturi, masa tehnică (președintele juriului) <b>alege manual</b> câștigătorul.</li>
              <li>Câștigătorul ia locul mai bun, ceilalți rămân pe locul următor. Dacă erau 3 sau mai mulți egali, cei rămași pot fi departajați printr-un nou vot.</li>
            </ol>
            <p className="mt-1 text-slate-400">Participanții marcați Absent (DNS) nu intră în clasament. În modul „Praguri” calificativul (ex.: Aur) vine doar din intervalul notei finale; egalitatea nu schimbă calificativul.</p>
          </Topic>
        </Section>

        <Section id="masa" title="Masa tehnică (/desk)" intro="Intri cu codul de organizator al competiției sau cu codul de Super admin.">
          <Topic title="Înainte de start">
            <ul>
              <li>Treci competiția pe <b>Live</b>; în „Ciornă” pagina publică nu e vizibilă.</li>
              <li>În tabul <b>Juriu</b>: dai juraților codul juriului + PIN-ul locului sau le arăți codul QR, apoi îi <b>aprobi</b> după check-in.</li>
              <li>Pe rândul fiecărui loc: ↻ <b>Resetează</b> (dezleagă dispozitivul, juratul reintră), 🔑 <b>PIN nou</b>, 🗑 <b>Șterge juratul</b> (scos din eroare: îi șterge și notele, locul primește PIN nou).</li>
            </ul>
          </Topic>
          <Topic title="În timpul concursului (tabul Scenă)">
            <ul>
              <li><b>Pune pe scenă</b> participantul; apare pe toate tabletele și pe ecranul public. <b>Anterior</b> / <b>Următorul</b> pentru navigare rapidă.</li>
              <li>Vezi live notele fiecărui jurat, <b>Scorul final</b> și <b>Dispersia</b>. Dacă diferența dintre jurați trece de prag, apare <b>Anomalie de notare</b>.</li>
              <li><b>Închide notarea</b> blochează intrarea; <b>Redeschide</b> o deblochează.</li>
              <li>La o notă: <b>Deblochează pentru corectură</b> sau <b>Șterge</b>. Dacă o tabletă cade: <b>Notă de rezervă</b> (masa introduce nota din partea juratului).</li>
              <li>Status participant: Pe scenă, Încheiat, Amânat, Absent (DNS), Reevoluare (alegi <b>Păstrează notele</b> sau <b>Șterge notele</b>).</li>
              <li><b>Alerte de la juriu</b>: intrare greșită semnalată de jurați; le marchezi „Rezolvat”.</li>
            </ul>
          </Topic>
          <Topic title="Rezultate și publicare">
            <ul>
              <li>Fiecare categorie are vizibilitate: <b>Doar live</b> → <b>Verificat (masă)</b> → <b>Publicat</b>. Publicul vede rezultatele doar la „Publicat”.</li>
              <li>Premiile speciale se calculează automat; le faci vizibile cu <b>Publică</b>.</li>
              <li>Egalitățile se rezolvă în tabul <b>Departajări</b> (vezi <a href="#departajare" className="underline">Departajare</a>).</li>
              <li>La final treci competiția pe <b>Încheiată</b>.</li>
            </ul>
          </Topic>
        </Section>

        <Section id="admin" title="Administrare (/admin)" intro="Super admin: toate competițiile. Organizator: doar competiția lui (cu codul de organizator).">
          <Topic title="Setări">
            <ul>
              <li>Nume, dată, locație, logo, culoare, adresa publică (slug).</li>
              <li><b>Cod organizator</b> (acces la /admin și /desk), <b>Cod juriu</b>, <b>Număr jurați</b>. Mărești numărul ca să adaugi locuri; îl micșorezi ca să ștergi ultimele locuri libere.</li>
              <li><b>Formula de calcul</b> (Medie / Sumă / Medie fără extreme), <b>Mod de clasare</b> (Praguri sau Clasament strict), <b>Prag alertă dispersie</b>, <b>Ordine departajare pe criterii</b>, <b>Status</b>.</li>
            </ul>
          </Topic>
          <Topic title="Criterii">
            <p>Oricâte criterii, fiecare cu minim, maxim, pas, etichete de scală (ex.: 8=Foarte bine), indicii pe format și prioritate de departajare (1 = primul comparat). Salvează cu <b>Salvează criteriile</b>.</p>
          </Topic>
          <Topic title="Clasare (praguri)">
            <p>În modul Praguri definești intervale de notă finală cu etichete (ex.: Aur 9–10, Argint 8–8,99). În Clasament strict contează doar locul 1, 2, 3…</p>
          </Topic>
          <Topic title="Premii speciale">
            <p>Premii transversale (ex.: Marele Premiu): nume, trofeu, număr de câștigători și filtre (format, grupă de vârstă, nivel; gol = toți). Câștigă notele finale cele mai mari dintre participanții eligibili.</p>
          </Topic>
          <Topic title="Participanți">
            <ul>
              <li><b>Adaugă</b> manual sau <b>Import CSV/Excel</b> (.csv, .xlsx, .xls, .ods). Descarcă <b>Model</b> pentru coloanele corecte: Nr. start, Ordine, Nume intrare, Participanți, Club, Antrenor, Grupă vârstă, Nivel, Format.</li>
              <li>Categoria = Grupă vârstă · Nivel · Format; clasamentele se fac separat pe fiecare categorie.</li>
              <li>Ordinea de intrare se schimbă cu săgețile sau cu <b>Ordonează după nr.</b>; <b>Export</b> descarcă lista.</li>
            </ul>
          </Topic>
          <Topic title="Import regulament cu AI">
            <p>Încarci regulamentul (PDF, Word, text); AI-ul propune criterii, praguri și premii. Nimic nu se salvează până nu verifici și apeși <b>Aplică în competiție</b>.</p>
          </Topic>
          <Topic title="Zonă periculoasă">
            <p><b>Încarcă date demo</b>, <b>Golește participanții și notele</b> (regulile rămân) sau <b>Șterge competiția</b> definitiv.</p>
          </Topic>
        </Section>

        <Link href="/" className="pb-4 text-center text-sm text-slate-500 transition hover:text-slate-200">← ScoreStage</Link>
      </main>
    </div>
  );
}
