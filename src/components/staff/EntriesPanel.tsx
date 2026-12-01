"use client";

import { ArrowDown, ArrowUp, Download, FileSpreadsheet, Pencil, Plus, Search, SortAsc, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { categoryKey, categoryLabel, cleanText, computeAll } from "@/lib/scoring";
import { ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, fmtScore } from "@/lib/labels";
import type { CompetitionBundle, Entry } from "@/lib/types";
import { Badge, Button, Card, Field, Input, Modal, Notice, confirmDialog, cx } from "../ui";

type Run = (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>;
type Row = Partial<Entry> & { participants?: string[] | string };

const PAGE = 100;
const COLUMNS: { key: keyof Entry; label: string; aliases: string[] }[] = [
  { key: "start_number", label: "Nr. start", aliases: ["nr start", "nr. start", "nr", "numar", "număr", "start", "start number", "start_number", "bib"] },
  { key: "run_order", label: "Ordine", aliases: ["ordine", "ordine intrare", "run order", "run_order", "order"] },
  { key: "entry_name", label: "Nume intrare", aliases: ["nume intrare", "nume", "denumire", "titlu", "moment", "entry", "entry name", "entry_name", "name"] },
  { key: "participants", label: "Participanți", aliases: ["participanti", "participanți", "concurenti", "concurenți", "sportivi", "dansatori", "participants"] },
  { key: "club_name", label: "Club", aliases: ["club", "club_name", "scoala", "școală", "echipa", "echipă", "team"] },
  { key: "coach_name", label: "Antrenor", aliases: ["antrenor", "coregraf", "profesor", "coach", "coach_name"] },
  { key: "age_group", label: "Grupă vârstă", aliases: ["grupa varsta", "grupă vârstă", "grupa", "grupă", "varsta", "vârstă", "age", "age group", "age_group"] },
  { key: "level", label: "Nivel", aliases: ["nivel", "categorie nivel", "level", "divizie", "division"] },
  { key: "format", label: "Format", aliases: ["format", "secțiune", "sectiune", "tip", "stil", "proba", "probă", "discipline", "disciplina", "disciplină"] },
];

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_.]+/g, " ").trim();

function mapRows(raw: Record<string, unknown>[]): Row[] {
  if (!raw.length) return [];
  const headers = Object.keys(raw[0]);
  const map = new Map<string, keyof Entry>();
  for (const h of headers) {
    const n = norm(h);
    const col = COLUMNS.find((c) => c.aliases.some((a) => norm(a) === n)) ?? COLUMNS.find((c) => c.aliases.some((a) => n.includes(norm(a)) && norm(a).length > 3));
    if (col && ![...map.values()].includes(col.key)) map.set(h, col.key);
  }
  return raw
    .map((r) => {
      const o: Record<string, unknown> = {};
      for (const [h, k] of map) o[k] = typeof r[h] === "string" ? cleanText(r[h] as string) : r[h];
      return o as Row;
    })
    .filter((r) => r.entry_name || r.participants);
}

export function EntriesPanel({ bundle, run, busy }: { bundle: CompetitionBundle; run: Run; busy: string | null }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<Row | null>(null);
  const [preview, setPreview] = useState<{ rows: Row[]; file: string } | null>(null);
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const computed = useMemo(
    () => computeAll(bundle.competition, bundle.criteria, bundle.thresholds, bundle.entries, bundle.scores, bundle.tieBreaks),
    [bundle],
  );
  const cats = useMemo(() => [...new Set(bundle.entries.map(categoryKey))].sort(), [bundle.entries]);
  const filtered = useMemo(() => {
    const s = norm(q);
    return bundle.entries.filter((e) => (!cat || categoryKey(e) === cat) && (!s || norm([e.entry_name, e.club_name, e.coach_name, e.participants.join(" "), String(e.start_number ?? "")].join(" ")).includes(s)));
  }, [bundle.entries, q, cat]);
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));

  const onFile = async (f: File) => {
    setMsg("");
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      const rows = mapRows(raw);
      if (!rows.length) setMsg("Nu am găsit rânduri valide. Verifică antetul (ex.: Nr. start, Nume intrare, Participanți, Club, Grupă vârstă, Nivel, Format).");
      else setPreview({ rows, file: f.name });
    } catch (e) {
      setMsg(`Fișier invalid: ${(e as Error).message}`);
    }
  };

  const exportXlsx = async (template = false) => {
    const XLSX = await import("xlsx");
    const data = template
      ? [Object.fromEntries(COLUMNS.map((c) => [c.label, c.key === "participants" ? "Ana Pop; Ioana Ionescu" : c.key === "start_number" || c.key === "run_order" ? 1 : ""]))]
      : bundle.entries.map((e) => ({
          ...Object.fromEntries(COLUMNS.map((c) => [c.label, c.key === "participants" ? e.participants.join("; ") : (e[c.key] as string | number | null) ?? ""])),
          Status: ENTRY_STATUS_LABEL[e.status],
          "Notă finală": computed.results.get(e.id)?.final ?? "",
          Loc: computed.places.get(e.id) ?? "",
          Calificativ: computed.rows.find((r) => r.id === e.id)?.placement_label ?? "",
        }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, template ? "Model" : "Participanți");
    XLSX.writeFile(wb, template ? "scorestage-model-import.xlsx" : `${bundle.competition.slug}-participanti.xlsx`);
  };

  const moveEntry = async (e: Entry, d: -1 | 1) => {
    const ids = bundle.entries.map((x) => x.id);
    const i = ids.indexOf(e.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await run("renumberRunOrder", { ids }, `mv-${e.id}`);
  };

  const sortByStart = async () => {
    const ids = [...bundle.entries].sort((a, b) => (a.start_number ?? 1e9) - (b.start_number ?? 1e9)).map((e) => e.id);
    await run("renumberRunOrder", { ids });
  };

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <Card
      title={`Participanți (${bundle.entries.length})`}
      actions={
        <div className="flex flex-wrap gap-1">
          <Button size="sm" onClick={() => setEdit({ run_order: bundle.entries.length + 1, participants: [] })}><Plus className="size-4" /> Adaugă</Button>
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Import CSV/Excel</Button>
          <Button size="sm" variant="secondary" onClick={() => exportXlsx()}><Download className="size-4" /> Export</Button>
          <Button size="sm" variant="ghost" onClick={() => exportXlsx(true)}><FileSpreadsheet className="size-4" /> Model</Button>
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,.ods" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        </div>
      }
    >
      {msg && <Notice kind="error">{msg}</Notice>}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-2 top-2.5 size-4 text-slate-500" />
          <Input className="pl-8" placeholder="Caută după nume, club, nr. start…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </div>
        <select value={cat} onChange={(e) => { setCat(e.target.value); setPage(0); }} className="h-10 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-sm">
          <option value="">Toate categoriile ({cats.length})</option>
          {cats.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
        </select>
        <Button size="sm" variant="ghost" onClick={sortByStart} title="Ordine de intrare = numărul de start"><SortAsc className="size-4" /> Ordonează după nr.</Button>
        {selected.size > 0 && (
          <Button size="sm" variant="danger" onClick={async () => { if (await confirmDialog(`${selected.size} participanți și notele lor vor fi șterși definitiv.`, { title: "Ștergi participanții?", confirmLabel: "Șterge", danger: true })) { await run("deleteEntries", { ids: [...selected] }); setSelected(new Set()); } }}>
            <Trash2 className="size-4" /> Șterge ({selected.size})
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-sm [&_td]:px-2 [&_td]:py-2.5 [&_td]:align-middle [&_th]:px-2 [&_th]:py-2 [&_th]:font-medium">
          <thead className="whitespace-nowrap text-left text-[11px] uppercase tracking-wider text-slate-500">
            <tr className="border-b border-white/[0.08]">
              <th className="w-8"><input type="checkbox" aria-label="Selectează tot" checked={pageRows.length > 0 && pageRows.every((e) => selected.has(e.id))} onChange={(ev) => setSelected((s) => { const n = new Set(s); pageRows.forEach((e) => (ev.target.checked ? n.add(e.id) : n.delete(e.id))); return n; })} /></th>
              <th className="w-10 text-right">Ord.</th>
              <th className="w-16">Nr.</th>
              <th>Nume / participanți</th>
              <th className="w-40">Club</th>
              <th className="w-44">Categorie</th>
              <th className="w-28">Status</th>
              <th className="w-16 text-right">Notă</th>
              <th className="w-28"><span className="sr-only">Acțiuni</span></th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((e) => (
              <tr key={e.id} className={cx("border-t border-white/[0.06] transition-colors hover:bg-white/[0.03]", selected.has(e.id) && "bg-white/[0.05]")}>
                <td><input type="checkbox" aria-label={`Selectează ${e.entry_name}`} checked={selected.has(e.id)} onChange={() => toggle(e.id)} /></td>
                <td className="tabular text-right text-xs text-slate-500">{e.run_order}</td>
                <td>
                  <span className="tabular inline-flex min-w-12 justify-center rounded-lg bg-white/[0.06] px-2 py-1 text-sm font-bold text-white ring-1 ring-white/10">
                    {e.start_number != null ? `#${e.start_number}` : "—"}
                  </span>
                </td>
                <td className="max-w-0">
                  <div className="truncate font-medium text-white" title={e.entry_name}>{e.entry_name}</div>
                  {e.participants.length > 1 && (
                    <div className="truncate text-xs text-slate-500" title={e.participants.join(", ")}>{e.participants.join(", ")}</div>
                  )}
                </td>
                <td className="max-w-0"><div className="truncate text-slate-300" title={e.club_name ?? ""}>{e.club_name}</div></td>
                <td className="text-xs leading-snug text-slate-400">{categoryLabel(categoryKey(e))}</td>
                <td className="whitespace-nowrap"><Badge className={ENTRY_STATUS_COLOR[e.status]}>{ENTRY_STATUS_LABEL[e.status]}</Badge></td>
                <td className="tabular whitespace-nowrap text-right font-semibold text-white">{fmtScore(computed.results.get(e.id)?.final ?? null, 2)}</td>
                <td>
                  <div className="flex items-center justify-end gap-0.5">
                    <Button size="sm" variant="ghost" className="size-8 px-0!" aria-label="Mută mai sus" title="Mută mai sus" disabled={!!busy} onClick={() => moveEntry(e, -1)}><ArrowUp className="size-4" /></Button>
                    <Button size="sm" variant="ghost" className="size-8 px-0!" aria-label="Mută mai jos" title="Mută mai jos" disabled={!!busy} onClick={() => moveEntry(e, 1)}><ArrowDown className="size-4" /></Button>
                    <Button size="sm" variant="ghost" className="size-8 px-0!" aria-label="Editează" title="Editează" onClick={() => setEdit(e)}><Pencil className="size-4" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="p-4 text-center text-sm text-slate-500">Niciun participant. Importă un fișier CSV/Excel sau adaugă manual.</p>}
      </div>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-center gap-2 text-sm">
          <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</Button>
          <span>Pagina {page + 1} / {pages} · {filtered.length} rânduri</span>
          <Button size="sm" variant="secondary" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>›</Button>
        </div>
      )}
      {edit && <EntryModal entry={edit} onClose={() => setEdit(null)} run={run} />}
      {preview && <ImportPreview preview={preview} existing={bundle.entries.length} onClose={() => setPreview(null)} run={run} busy={busy} />}
    </Card>
  );
}

function EntryModal({ entry, onClose, run }: { entry: Row; onClose: () => void; run: Run }) {
  const [f, setF] = useState<Record<string, string>>(() => ({
    start_number: entry.start_number == null ? "" : String(entry.start_number),
    run_order: entry.run_order == null ? "" : String(entry.run_order),
    entry_name: entry.entry_name ?? "",
    participants: Array.isArray(entry.participants) ? entry.participants.join("; ") : entry.participants ?? "",
    club_name: entry.club_name ?? "",
    coach_name: entry.coach_name ?? "",
    age_group: entry.age_group ?? "",
    level: entry.level ?? "",
    format: entry.format ?? "",
  }));
  const save = async () => {
    const r = await run("upsertEntries", { entries: [{ ...entry, ...f, participants: f.participants }] }, "saveEntry");
    if (r) onClose();
  };
  return (
    <Modal open onClose={onClose} title={entry.id ? "Editează participant" : "Participant nou"} wide>
      <div className="grid gap-3 md:grid-cols-3">
        {COLUMNS.map((c) => (
          <Field key={c.key} label={c.label} className={c.key === "participants" || c.key === "entry_name" ? "md:col-span-3" : undefined} hint={c.key === "participants" ? "Separate prin ; sau virgulă" : undefined}>
            <Input value={f[c.key]} onChange={(e) => setF({ ...f, [c.key]: e.target.value })} inputMode={c.key === "start_number" || c.key === "run_order" ? "numeric" : undefined} />
          </Field>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Anulează</Button>
        <Button onClick={save}>Salvează</Button>
      </div>
    </Modal>
  );
}

function ImportPreview({ preview, existing, onClose, run, busy }: { preview: { rows: Row[]; file: string }; existing: number; onClose: () => void; run: Run; busy: string | null }) {
  const [replace, setReplace] = useState(existing === 0);
  const doImport = async () => {
    const rows = preview.rows.map((r, i) => ({ ...r, run_order: r.run_order || (replace ? i + 1 : existing + i + 1) }));
    const r = await run("upsertEntries", { entries: rows, replace }, "import");
    if (r) onClose();
  };
  const cols = COLUMNS.filter((c) => preview.rows.some((r) => r[c.key] !== undefined && r[c.key] !== ""));
  return (
    <Modal open onClose={onClose} title={`Previzualizare import — ${preview.file}`} wide>
      <p className="mb-2 text-sm text-slate-400">{preview.rows.length} rânduri detectate. Coloane recunoscute: {cols.map((c) => c.label).join(", ")}.</p>
      <div className="max-h-[50vh] overflow-auto rounded border border-white/[0.07]">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-white/[0.04] text-left text-slate-400"><tr>{cols.map((c) => <th key={c.key} className="px-2 py-1">{c.label}</th>)}</tr></thead>
          <tbody>
            {preview.rows.slice(0, 200).map((r, i) => (
              <tr key={i} className="border-t border-white/[0.07]">{cols.map((c) => <td key={c.key} className="px-2 py-1">{String(r[c.key] ?? "")}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {preview.rows.length > 200 && <p className="mt-1 text-xs text-slate-500">Se afișează primele 200 de rânduri.</p>}
      {existing > 0 && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="size-5" />
          Înlocuiește cei {existing} participanți existenți (șterge și notele lor). Nebifat = adaugă la final.
        </label>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Anulează</Button>
        <Button loading={busy === "import"} onClick={doImport}><Upload className="size-4" /> Importă {preview.rows.length} rânduri</Button>
      </div>
    </Modal>
  );
}
