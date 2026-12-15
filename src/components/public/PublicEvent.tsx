"use client";

import { ArrowLeft, BookOpen, Building2, CalendarDays, Check, ChevronDown, FileText, MapPin, Search, Star, Whistle, Wifi, X } from "lucide-react";
import { FormatIcon, MedalIcon, TrophyIcon } from "../DanceIcons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, fmtDate, fmtScore, members } from "@/lib/labels";
import { categoryKey, categoryLabel, thresholdTier } from "@/lib/scoring";
import type { Entry } from "@/lib/types";
import { Badge, Button, Card, Input, LiveBadge, Modal, Notice, Spinner, Tabs, ThemeToggle, cx } from "../ui";
import { usePublicEvent, type PublicData } from "./usePublicEvent";
import { NameSpotlight } from "../MembersLink";
import { PublicAnnouncements } from "./Announcements";
import { later } from "@/lib/client/live";
import { useTrack } from "@/lib/client/track";

type Tab = "live" | "results" | "awards";
type Filter = { age_group?: string; level?: string; format?: string; club?: string; fav?: boolean };
type Favs = { entries: string[]; clubs: string[] };
const DONE = new Set(["completed", "dns"]);
const QUEUE = new Set(["pending", "reperform"]);

function useFavs(slug: string) {
  const key = `ss_fav_${slug}`;
  const [favs, setFavs] = useState<Favs>({ entries: [], clubs: [] });
  useEffect(
    () =>
      later(() => {
        try {
          const v = JSON.parse(localStorage.getItem(key) ?? "null");
          if (v && Array.isArray(v.entries) && Array.isArray(v.clubs)) setFavs(v);
        } catch {}
      }),
    [key],
  );
  const toggle = useCallback(
    (kind: keyof Favs, id: string) =>
      setFavs((f) => {
        const list = f[kind].includes(id) ? f[kind].filter((x) => x !== id) : [...f[kind], id];
        const next = { ...f, [kind]: list };
        try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
        return next;
      }),
    [key],
  );
  const isFav = useCallback((e: Entry) => favs.entries.includes(e.id) || (!!e.club_name && favs.clubs.includes(e.club_name)), [favs]);
  return { favs, toggle, isFav };
}
type FavApi = ReturnType<typeof useFavs>;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function PublicEvent({ slug }: { slug: string }) {
  const { data, error, notFound, connected, isPub } = usePublicEvent(slug);
  const [tabPick, setTab] = useState<Tab | null>(null);
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>({});
  const fav = useFavs(slug);
  useTrack(data?.competition.id, "public", fav.favs);
  if (!data) {
    return notFound ? (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg">{error}</p>
        <Link href="/" className="text-sky-400 hover:underline">Înapoi la ScoreStage</Link>
      </main>
    ) : (
      <Spinner label={error || undefined} />
    );
  }
  const c = data.competition;
  const active = c.status === "completed" ? null : data.entries.find((e) => e.id === c.active_entry_id) ?? null;
  const publishedCats = [...new Set(data.entries.filter(isPub).map(categoryKey))];
  const done = data.entries.filter((e) => DONE.has(e.status)).length;
  const ended = c.status === "completed";
  const tab: Tab = tabPick ?? (ended && publishedCats.length ? "results" : "live");
  const clubCount = new Set(data.entries.map((e) => e.club_name).filter(Boolean)).size;
  const athleteCount = new Set(data.entries.flatMap((e) => e.participants.map((p) => `${e.club_name ?? ""}|${norm(p)}`))).size;
  const pick = (e: Entry) => matches(e, q) && (!f.fav || fav.isFav(e)) && (["age_group", "level", "format"] as const).every((k) => !f[k] || e[k] === f[k]) && (!f.club || e.club_name === f.club);
  const tools = (
    <>
      <Link href="/ghid"><Button variant="ghost" size="sm" title="Ghid pentru public"><BookOpen className="size-4" /> <span className="hidden sm:inline">Ghid</span></Button></Link>
      <ThemeToggle />
    </>
  );
  const meta = (
    <>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300 [&>span]:rounded-full [&>span]:bg-white/[0.06] [&>span]:px-2.5 [&>span]:py-1 [&>span]:ring-1 [&>span]:ring-white/10">
        {c.event_date && <span className="flex items-center gap-1"><CalendarDays className="size-4" /> {fmtDate(c.event_date)}</span>}
        {c.location && <span className="flex items-center gap-1"><MapPin className="size-4" /> {c.location}</span>}
        {ended ? <span className="flex items-center gap-1 font-semibold text-sky-300"><Check className="size-4" /> Încheiată</span> : <span className={cx("flex items-center gap-1", connected ? "text-emerald-400" : "text-slate-400")}><Wifi className="size-4" /> {connected ? "Live" : "Actualizare periodică"}</span>}
      </div>
      {ended && data.entries.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
          <span><b className="tabular text-white">{data.entries.length}</b> dansuri</span>
          {clubCount > 0 && <span><b className="tabular text-white">{clubCount}</b> {clubCount === 1 ? "club" : "cluburi"}</span>}
          {athleteCount > 0 && <span><b className="tabular text-white">{athleteCount}</b> sportivi</span>}
        </div>
      )}
      {!ended && data.entries.length > 0 && (c.status === "live" || done > 0) && (
        <div className="mt-3 max-w-md">
          <div className="mb-1 flex items-baseline justify-between gap-3 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            <span>Progresul galei</span>
            <span className="tabular text-slate-200"><b className="text-white">{done}</b> din {data.entries.length} dansuri</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),#22d3ee)] shadow-[0_0_14px_var(--accent)] transition-[width] duration-1000" style={{ width: `${(done / data.entries.length) * 100}%` }} />
          </div>
        </div>
      )}
    </>
  );
  return (
    <div className="flex flex-1 flex-col" style={{ ["--accent" as string]: c.accent_color }}>
      <header className="relative overflow-hidden border-b border-white/[0.07] px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_20%_0%,color-mix(in_srgb,var(--accent)_40%,transparent),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)]" />
        <div className="enter mx-auto max-w-6xl">
          <div className="mb-4 flex items-center justify-between gap-2 sm:hidden">
            <BackButton />
            <div className="flex items-center gap-2">{tools}</div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block"><BackButton /></span>
            {c.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.logo_url} alt="" className="size-14 shrink-0 rounded-2xl bg-white/90 object-contain p-1 shadow-[0_0_30px_-6px_var(--accent)] sm:size-16" />
            )}
            <div className="min-w-0 flex-1">
              {c.status === "live" && <div className="mb-1"><LiveBadge /></div>}
              <h1 className="text-2xl font-black leading-tight tracking-tight text-white [text-wrap:balance] sm:text-4xl">{c.name}</h1>
              <div className="hidden sm:block">{meta}</div>
            </div>
            <div className="hidden items-center gap-2 sm:flex">{tools}</div>
          </div>
          <div className="sm:hidden">{meta}</div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <PublicAnnouncements items={data.announcements ?? []} slug={slug} />
        {c.status === "completed" && <Notice kind="success">Competiția s-a încheiat. Mulțumim tuturor participanților!</Notice>}
        {active && (
          <div key={active.id} className="glass stage-card enter relative overflow-hidden p-4 sm:p-5">
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-[var(--accent)] opacity-25 blur-3xl" />
            <div className="relative flex items-center justify-between gap-2">
              <LiveBadge label="Acum pe scenă" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{ENTRY_STATUS_LABEL[active.status]}</span>
            </div>
            <div className="relative mt-4 flex items-center gap-3 sm:gap-4">
              <span className="tabular flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--accent),#c026d3)] font-black leading-none text-white shadow-[0_10px_40px_-8px_var(--accent)]"><span className="text-[9px] font-bold uppercase tracking-[0.18em] opacity-80">nr.</span><span className="text-2xl">{active.start_number ?? "—"}</span></span>
              <div className="min-w-0 flex-1">
                <div className="break-words text-[24px] font-black leading-tight tracking-tight text-white sm:text-3xl">{active.entry_name}</div>
                <CategoryChips k={categoryKey(active)} e={active} className="mt-2" />
              </div>
            </div>
            {active.status === "on_floor" && members(active).length > 3 ? (
              <div className="relative mt-4 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/[0.08]"><NameSpotlight items={members(active)} /></div>
            ) : <div className="relative"><Athletes e={active} /></div>}
            {(active.club_name || active.coach_name) && (
              <div className="relative mt-3 grid gap-1.5 text-[13px]">
                {active.club_name && <div className="flex items-start gap-2"><Building2 className="mt-0.5 size-4 shrink-0 text-slate-500" /><span className="min-w-0 break-words font-medium text-slate-200">{active.club_name}</span></div>}
                {active.coach_name && <div className="flex items-start gap-2"><Whistle className="mt-0.5 size-4 shrink-0 text-slate-500" /><span className="shrink-0 text-slate-500">Antrenor</span><span className="min-w-0 break-words font-medium text-slate-200">{active.coach_name}</span></div>}
              </div>
            )}
          </div>
        )}
        <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 border-b border-white/[0.06] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <Input className="h-12 pl-11" placeholder="Caută nume, club sau nr.…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Filters data={data} f={f} setF={setF} favCount={data.entries.filter(fav.isFav).length} fav={fav} />
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "live", label: "Ordine de intrare", icon: <FileText className="size-4" /> },
            { id: "results", label: `Rezultate (${publishedCats.length})`, icon: <TrophyIcon className="size-5" /> },
            { id: "awards", label: `Premii speciale (${data.awards.length})`, icon: <MedalIcon className="size-5" /> },
          ]}
        />
        </div>
        <div key={tab} className="contents">
        {tab === "live" && <RunOrder data={data} pick={pick} isPub={isPub} fav={fav} />}
        {tab === "results" && <Results data={data} cats={publishedCats} pick={pick} />}
        {tab === "awards" && <Awards data={data} />}
        </div>
      </main>
      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-600">ScoreStage · rezultate live</footer>
    </div>
  );
}

function matches(e: Entry, q: string) {
  const s = norm(q.trim());
  return !s || norm([e.entry_name, e.club_name, e.coach_name ?? "", e.participants.join(" "), String(e.start_number ?? "")].join(" ")).includes(s);
}

function Filters({ data, f, setF, favCount, fav }: { data: PublicData; f: Filter; setF: (f: Filter) => void; favCount: number; fav: FavApi }) {
  const uniq = (k: "age_group" | "level" | "format") => [...new Set(data.entries.map((e) => e[k]).filter(Boolean))].sort((x, y) => x.localeCompare(y, "ro", { numeric: true }));
  const clubs = [...new Set(data.entries.map((e) => e.club_name).filter((x): x is string => !!x))].sort((x, y) => x.localeCompare(y, "ro"));
  const groups = [
    { k: "age_group" as const, v: uniq("age_group"), cls: "bg-sky-500 text-white ring-sky-300" },
    { k: "level" as const, v: uniq("level"), cls: "bg-amber-500 text-black ring-amber-200" },
    { k: "format" as const, v: uniq("format"), cls: "bg-fuchsia-500 text-white ring-fuchsia-300" },
  ];
  const any = !!(f.age_group || f.level || f.format || f.club || f.fav);
  const chip = (on: boolean, onCls: string) => cx("shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-bold ring-1 ring-inset transition active:scale-95", on ? onCls : "bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10");
  return (
    <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      <button type="button" aria-pressed={!!f.fav} onClick={() => setF({ ...f, fav: !f.fav })} className={chip(!!f.fav, "bg-amber-400 text-black ring-amber-200")}>
        <Star className={cx("mr-1 inline size-3.5 -translate-y-px", f.fav ? "fill-black" : "fill-amber-400 text-amber-400")} />Urmărite{favCount ? ` · ${favCount}` : ""}
      </button>
      {groups.map((g) => (
        <span key={g.k} className="flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-1.5">
          {g.v.map((v) => (
            <button key={v} type="button" aria-pressed={f[g.k] === v} onClick={() => setF({ ...f, [g.k]: f[g.k] === v ? undefined : v })} className={chip(f[g.k] === v, g.cls)}>{v}</button>
          ))}
        </span>
      ))}
      <span className="flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-1.5">
        <ClubPicker clubs={clubs} entries={data.entries} value={f.club} onChange={(club) => setF({ ...f, club })} fav={fav} className={chip(!!f.club, "bg-emerald-500 text-white ring-emerald-300")} />
        {any && <button type="button" onClick={() => setF({})} className={chip(false, "")}><X className="mr-0.5 inline size-3.5 -translate-y-px" />Resetează</button>}
      </span>
    </div>
  );
}

function ClubPicker({ clubs, entries, value, onChange, fav, className }: { clubs: string[]; entries: Entry[]; value?: string; onChange: (club?: string) => void; fav: FavApi; className: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const count = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) if (e.club_name) m.set(e.club_name, (m.get(e.club_name) ?? 0) + 1);
    return m;
  }, [entries]);
  const shown = clubs.filter((c) => !q.trim() || norm(c).includes(norm(q.trim())));
  const followed = shown.filter((c) => fav.favs.clubs.includes(c));
  const rest = shown.filter((c) => !fav.favs.clubs.includes(c));
  const pick = (c?: string) => { onChange(c); setOpen(false); setQ(""); };
  const initials = (c: string) => c.replace(/[„”"“_,.]/g, " ").split(/\s+/).filter((w) => w && /^[\p{Lu}]/u.test(w)).slice(0, 2).map((w) => w[0]).join("") || c[0]?.toUpperCase();
  const Row = ({ c }: { c: string }) => {
    const on = value === c;
    const starred = fav.favs.clubs.includes(c);
    return (
      <li className={cx("flex items-center gap-3 rounded-2xl p-2 transition", on ? "bg-emerald-500/15 ring-1 ring-inset ring-emerald-400/40" : "hover:bg-white/[0.05]")}>
        <button type="button" onClick={() => pick(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-sm font-black text-white">{initials(c)}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold leading-snug text-white">{c}</span>
            <span className="text-xs text-slate-400">{count.get(c) ?? 0} {count.get(c) === 1 ? "dans" : "dansuri"}</span>
          </span>
          {on && <Check className="size-5 shrink-0 text-emerald-400" />}
        </button>
        <StarButton on={starred} onClick={() => fav.toggle("clubs", c)} label={starred ? "Nu mai urmări clubul" : "Urmărește clubul"} />
      </li>
    );
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={cx(className, "flex max-w-[14rem] items-center gap-1")}>
        <Building2 className="size-3.5 shrink-0" /><span className="truncate">{value ?? "Toate cluburile"}</span><ChevronDown className="size-3.5 shrink-0 opacity-70" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} dismissable sheet title={<span className="flex items-center gap-2"><Building2 className="size-5 text-emerald-400" /> Alege clubul</span>}>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Caută printre ${clubs.length} cluburi`} className="pl-9" />
        </div>
        <ul className="flex flex-col gap-1">
          {!q.trim() && (
            <li>
              <button type="button" onClick={() => pick(undefined)} className={cx("flex w-full items-center gap-3 rounded-2xl p-2 text-left transition", !value ? "bg-emerald-500/15 ring-1 ring-inset ring-emerald-400/40" : "hover:bg-white/[0.05]")}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/[0.08] text-slate-200"><Building2 className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold text-white">Toate cluburile</span><span className="text-xs text-slate-400">{entries.length} dansuri</span></span>
                {!value && <Check className="size-5 shrink-0 text-emerald-400" />}
              </button>
            </li>
          )}
          {followed.length > 0 && <li className="px-2 pb-1 pt-3 text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">Urmărite de tine</li>}
          {followed.map((c) => <Row key={c} c={c} />)}
          {followed.length > 0 && rest.length > 0 && <li className="px-2 pb-1 pt-3 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">Toate</li>}
          {rest.map((c) => <Row key={c} c={c} />)}
          {!shown.length && <li className="p-6 text-center text-sm text-slate-400">Niciun club nu se potrivește.</li>}
        </ul>
      </Modal>
    </>
  );
}

function StarButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} title={label} className={cx("flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition active:scale-90", on ? "bg-amber-400/15 ring-amber-300/50" : "ring-white/10 hover:bg-white/10")}>
      <Star className={cx("size-[18px] transition", on ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgb(251_191_36/0.7)]" : "text-slate-500")} />
    </button>
  );
}

function waitLabel(data: PublicData, e: Entry) {
  if (data.competition.status !== "completed" && e.id === data.competition.active_entry_id) return { text: "Acum pe scenă!", hot: true };
  if (DONE.has(e.status)) return { text: e.status === "dns" ? "Absent" : "A evoluat", hot: false };
  if (!QUEUE.has(e.status)) return { text: ENTRY_STATUS_LABEL[e.status], hot: false };
  const ahead = data.entries.filter((x) => QUEUE.has(x.status) && x.run_order < e.run_order).length + (data.competition.active_entry_id ? 1 : 0);
  return ahead === 0 ? { text: "Urmează pe scenă!", hot: true } : { text: `Mai ${ahead === 1 ? "este 1 dans" : `sunt ${ahead} dansuri`} până urcă pe scenă`, hot: ahead <= 3 };
}

function RunOrder({ data, pick, isPub, fav }: { data: PublicData; pick: (e: Entry) => boolean; isPub: (e: Entry) => boolean; fav: FavApi }) {
  const [limit, setLimit] = useState(150);
  const [toggled, setToggled] = useState<Set<string>>(() => new Set());
  const list = data.entries.filter(pick);
  const filtered = list.length !== data.entries.length;
  const toggle = (key: string) => setToggled((t) => { const n = new Set(t); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const activeId = data.competition.status === "completed" ? null : data.competition.active_entry_id;
  const activeIdx = data.entries.findIndex((e) => e.id === activeId);
  const nextId = data.entries.find((e, i) => i > activeIdx && QUEUE.has(e.status))?.id;
  const mine = data.entries.filter((e) => fav.isFav(e) && !DONE.has(e.status));
  const sections: { k: string; items: Entry[] }[] = [];
  for (const e of list.slice(0, limit)) {
    const k = categoryKey(e);
    if (sections.at(-1)?.k === k) sections.at(-1)!.items.push(e);
    else sections.push({ k, items: [e] });
  }
  const catSize = new Map<string, number>();
  for (const e of data.entries) catSize.set(categoryKey(e), (catSize.get(categoryKey(e)) ?? 0) + 1);
  return (
    <div className="flex flex-col gap-3">
      {mine.length > 0 && (
        <section className="enter rounded-3xl border border-amber-300/30 bg-[linear-gradient(160deg,rgb(251_191_36/0.12),transparent_60%)] p-4">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-amber-300"><Star className="size-4 fill-amber-400 text-amber-400" /> Urmărite de tine</div>
          <ul className="grid gap-2 lg:grid-cols-2">
            {mine.map((e) => {
              const w = waitLabel(data, e);
              return (
                <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/[0.08]">
                  <span className="tabular flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg font-black">{e.start_number ?? "—"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-black text-white">{e.entry_name}</span>
                    <span className={cx("block text-[13px] font-semibold", w.hot ? "text-emerald-300" : "text-slate-400")}>{w.hot && <span className="live-dot mr-1.5 inline-block size-2 text-emerald-400" />}{w.text}</span>
                  </span>
                  <StarButton on onClick={() => fav.toggle("entries", e.id)} label="Nu mai urmări" />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {sections.map(({ k, items }, si) => {
        const key = `${k}-${si}`;
        const allDone = items.every((e) => DONE.has(e.status));
        const open = filtered || (!allDone || items.some((e) => e.id === activeId)) !== toggled.has(key);
        return (
        <section key={key} className="relative pl-6 sm:pl-8">
          <span className="absolute bottom-0 left-[9px] top-3 w-px bg-[linear-gradient(to_bottom,var(--accent),transparent)] opacity-50 sm:left-[13px]" />
          <header
            role="button"
            tabIndex={0}
            aria-expanded={open}
            title={open ? "Restrânge categoria" : "Deschide categoria"}
            onClick={() => !filtered && toggle(key)}
            onKeyDown={(ev) => { if (!filtered && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); toggle(key); } }}
            className={cx("relative flex cursor-pointer select-none items-center gap-2 rounded-xl py-1 pr-1 transition hover:bg-white/[0.03]", open && "mb-3")}
          >
            <span className={cx("absolute -left-6 top-1/2 size-[19px] -translate-y-1/2 rounded-full border-4 border-[var(--background)] sm:-left-8 sm:size-[27px]", allDone ? "bg-sky-400" : items.some((e) => e.id === activeId) ? "bg-emerald-400 shadow-[0_0_16px_rgb(52_211_153)]" : "bg-[var(--accent)]")} />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <CategoryChips k={k} e={items[0]} />
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">{catSize.get(k)} {catSize.get(k) === 1 ? "dans" : "dansuri"}</span>
            </span>
            {!filtered && (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-slate-300 ring-1 ring-white/10">
                <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} />
              </span>
            )}
          </header>
          {open && (
          <ul className={cx("grid items-start gap-2.5", items.length > 1 && "lg:grid-cols-2")}>
            {items.map((e) => {
              const pub = isPub(e);
              const onStage = e.id === activeId;
              const isNext = e.id === nextId;
              const doneE = DONE.has(e.status);
              return (
                <li key={e.id} className={cx("transition", doneE && "opacity-60 hover:opacity-100")}>
                  <EntryCard
                    e={e}
                    accent={onStage ? "stage" : isNext ? "next" : undefined}
                    lead={<span className={cx("tabular relative flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl font-black leading-none ring-1 ring-inset", onStage ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/40" : "bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_30%,transparent),transparent)] text-white ring-white/10")}><span className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">nr.</span><span className="text-xl">{e.start_number ?? "—"}</span>{doneE && e.status === "completed" && <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-sky-500 text-white ring-2 ring-[var(--background)]"><Check className="size-3" strokeWidth={4} /></span>}</span>}
                    side={
                      <span className="flex shrink-0 flex-col items-end gap-2">
                        <Badge className={cx("mt-0.5", onStage ? "bg-emerald-500/20 text-emerald-300" : isNext ? "bg-[var(--accent)] text-white shadow-[0_0_16px_-2px_var(--accent)]" : ENTRY_STATUS_COLOR[e.status])}>{onStage ? "Pe scenă" : isNext ? "Urmează" : ENTRY_STATUS_LABEL[e.status]}</Badge>
                        <StarButton on={fav.favs.entries.includes(e.id)} onClick={() => fav.toggle("entries", e.id)} label={fav.favs.entries.includes(e.id) ? "Nu mai urmări" : "Urmărește acest dans"} />
                      </span>
                    }
                    clubStar={e.club_name ? { on: fav.favs.clubs.includes(e.club_name), toggle: () => fav.toggle("clubs", e.club_name!) } : undefined}
                    footer={pub && (e.computed_place != null || e.placement_label || e.final_score != null) ? <PublicPlace data={data} e={e} /> : null}
                  />
                </li>
              );
            })}
          </ul>
          )}
        </section>
        );
      })}
      {list.length > limit && <div className="pt-2 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit(limit + 300)}>Arată mai multe ({list.length - limit})</Button></div>}
      {list.length === 0 && <p className="text-sm text-slate-500">Niciun participant pentru căutarea sau filtrele alese.</p>}
    </div>
  );
}

function Results({ data, cats, pick }: { data: PublicData; cats: string[]; pick: (e: Entry) => boolean }) {
  const thresholds = data.competition.placement_mode === "thresholds";
  const rankOf = (e: PublicData["entries"][number]) => (thresholds ? thresholdTier(e.placement_label, data.thresholds) : null);
  const maxTotal = data.criteria.length && data.competition.scoring_formula !== "sum" ? data.criteria.reduce((t, c) => t + Number(c.max_score), 0) : null;
  const shown = useMemo(
    () => cats.map((k) => ({ k, list: data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null && pick(e)).sort((a, b) => a.computed_place! - b.computed_place!) })).filter((x) => x.list.length),
    [cats, data.entries, pick],
  );
  if (!cats.length) return <Notice kind="info">Rezultatele vor apărea aici după ce masa tehnică publică fiecare categorie.</Notice>;
  if (!shown.length) return <p className="text-sm text-slate-500">Niciun rezultat pentru căutare.</p>;
  return (
    <div className="flex flex-col gap-3">
      {shown.map(({ k, list }) => (
        <section key={k} className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.02]">
          <header className="relative flex items-center gap-3 overflow-hidden border-b border-white/[0.07] px-4 py-4">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_140%_at_0%_0%,color-mix(in_srgb,var(--accent)_28%,transparent),transparent_70%)]" />
            <TrophyIcon className="relative size-11" />
            <div className="relative min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Clasament · {list.length} {list.length === 1 ? "participant" : "participanți"}</div>
              <CategoryChips k={k} className="mt-1.5" />
            </div>
          </header>
          <ul className={cx("grid items-start gap-3 p-3 sm:p-4", list.length > 1 && "lg:grid-cols-2")}>
            {list.map((e) => {
              const tier = (thresholds ? rankOf(e)?.tier : e.computed_place) ?? null;
              return (
                <li key={e.id}>
                  <EntryCard
                    e={e}
                    accent={tier === 1 || tier === 2 || tier === 3 ? tier : undefined}
                    lead={tier && tier <= 3 ? <MedalArt tier={tier} /> : <span className="tabular flex size-14 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-lg font-black">{thresholds ? (rankOf(e)?.roman ?? "—") : e.computed_place}</span>}
                    kicker={`Nr. ${e.start_number ?? "—"}`}
                    side={e.final_score != null ? <ScoreBlock score={e.final_score} max={maxTotal} /> : undefined}
                    footer={
                      <>
                        {thresholds && e.placement_label ? <PlacePill tier={tier} label={e.placement_label} /> : !thresholds && e.computed_place ? <PlacePill tier={tier} label={`Locul ${e.computed_place}`} /> : <span />}
                      </>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PublicPlace({ data, e }: { data: PublicData; e: Entry }) {
  const thresholds = data.competition.placement_mode === "thresholds";
  const tier = (thresholds ? thresholdTier(e.placement_label, data.thresholds)?.tier : e.computed_place) ?? null;
  const label = thresholds ? e.placement_label : e.computed_place ? `Locul ${e.computed_place}` : null;
  return (
    <>
      {label ? <PlacePill tier={tier} label={label} /> : <span />}
      {e.final_score != null && <span className="tabular ml-auto text-sm font-bold text-white">Notă: {fmtScore(e.final_score, 3)}</span>}
    </>
  );
}

const TIER_BAR: Record<string, string> = {
  1: "from-[#fde68a] via-amber-400 to-amber-600",
  2: "from-white via-[#cbd5e1] to-[#64748b]",
  3: "from-amber-500 via-amber-700 to-amber-900",
  stage: "from-emerald-300 to-emerald-600",
  next: "from-[var(--accent)] to-fuchsia-500",
};
const TIER_CARD: Record<string, string> = {
  1: "border-amber-400/35 bg-[linear-gradient(160deg,rgb(251_191_36/0.12),transparent_55%)] shadow-[0_18px_40px_-24px_rgb(251_191_36/0.6)]",
  2: "border-slate-300/25 bg-[linear-gradient(160deg,rgb(226_232_240/0.08),transparent_55%)]",
  3: "border-amber-700/35 bg-[linear-gradient(160deg,rgb(180_83_9/0.12),transparent_55%)]",
  stage: "border-emerald-400/40 bg-emerald-500/[0.08]",
  next: "border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_60%)]",
};

function MedalArt({ tier }: { tier: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/art/medal${tier}.webp`} alt={`Locul ${tier}`} className="size-14 shrink-0 object-contain drop-shadow-[0_6px_14px_rgb(0_0_0/0.35)]" draggable={false} />
  );
}

function ScoreBlock({ score, max }: { score: number | null; max: number | null }) {
  return (
    <div className="shrink-0 text-right leading-none">
      <div className="tabular text-[26px] font-black tracking-tight text-white">{fmtScore(score, 3)}</div>
      {max ? <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">din {fmtScore(max, 0)}</div> : null}
    </div>
  );
}

function PlacePill({ tier, label }: { tier: number | null; label: string }) {
  const cls =
    tier === 1 ? "bg-gradient-to-r from-[#fde68a] to-amber-500 text-black" :
    tier === 2 ? "bg-gradient-to-r from-[#f1f5f9] to-[#94a3b8] text-black" :
    tier === 3 ? "bg-gradient-to-r from-amber-600 to-amber-800 text-white" :
    "bg-white/[0.08] text-white";
  return <span className={cx("rounded-full px-3.5 py-1.5 text-[13px] font-black uppercase tracking-wide shadow-sm", cls)}>{label}</span>;
}

function CategoryChips({ k, e, className }: { k: string; e?: Entry; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", className)}>
      {categoryLabel(k).split(" · ").map((t, i) => (
        <span key={i} className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset", ["bg-sky-500/10 text-sky-300 ring-sky-400/25", "bg-amber-500/10 text-amber-300 ring-amber-400/25", "bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-400/25"][i % 3])}>
          {i === 2 && <FormatIcon format={e?.format ?? t} count={e?.participants.length} className="size-3.5" />}
          {t}
        </span>
      ))}
    </div>
  );
}

function Athletes({ e }: { e: Entry }) {
  const list = members(e);
  if (!list.length) return null;
  const many = list.length > 1;
  return (
    <div className="mt-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/[0.06]">
      <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
        <FormatIcon format={e.format} count={e.participants.length} className="size-5" />
        {many ? `Sportivi · ${list.length}` : "Sportiv"}
      </div>
      <ol className={cx("grid gap-x-3 gap-y-1.5", list.length > 3 ? "grid-cols-2" : "grid-cols-1")}>
        {list.map((n, i) => (
          <li key={n + i} className="flex min-w-0 items-baseline gap-1.5">
            {many && <span className="tabular w-4 shrink-0 text-right text-[11px] font-bold text-violet-300">{i + 1}</span>}
            <span className={cx("min-w-0 break-words font-semibold leading-snug text-slate-100", many ? "text-[14px]" : "text-[16px]")}>{n}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EntryCard({ e, lead, side, kicker, footer, accent, chips, clubStar }: { e: Entry; lead: React.ReactNode; side?: React.ReactNode; kicker?: string; footer?: React.ReactNode; accent?: number | "stage" | "next"; chips?: boolean; clubStar?: { on: boolean; toggle: () => void } }) {
  const a = accent === undefined ? undefined : String(accent);
  return (
    <article className={cx("relative overflow-hidden rounded-3xl border p-4", a ? TIER_CARD[a] : "border-white/[0.08] bg-white/[0.03]")}>
      {a && <span className={cx("absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b", TIER_BAR[a])} />}
      <div className="flex items-start gap-3">
        {lead}
        <div className="min-w-0 flex-1">
          {kicker && <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">{kicker}</div>}
          <h3 className="break-words text-[19px] font-black leading-tight tracking-tight text-white">{e.entry_name}</h3>
          {chips && <CategoryChips k={categoryKey(e)} e={e} className="mt-2" />}
        </div>
        {side}
      </div>
      <Athletes e={e} />
      {(e.club_name || e.coach_name) && (
        <dl className="mt-3 grid gap-1.5 text-[13px]">
          {e.club_name && <div className="flex items-start gap-2"><Building2 className="mt-0.5 size-4 shrink-0 text-slate-500" /><dt className="sr-only">Club</dt><dd className="min-w-0 flex-1 break-words font-medium text-slate-300">{e.club_name}</dd>{clubStar && <button type="button" onClick={clubStar.toggle} aria-pressed={clubStar.on} className={cx("-my-0.5 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset transition active:scale-95", clubStar.on ? "bg-amber-400/15 text-amber-300 ring-amber-300/40" : "text-slate-500 ring-white/10 hover:bg-white/10")}><Star className={cx("size-3", clubStar.on && "fill-amber-400 text-amber-400")} />{clubStar.on ? "Clubul meu" : "Urmărește clubul"}</button>}</div>}
          {e.coach_name && <div className="flex items-start gap-2"><Whistle className="mt-0.5 size-4 shrink-0 text-slate-500" /><dt className="shrink-0 text-slate-500">Antrenor</dt><dd className="min-w-0 break-words font-medium text-slate-300">{e.coach_name}</dd></div>}
        </dl>
      )}
      {footer && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">{footer}</div>}
    </article>
  );
}

function Awards({ data }: { data: PublicData }) {
  const byId = new Map(data.entries.map((e) => [e.id, e]));
  if (!data.awards.length) return <Notice kind="info">Premiile speciale vor fi anunțate aici.</Notice>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.awards.map((a) => (
        <Card key={a.id} title={<span className="flex items-center gap-2"><TrophyIcon className="size-7" /> {a.name}</span>}>
          <ol>
            {a.winners.map((id) => {
              const e = byId.get(id);
              return e ? (
                <li key={id} className="mt-3 first:mt-0">
                  <EntryCard e={e} lead={<MedalArt tier={1} />} kicker={`Nr. ${e.start_number ?? "—"}`} chips  />
                </li>
              ) : null;
            })}
          </ol>
        </Card>
      ))}
    </div>
  );
}

function BackButton() {
  const router = useRouter();
  const goBack = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push("/");
  };
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Înapoi"
      title="Înapoi"
      className="flex shrink-0 items-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.05] p-2 text-sm text-slate-300 transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white active:scale-95 sm:self-center sm:px-3"
    >
      <ArrowLeft className="size-5" /> <span className="hidden sm:inline">Înapoi</span>
    </button>
  );
}
