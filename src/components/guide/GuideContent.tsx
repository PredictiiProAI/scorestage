import type { ReactNode } from "react";

export function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} className="glass scroll-mt-20 p-4 sm:p-5">
      <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
      <p className="mb-3 text-sm text-slate-400">{intro}</p>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

export function Topic({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 open:bg-white/[0.05]">
      <summary className="cursor-pointer select-none text-sm font-semibold text-slate-100 marker:text-slate-500">{title}</summary>
      <div className="mt-2 text-sm leading-relaxed text-slate-300 [&_b]:text-white [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </details>
  );
}

export function PublicGuide() {
  return (
    <Section id="public" title="Public (spectatori, părinți, cluburi)" intro="Nu e nevoie de cont sau aplicație. Pagina galei se deschide din codul QR sau din linkul primit de la club.">
      <Topic title="Cum urmăresc gala">
        <ul>
          <li><b>Acum pe scenă</b>: dansul care evoluează acum. Pagina se actualizează singură.</li>
          <li><b>Ordine de intrare</b>: dansurile grupate pe categorii. Cele încheiate au bifă, iar următorul are eticheta „Urmează”.</li>
          <li><b>Progresul galei</b>: câte dansuri au evoluat din total.</li>
          <li><b>Căutare și filtre</b>: după nume, club, număr de start, vârstă, nivel sau format.</li>
        </ul>
      </Topic>
      <Topic title="Urmărește (★)">
        <ul>
          <li>Apasă ★ pe un dans sau „Urmărește clubul”. Dansul apare sus, la „Urmărite de tine”, cu „Mai sunt N dansuri”, „Urmează pe scenă!” sau „Acum pe scenă!”.</li>
          <li>Steaua se salvează doar pe telefonul tău.</li>
        </ul>
      </Topic>
      <Topic title="Rezultate, fișe și diplome">
        <ul>
          <li>Locurile și premiile speciale se anunță la festivitatea de premiere. Până atunci nu apar pe pagină. De regulă se afișează doar locul, fără note.</li>
          <li>Fișele tehnice și diplomele sunt confidențiale. Organizatorul le trimite antrenorului fiecărui club după competiție.</li>
          <li>Pentru greșeli la nume sau întrebări despre note, contactați antrenorul clubului.</li>
        </ul>
      </Topic>
    </Section>
  );
}

export function JudgeGuide() {
  return (
    <Section id="juriu" title="Juriu (tabletă sau telefon)" intro="Fiecare jurat are un loc numerotat. Notele merg direct la masa tehnică.">
      <Topic title="1. Intrarea pe loc" open>
        <ol>
          <li>Scanează <b>codul QR</b> primit de la masa tehnică sau deschide <b>/judge</b> și scrie <b>codul juriului</b> (ex.: R6XQ8B).</li>
          <li>Alege <b>locul</b> tău (Loc 1, 2, 3…) și introdu <b>PIN-ul locului</b>.</li>
          <li>Fă <b>check-in</b>: nume complet, titlu/rol (opțional) și semnătura: o desenezi cu degetul sau apeși <b>Tastează</b> și alegi un stil.</li>
          <li>Aștepți până când masa tehnică te <b>aprobă</b>; ecranul se schimbă singur.</li>
        </ol>
        <p className="mt-1 text-slate-400">Poți intra pe locul tău de pe mai multe dispozitive deodată (ex. telefon și laptop), cu același link și PIN; notele trimise de pe oricare apar pe toate. Când pleci în pauză, apasă 🔒 <b>Blochează</b>; după 10 minute fără atingere ecranul se blochează singur. Deblochezi cu PIN-ul locului.</p>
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
          <li><b>Jurizare colaborativă</b> (dacă organizatorul a pornit-o): butonul <b>Vezi categoria și notele</b> arată toate dansurile din categorie, cu notele fiecărui jurat, nota finală și locul. Atingi un dans, îți modifici nota și apeși <b>Salvează</b>; locurile se recalculează la tot juriul. După ce dansul sau categoria e publicată, nota nu se mai poate modifica.</li>
          <li>Pe scenă e alt participant decât cel afișat? Apasă <b>Intrare greșită</b> și trimite alerta.</li>
          <li><b>Offline</b>: nota se salvează pe tabletă și se trimite singură la reconectare. Nu închide aplicația până dispare mesajul „în așteptare”.</li>
          <li>Dacă masa a închis notarea („Intrarea este închisă”), nu se mai pot trimite note la acel participant.</li>
        </ul>
      </Topic>
      <Topic title="Asistent AI">
        <p>Butonul <b>Asistent</b> din bara de sus răspunde imediat la întrebări („nu pot trimite nota”, „ce înseamnă criteriul X?”). Știe ghidul, regulamentul organizatorului, criteriile și starea locului tău.</p>
      </Topic>
      <Topic title="Votul de departajare">
        <p>Când masa tehnică deschide un vot, pe tabletă apare <b>Departajare — vot juriu</b> cu participanții la egalitate. Alegi <b>unul singur</b>, cel pe care îl consideri mai bun. Votul se dă o singură dată. Regulile complete sunt la <a href="#departajare" className="underline">Departajare</a>.</p>
      </Topic>
    </Section>
  );
}

export function TieBreakGuide() {
  return (
    <Section id="departajare" title="Departajare: cum se decide la punctaje egale" intro="Aplicația aplică automat pașii 1–3; pasul 4 e votul juriului. Aceleași reguli pentru jurați și masa tehnică.">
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
        <p className="mt-1 text-slate-400">Participanții marcați Absent (DNS) nu intră în clasament. În modul „Praguri” locul e calificativul (ex.: Locul I), dat doar de intervalul notei finale; mai mulți participanți pot avea același calificativ, deci egalitatea nu cere departajare. Departajarea se face doar dacă egalitatea decide un premiu special (ex.: premiul în bani).</p>
      </Topic>
    </Section>
  );
}

export function DeskGuide() {
  return (
    <Section id="masa" title="Masa tehnică (/desk)" intro="Intri cu codul de organizator al competiției sau cu codul de Super admin.">
      <Topic title="Înainte de start">
        <ul>
          <li>Treci competiția pe <b>Live</b>; în „Ciornă” pagina publică nu e vizibilă.</li>
          <li>În tabul <b>Juriu</b>: dai juraților codul juriului + PIN-ul locului sau le arăți codul QR, apoi îi <b>aprobi</b> după check-in.</li>
          <li>Pe rândul fiecărui loc: ↻ <b>Resetează</b> (dezleagă dispozitivul; numele și semnătura rămân, juratul reintră și îl aprobi din nou), 🔑 <b>PIN nou</b>, 🗑 <b>Șterge juratul</b> (scos din eroare: îi șterge și notele, locul primește PIN nou).</li>
        </ul>
      </Topic>
      <Topic title="În timpul concursului (tabul Scenă)">
        <ul>
          <li><b>Pune pe scenă</b> participantul; apare pe toate tabletele și pe ecranul public. <b>Anterior</b> / <b>Următorul</b> pentru navigare rapidă. <b>Scoate de pe scenă</b> (ex. pauză de premiere): dansul revine „În așteptare”, cu notele păstrate; îl repui cu ▶ sau Următorul.</li>
          <li>Vezi live notele fiecărui jurat, <b>Scorul final</b> și <b>Dispersia</b>. Dacă diferența dintre jurați trece de prag, apare <b>Anomalie de notare</b>.</li>
          <li><b>Închide notarea</b> blochează intrarea; <b>Redeschide</b> o deblochează.</li>
          <li>La o notă: <b>Deblochează pentru corectură</b> sau <b>Șterge</b>. Dacă o tabletă cade: <b>Rezervă</b> (notă de rezervă: masa introduce nota din partea juratului) sau <b>Fișe pe hârtie → Excel</b>: juratul completează fișa pe calculator, iar tu o încarci la „Importă notele din Excel”.</li>
          <li>Status participant: Pe scenă, Încheiat, Amânat, Absent (DNS), Reevoluare (alegi <b>Păstrează notele</b> sau <b>Șterge notele</b>).</li>
          <li><b>Alerte de la juriu</b>: intrare greșită semnalată de jurați; le marchezi „Rezolvat”.</li>
        </ul>
      </Topic>
      <Topic title="Asistent AI (când te-ai blocat)">
        <p>Butonul <b>Asistent</b> din bara de sus răspunde imediat, cu pași exacți. Vede ghidul, regulamentul importat, participanții, setările și starea live (cine e pe scenă, cine n-a notat, alerte, egalități, premii).</p>
      </Topic>
      <Topic title="Rezultate și publicare">
        <ul>
          <li>Fiecare categorie are vizibilitate: <b>Doar live</b> → <b>Verificat (masă)</b> → <b>Publicat</b>. Publicul vede rezultatele doar la „Publicat”.</li>
          <li>Publicul și ecranul TV văd doar <b>locul</b>, fără note. Notele le afișezi doar dacă pornești <b>Notele pe pagina publică</b> din Administrare → Setări.</li>
          <li>Premiile speciale se calculează automat; le faci vizibile cu <b>Publică</b>.</li>
          <li>Egalitățile se rezolvă în tabul <b>Departajări</b> (vezi <a href="#departajare" className="underline">Departajare</a>).</li>
          <li><b>Toate diplomele</b> (sus, lângă numele competiției, și în Administrare): un singur PDF de printat, câte o diplomă pe pagină pentru fiecare participant notat (pe categorii, în ordinea locurilor), apoi diplomele premiilor speciale. Absenții nu primesc diplomă.</li>
          <li>La final treci competiția pe <b>Încheiată</b>.</li>
        </ul>
      </Topic>
    </Section>
  );
}

export function AdminGuide() {
  return (
    <Section id="admin" title="Administrare (/admin)" intro="Super admin: toate competițiile. Organizator: doar competiția lui (cu codul de organizator).">
      <Topic title="Setări">
        <ul>
          <li>Nume, dată, locație, culoare, adresa publică (slug). <b>Încarcă logo</b>: logo-ul competiției sau al organizatorului, afișat pe pagina publică și pe ecranul TV.</li>
          <li><b>Cod organizator</b> (acces la /admin și /desk), <b>Cod juriu</b>, <b>Număr jurați</b>. Mărești numărul ca să adaugi locuri; îl micșorezi ca să ștergi ultimele locuri libere.</li>
          <li><b>Notele pe pagina publică</b>: ascunse implicit (publicul vede doar locul). <b>Afișează notele</b> le arată la dansurile publicate.</li>
          <li><b>Jurizare colaborativă</b>: Pornește / Oprește. Pornită, jurații văd notele celorlalți jurați din categorie și își corectează singuri notele anterioare, până la publicare. Oprită (implicit), fiecare jurat vede doar nota lui.</li>
          <li><b>Formula de calcul</b> (Medie / Sumă / Medie fără extreme), <b>Mod de clasare</b> (Praguri sau Clasament strict), <b>Prag alertă dispersie</b>, <b>Ordine departajare pe criterii</b>, <b>Status</b>.</li>
        </ul>
      </Topic>
      <Topic title="Criterii">
        <p>Oricâte criterii, fiecare cu minim, maxim, pas, etichete de scală (ex.: 8=Foarte bine), indicii pe format și prioritate de departajare (1 = primul comparat). Salvează cu <b>Salvează criteriile</b>.</p>
      </Topic>
      <Topic title="Clasare (praguri)">
        <p>În modul Praguri definești intervale de notă finală cu etichete (ex.: Aur 9–10, Argint 8–8,99). Public, pe ecranul TV și pe diplome apare calificativul (I, II, III), nu numărul de ordine. În Clasament strict contează doar locul 1, 2, 3…</p>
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
        <p><b>Încarcă date demo</b>, <b>Resetează notările</b> (participanții, jurații și regulile rămân; ideal după un demo), <b>Golește participanții și notele</b> (regulile rămân) sau <b>Șterge competiția</b> definitiv.</p>
      </Topic>
    </Section>
  );
}
