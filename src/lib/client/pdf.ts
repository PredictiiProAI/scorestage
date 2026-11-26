"use client";

import type { jsPDF as JsPDF } from "jspdf";
import { categoryLabel, categoryKey } from "@/lib/scoring";
import { fmtDate, fmtScore } from "@/lib/labels";
import type { Competition, Criterion, Entry } from "@/lib/types";

export interface PublicScore {
  entry_id: string;
  seat_id: string;
  seat_number: number;
  criteria_scores: Record<string, number>;
  penalties: number;
  total_score: number;
}
export interface PublicSeat {
  id: string;
  seat_number: number;
  judge_name: string | null;
  judge_title: string | null;
  signature_svg?: string | null;
}
export interface PdfInput {
  competition: Partial<Competition> & { name: string };
  criteria: Criterion[];
  seats: PublicSeat[];
  entry: Entry;
  scores: PublicScore[];
  place: number | null;
  label: string | null;
}

let fontCache: Promise<{ reg: string; bold: string }> | null = null;
const toB64 = (buf: ArrayBuffer) => {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
function loadFonts() {
  fontCache ??= Promise.all(
    ["/fonts/NotoSans-Regular.ttf", "/fonts/NotoSans-Bold.ttf"].map((u) => fetch(u).then((r) => r.arrayBuffer()).then(toB64)),
  ).then(([reg, bold]) => ({ reg, bold }));
  return fontCache;
}

async function newDoc(orientation: "p" | "l") {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  try {
    const f = await loadFonts();
    doc.addFileToVFS("NotoSans-Regular.ttf", f.reg);
    doc.addFont("NotoSans-Regular.ttf", "Noto", "normal");
    doc.addFileToVFS("NotoSans-Bold.ttf", f.bold);
    doc.addFont("NotoSans-Bold.ttf", "Noto", "bold");
    doc.setFont("Noto", "normal");
  } catch {
    fontCache = null;
  }
  return doc;
}

const hexRgb = (hex = "#7c3aed") => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as [number, number, number];
};

async function svgToPng(svg: string): Promise<string | null> {
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 200;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 600, 200);
    URL.revokeObjectURL(url);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

const fileName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

function header(doc: JsPDF, c: PdfInput["competition"], title: string) {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...hexRgb(c.accent_color));
  doc.rect(0, 0, w, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("Noto", "bold");
  doc.setFontSize(16);
  doc.text(c.name, 12, 11);
  doc.setFont("Noto", "normal");
  doc.setFontSize(10);
  doc.text([title, [fmtDate(c.event_date ?? null), c.location].filter((x) => x && x !== "—").join(" · ")].filter(Boolean).join("   |   "), 12, 18);
  doc.setTextColor(20, 20, 20);
}

export async function downloadScoresheet(p: PdfInput) {
  const doc = await newDoc("p");
  const { entry, criteria, scores, competition: c } = p;
  header(doc, c, "Fișă de notare");
  let y = 34;
  doc.setFont("Noto", "bold");
  doc.setFontSize(14);
  doc.text(`#${entry.start_number ?? "—"}  ${entry.entry_name}`, 12, y);
  y += 6;
  doc.setFont("Noto", "normal");
  doc.setFontSize(10);
  const meta = [entry.participants.join(", "), entry.club_name, entry.coach_name ? `Antrenor: ${entry.coach_name}` : null, categoryLabel(categoryKey(entry))].filter(Boolean).join(" · ");
  const metaLines = doc.splitTextToSize(meta, 186);
  doc.text(metaLines, 12, y);
  y += metaLines.length * 5 + 4;

  const seats = [...new Set(scores.map((s) => s.seat_number))].sort((a, b) => a - b);
  const colW = Math.min(24, 120 / Math.max(1, seats.length));
  const x0 = 12;
  const nameW = 186 - colW * seats.length;
  doc.setFillColor(235, 235, 240);
  doc.rect(x0, y - 4, 186, 7, "F");
  doc.setFont("Noto", "bold");
  doc.text("Criteriu", x0 + 2, y + 1);
  seats.forEach((s, i) => doc.text(`J${s}`, x0 + nameW + colW * i + colW / 2, y + 1, { align: "center" }));
  y += 8;
  doc.setFont("Noto", "normal");
  const row = (label: string, vals: (number | null)[], bold = false) => {
    if (bold) doc.setFont("Noto", "bold");
    doc.text(doc.splitTextToSize(label, nameW - 4)[0], x0 + 2, y);
    vals.forEach((v, i) => doc.text(v == null ? "—" : fmtScore(v, bold ? 3 : 2), x0 + nameW + colW * i + colW / 2, y, { align: "center" }));
    doc.setDrawColor(220, 220, 220);
    doc.line(x0, y + 2, x0 + 186, y + 2);
    if (bold) doc.setFont("Noto", "normal");
    y += 7;
  };
  const bySeat = (n: number) => scores.find((s) => s.seat_number === n);
  for (const cr of criteria) row(`${cr.name} (${fmtScore(cr.min_score)}–${fmtScore(cr.max_score)})`, seats.map((n) => bySeat(n)?.criteria_scores[cr.id] ?? null));
  row("Penalizări", seats.map((n) => bySeat(n)?.penalties ?? null));
  row("Total jurat", seats.map((n) => bySeat(n)?.total_score ?? null), true);
  y += 4;
  doc.setFontSize(13);
  doc.setFont("Noto", "bold");
  doc.text(`Notă finală: ${fmtScore(entry.final_score ?? null, 3)}`, 12, y);
  const right = [p.place ? `Locul ${p.place}` : null, p.label].filter(Boolean).join(" · ");
  if (right) doc.text(right, 198, y, { align: "right" });
  doc.setFont("Noto", "normal");
  doc.setFontSize(9);
  y += 6;
  const formula = { average: "medie aritmetică", sum: "sumă", trimmed_average: "medie fără extreme" }[c.scoring_formula ?? "average"];
  doc.text(`Formulă: ${formula}. Generat de ScoreStage la ${new Date().toLocaleString("ro-RO", { timeZone: "Europe/Bucharest" })}.`, 12, y);
  y += 12;

  doc.setFontSize(10);
  const judges = p.seats.filter((s) => seats.includes(s.seat_number)).sort((a, b) => a.seat_number - b.seat_number);
  const cw = 186 / Math.max(1, Math.min(4, judges.length));
  for (let i = 0; i < judges.length; i++) {
    const j = judges[i];
    const col = i % 4;
    if (col === 0 && i > 0) y += 34;
    if (y > 260) { doc.addPage(); y = 20; }
    const x = 12 + col * cw;
    if (j.signature_svg) {
      const png = await svgToPng(j.signature_svg);
      if (png) doc.addImage(png, "PNG", x, y, Math.min(cw - 4, 45), 15);
    }
    doc.line(x, y + 17, x + cw - 6, y + 17);
    doc.setFont("Noto", "bold");
    doc.text(`J${j.seat_number}: ${j.judge_name ?? ""}`, x, y + 22);
    doc.setFont("Noto", "normal");
    if (j.judge_title) doc.text(doc.splitTextToSize(j.judge_title, cw - 6)[0], x, y + 27);
  }
  doc.save(`fisa-${entry.start_number ?? ""}-${fileName(entry.entry_name)}.pdf`);
}

export async function downloadCertificate(p: PdfInput & { awardName?: string }) {
  const doc = await newDoc("l");
  const { entry, competition: c } = p;
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const rgb = hexRgb(c.accent_color);
  doc.setDrawColor(...rgb);
  doc.setLineWidth(2.5);
  doc.rect(8, 8, w - 16, h - 16);
  doc.setLineWidth(0.5);
  doc.rect(12, 12, w - 24, h - 24);
  doc.setTextColor(...rgb);
  doc.setFont("Noto", "bold");
  doc.setFontSize(40);
  doc.text("DIPLOMĂ", w / 2, 45, { align: "center" });
  doc.setTextColor(40, 40, 40);
  doc.setFont("Noto", "normal");
  doc.setFontSize(14);
  doc.text("se acordă", w / 2, 60, { align: "center" });
  doc.setFont("Noto", "bold");
  doc.setFontSize(28);
  doc.text(doc.splitTextToSize(entry.entry_name, w - 60), w / 2, 78, { align: "center" });
  doc.setFont("Noto", "normal");
  doc.setFontSize(12);
  const sub = [entry.participants.length > 1 || entry.participants[0] !== entry.entry_name ? entry.participants.join(", ") : null, entry.club_name].filter(Boolean).join(" · ");
  if (sub) doc.text(doc.splitTextToSize(sub, w - 60), w / 2, 92, { align: "center" });
  doc.setFontSize(16);
  const achievement = p.awardName ? `Premiul „${p.awardName}”` : [p.place ? `Locul ${p.place}` : null, p.label].filter(Boolean).join(" — ") || "Participare";
  doc.setFont("Noto", "bold");
  doc.setTextColor(...rgb);
  doc.text(achievement, w / 2, 112, { align: "center" });
  doc.setTextColor(40, 40, 40);
  doc.setFont("Noto", "normal");
  doc.setFontSize(12);
  doc.text(`${categoryLabel(categoryKey(entry))}${entry.final_score != null ? ` · Notă finală ${fmtScore(entry.final_score, 3)}` : ""}`, w / 2, 122, { align: "center" });
  doc.setFontSize(14);
  doc.text(c.name, w / 2, 140, { align: "center" });
  doc.setFontSize(11);
  doc.text([fmtDate(c.event_date ?? null), c.location].filter((x) => x && x !== "—").join(" · "), w / 2, 148, { align: "center" });
  const judges = p.seats.slice(0, 5);
  const cw = (w - 40) / Math.max(1, judges.length);
  for (let i = 0; i < judges.length; i++) {
    const j = judges[i];
    const x = 20 + i * cw;
    if (j.signature_svg) {
      const png = await svgToPng(j.signature_svg);
      if (png) doc.addImage(png, "PNG", x + cw / 2 - 20, 160, 40, 13);
    }
    doc.line(x + 6, 175, x + cw - 6, 175);
    doc.setFontSize(9);
    doc.text(j.judge_name ?? `Jurat ${j.seat_number}`, x + cw / 2, 180, { align: "center" });
  }
  doc.save(`diploma-${entry.start_number ?? ""}-${fileName(entry.entry_name)}.pdf`);
}
