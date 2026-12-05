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
  await drawScoresheet(doc, p);
  doc.save(`fisa-${p.entry.start_number ?? ""}-${fileName(p.entry.entry_name)}.pdf`);
}

/** Un singur PDF cu fișele de notare, fiecare pornind pe o pagină nouă. */
export async function downloadScoresheets(list: PdfInput[], name: string, onProgress?: (done: number, total: number) => void) {
  const doc = await newDoc("p");
  for (let i = 0; i < list.length; i++) {
    if (i > 0) doc.addPage("a4", "p");
    await drawScoresheet(doc, list[i]);
    onProgress?.(i + 1, list.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  doc.save(`fise-${fileName(name)}.pdf`);
}

async function drawScoresheet(doc: JsPDF, p: PdfInput) {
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
}

type Tier = "gold" | "silver" | "bronze" | "accent";

type RGB = [number, number, number];
const METAL: Record<Exclude<Tier, "accent">, { stops: string[]; ink: RGB; deep: string; label: RGB }> = {
  gold: { stops: ["#6f4a0c", "#b8862a", "#f6df8c", "#d2a43a", "#8a6014", "#f0d27a", "#a77a22"], ink: [122, 84, 16], deep: "#5a3c08", label: [64, 40, 4] },
  silver: { stops: ["#4f5663", "#9aa2ae", "#f5f7fa", "#b9c0ca", "#666e7b", "#e4e8ee", "#8a929e"], ink: [74, 82, 96], deep: "#3c424d", label: [36, 42, 52] },
  bronze: { stops: ["#5a2f12", "#a5622b", "#f2bf90", "#b97436", "#6d3a17", "#e0a370", "#94562a"], ink: [120, 64, 28], deep: "#4a260e", label: [60, 28, 8] },
};

const mix = (a: [number, number, number], b: [number, number, number], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

function palette(tier: Tier, accent: [number, number, number]) {
  if (tier !== "accent") return METAL[tier];
  const k: [number, number, number] = [0, 0, 0];
  const w: [number, number, number] = [255, 255, 255];
  return {
    stops: [mix(accent, k, 0.45), mix(accent, k, 0.1), mix(accent, w, 0.55), `rgb(${accent.join(",")})`, mix(accent, k, 0.35), mix(accent, w, 0.35), mix(accent, k, 0.2)],
    ink: accent.map((v) => Math.round(v * 0.7)) as [number, number, number],
    deep: mix(accent, k, 0.55),
    label: accent.map((v) => Math.round(v * 0.32)) as RGB,
  };
}

const labelPlace = (label: string | null) => {
  const m = /^\s*locul\s+(iii|ii|i|[1-3])\b/i.exec(label ?? "");
  return m ? ({ i: 1, ii: 2, iii: 3 } as Record<string, number>)[m[1].toLowerCase()] ?? Number(m[1]) : null;
};

function tierOf(place: number | null, label: string | null, award?: string): Tier {
  const l = (label ?? "").toLowerCase();
  if (award) return "gold";
  place ??= labelPlace(label);
  if (place === 1 || /aur|gold|platin|mare premiu|grand/.test(l)) return "gold";
  if (place === 2 || /argint|silver/.test(l)) return "silver";
  if (place === 3 || /bronz|bronze/.test(l)) return "bronze";
  return "accent";
}

let canvasFont: Promise<string> | null = null;
function loadCanvasFont() {
  canvasFont ??= (async () => {
    try {
      const f = new FontFace("SSDiploma", "url(/fonts/NotoSans-Bold.ttf)", { weight: "700" });
      document.fonts.add(await f.load());
      return "SSDiploma";
    } catch {
      return "sans-serif";
    }
  })();
  return canvasFont;
}

interface Art {
  W: number;
  H: number;
  tier: Tier;
  accent: [number, number, number];
  ribbon: { cy: number; w: number; h: number };
  seal: { cx: number; cy: number; r: number; small: string; big: string };
  title: { cy: number; size: number };
}

/** Fundalul diplomei (hârtie, ghilloșe, ramă metalică, titlu, panglică și sigiliu) desenat pe canvas, în mm. */
async function diplomaArt(a: Art) {
  const S = 8;
  const font = await loadCanvasFont();
  const cv = document.createElement("canvas");
  cv.width = a.W * S;
  cv.height = a.H * S;
  const g = cv.getContext("2d")!;
  g.scale(S, S);
  const pal = palette(a.tier, a.accent);
  const acc = `rgb(${a.accent.join(",")})`;
  const metal = (x0: number, y0: number, x1: number, y1: number) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    pal.stops.forEach((c, i) => gr.addColorStop(i / (pal.stops.length - 1), c));
    return gr;
  };
  const { W, H } = a;

  // Hârtie
  const paper = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
  paper.addColorStop(0, "#fffdf8");
  paper.addColorStop(0.7, "#f8f3e7");
  paper.addColorStop(1, "#ece3cf");
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H * 0.42, 5, W / 2, H * 0.42, W * 0.45);
  glow.addColorStop(0, `rgba(${a.accent.join(",")},0.10)`);
  glow.addColorStop(1, `rgba(${a.accent.join(",")},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(120,100,60,${0.025 + rnd() * 0.04})`;
    g.fillRect(rnd() * W, rnd() * H, 0.18, 0.18);
  }

  // Rozetă ghilloșe centrală
  g.save();
  g.translate(W / 2, H * 0.5);
  g.lineWidth = 0.12;
  const rings = [
    [62, 9, 14, 0.08],
    [46, 12, 11, 0.06],
    [30, 7, 8, 0.045],
  ];
  for (const [R, r, d, alpha] of rings) {
    g.strokeStyle = `rgba(${a.accent.join(",")},${alpha})`;
    g.beginPath();
    for (let t = 0; t <= Math.PI * 2 * r; t += 0.02) {
      const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
      const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
      if (t === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();

  // Benzi ondulate sus/jos
  for (const [y0, dir] of [[22, 1], [H - 22, -1]] as const) {
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = `rgba(${a.accent.join(",")},${0.05 + (k % 2) * 0.03})`;
      g.lineWidth = 0.15;
      g.beginPath();
      for (let x = 18; x <= W - 18; x += 0.6) {
        const y = y0 + dir * (k * 0.9 + Math.sin(x / 6 + k * 0.7) * 1.6 + Math.sin(x / 17) * 1.2);
        if (x === 18) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }

  // Ramă
  g.lineJoin = "miter";
  g.strokeStyle = metal(0, 0, W, H);
  g.lineWidth = 3.2;
  g.strokeRect(9, 9, W - 18, H - 18);
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 0.25;
  g.strokeRect(8.1, 8.1, W - 16.2, H - 16.2);
  g.strokeStyle = metal(W, 0, 0, H);
  g.lineWidth = 0.7;
  g.strokeRect(13.2, 13.2, W - 26.4, H - 26.4);
  g.strokeStyle = acc;
  g.globalAlpha = 0.5;
  g.lineWidth = 0.2;
  g.strokeRect(14.6, 14.6, W - 29.2, H - 29.2);
  g.globalAlpha = 1;

  // Ornamente de colț
  const corner = (cx: number, cy: number, sx: number, sy: number) => {
    g.save();
    g.translate(cx, cy);
    g.scale(sx, sy);
    g.fillStyle = metal(-10, -10, 10, 10);
    g.strokeStyle = metal(0, 0, 22, 22);
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(0, 4.5);
    g.lineTo(4.5, 0);
    g.lineTo(9, 4.5);
    g.lineTo(4.5, 9);
    g.closePath();
    g.fill();
    for (const r of [12, 16]) {
      g.beginPath();
      g.arc(0, 0, r, 0.08, Math.PI / 2 - 0.08);
      g.stroke();
    }
    g.lineWidth = 0.35;
    g.beginPath();
    g.moveTo(11, 2);
    g.quadraticCurveTo(26, 2, 30, 7);
    g.moveTo(2, 11);
    g.quadraticCurveTo(2, 26, 7, 30);
    g.stroke();
    g.beginPath();
    g.arc(4.5, 4.5, 1.1, 0, Math.PI * 2);
    g.fillStyle = "#fffdf6";
    g.fill();
    g.restore();
  };
  corner(15.5, 15.5, 1, 1);
  corner(W - 15.5, 15.5, -1, 1);
  corner(15.5, H - 15.5, 1, -1);
  corner(W - 15.5, H - 15.5, -1, -1);

  // Titlu metalic
  g.save();
  g.font = `700 ${a.title.size}px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${a.title.size * 0.12}px`;
  const tw = g.measureText("DIPLOMĂ").width;
  g.shadowColor = "rgba(40,25,0,0.28)";
  g.shadowBlur = 2.2;
  g.shadowOffsetY = 0.7;
  g.fillStyle = metal(W / 2 - tw / 2, a.title.cy - a.title.size / 2, W / 2 + tw / 2, a.title.cy + a.title.size / 2);
  g.fillText("DIPLOMĂ", W / 2, a.title.cy);
  g.shadowColor = "transparent";
  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.lineWidth = 0.15;
  g.strokeText("DIPLOMĂ", W / 2, a.title.cy - 0.15);
  g.restore();

  // Separator
  const sy = a.title.cy + a.title.size * 0.62;
  for (const dir of [-1, 1]) {
    const lg = g.createLinearGradient(W / 2, 0, W / 2 + dir * 48, 0);
    lg.addColorStop(0, pal.stops[1]);
    lg.addColorStop(1, "rgba(0,0,0,0)");
    g.strokeStyle = lg;
    g.lineWidth = 0.45;
    g.beginPath();
    g.moveTo(W / 2 + dir * 5, sy);
    g.lineTo(W / 2 + dir * 48, sy);
    g.stroke();
  }
  g.fillStyle = metal(W / 2 - 3, sy - 3, W / 2 + 3, sy + 3);
  g.beginPath();
  g.moveTo(W / 2, sy - 2.4);
  g.lineTo(W / 2 + 2.4, sy);
  g.lineTo(W / 2, sy + 2.4);
  g.lineTo(W / 2 - 2.4, sy);
  g.closePath();
  g.fill();

  // Panglica pentru realizare
  const { cy, w: rw, h: rh } = a.ribbon;
  const x0 = W / 2 - rw / 2;
  const x1 = W / 2 + rw / 2;
  g.fillStyle = pal.deep;
  for (const [xa, xb] of [[x0 - 10, x0 + 2], [x1 + 10, x1 - 2]] as const) {
    g.beginPath();
    g.moveTo(xa, cy - rh / 2 + 2.2);
    g.lineTo(xb, cy - rh / 2 + 2.2);
    g.lineTo(xb, cy + rh / 2 + 2.2);
    g.lineTo(xa, cy + rh / 2 + 2.2);
    g.lineTo(xa + (xb > xa ? 4 : -4), cy + 2.2);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "rgba(0,0,0,0.35)";
  for (const [xa, xb] of [[x0, x0 + 2], [x1, x1 - 2]] as const) {
    g.beginPath();
    g.moveTo(xa, cy + rh / 2);
    g.lineTo(xb, cy + rh / 2 + 2.2);
    g.lineTo(xb, cy + rh / 2);
    g.closePath();
    g.fill();
  }
  g.save();
  g.shadowColor = "rgba(0,0,0,0.25)";
  g.shadowBlur = 2;
  g.shadowOffsetY = 0.8;
  g.fillStyle = metal(x0, cy - rh / 2, x1, cy + rh / 2);
  g.fillRect(x0, cy - rh / 2, rw, rh);
  g.restore();
  const sheen = g.createLinearGradient(0, cy - rh / 2, 0, cy + rh / 2);
  sheen.addColorStop(0, "rgba(255,255,255,0.35)");
  sheen.addColorStop(0.45, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.18)");
  g.fillStyle = sheen;
  g.fillRect(x0, cy - rh / 2, rw, rh);
  g.strokeStyle = "rgba(255,255,255,0.5)";
  g.lineWidth = 0.2;
  g.setLineDash([0.8, 0.6]);
  g.strokeRect(x0 + 1.2, cy - rh / 2 + 1.2, rw - 2.4, rh - 2.4);
  g.setLineDash([]);

  // Sigiliu cu panglici
  const { cx: scx, cy: scy, r } = a.seal;
  for (const dir of [-1, 1]) {
    g.save();
    g.translate(scx + dir * r * 0.35, scy + r * 0.4);
    g.rotate(dir * 0.32);
    g.fillStyle = metal(-4, 0, 4, r * 1.6);
    g.beginPath();
    g.moveTo(-4.2, 0);
    g.lineTo(4.2, 0);
    g.lineTo(4.2, r * 1.55);
    g.lineTo(0, r * 1.3);
    g.lineTo(-4.2, r * 1.55);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(-4.2, 0, 1.4, r * 1.45);
    g.restore();
  }
  g.save();
  g.shadowColor = "rgba(40,25,0,0.35)";
  g.shadowBlur = 3;
  g.shadowOffsetY = 1;
  g.fillStyle = metal(scx - r, scy - r, scx + r, scy + r);
  g.beginPath();
  const pts = 36;
  for (let i = 0; i <= pts * 2; i++) {
    const ang = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.9 : r;
    const x = scx + Math.cos(ang) * rr;
    const y = scy + Math.sin(ang) * rr;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.restore();
  const disc = g.createRadialGradient(scx - r * 0.3, scy - r * 0.35, 1, scx, scy, r * 0.8);
  disc.addColorStop(0, pal.stops[2]);
  disc.addColorStop(0.55, pal.stops[3]);
  disc.addColorStop(1, pal.stops[4]);
  g.fillStyle = disc;
  g.beginPath();
  g.arc(scx, scy, r * 0.76, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = pal.deep;
  g.lineWidth = 0.35;
  g.beginPath();
  g.arc(scx, scy, r * 0.7, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([0.5, 0.5]);
  g.beginPath();
  g.arc(scx, scy, r * 0.64, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = pal.deep;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 ${r * 0.2}px ${font}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r * 0.03}px`;
  g.fillText(a.seal.small, scx, scy - r * 0.33);
  let big = r * 0.62;
  g.font = `700 ${big}px ${font}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
  while (g.measureText(a.seal.big).width > r * 1.05 && big > 3) {
    big -= 0.5;
    g.font = `700 ${big}px ${font}`;
  }
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.fillText(a.seal.big, scx, scy + r * 0.13 + 0.25);
  g.fillStyle = pal.deep;
  g.fillText(a.seal.big, scx, scy + r * 0.13);
  for (const dx of [-1, 0, 1]) {
    const sx = scx + dx * r * 0.2;
    const syy = scy + r * 0.5 - Math.abs(dx) * r * 0.03;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? 0.45 : 1.05;
      g.lineTo(sx + Math.cos(ang) * rr, syy + Math.sin(ang) * rr);
    }
    g.closePath();
    g.fill();
  }

  return { img: cv.toDataURL("image/jpeg", 0.9), pal };
}

export type CertificateInput = PdfInput & { awardName?: string };

/** La clasarea pe praguri, diploma arată calificativul (ex. „Locul II”), nu poziția din clasament. */
export const diplomaRank = (c: Pick<Partial<Competition>, "placement_mode">, e: Entry) =>
  c.placement_mode === "thresholds" && e.placement_label
    ? { place: null, label: e.placement_label }
    : { place: e.computed_place ?? null, label: e.placement_label ?? null };
type ImageCache = Map<string, Promise<unknown>>;

const cached = <T,>(cache: ImageCache | undefined, key: string, make: () => Promise<T>): Promise<T> => {
  if (!cache) return make();
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as Promise<T>;
};

export async function downloadCertificate(p: CertificateInput) {
  const doc = await newDoc("l");
  await drawCertificate(doc, p);
  doc.save(`diploma-${p.entry.start_number ?? ""}-${fileName(p.entry.entry_name)}.pdf`);
}

/** Un singur PDF cu câte o diplomă pe pagină, pentru printare. */
export async function downloadCertificates(list: CertificateInput[], name: string, onProgress?: (done: number, total: number) => void) {
  const doc = await newDoc("l");
  const cache: ImageCache = new Map();
  for (let i = 0; i < list.length; i++) {
    if (i > 0) doc.addPage("a4", "l");
    await drawCertificate(doc, list[i], cache);
    onProgress?.(i + 1, list.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  doc.save(`diplome-${fileName(name)}.pdf`);
}

/** Pachetul unui club: pentru fiecare dans diploma, urmată de fișa tehnică; la final diplomele premiilor speciale. */
export async function downloadClubPack(list: CertificateInput[], name: string, onProgress?: (done: number, total: number) => void) {
  const doc = await newDoc("l");
  const cache: ImageCache = new Map();
  const ordered = [...list.filter((x) => !x.awardName), ...list.filter((x) => x.awardName)];
  for (let i = 0; i < ordered.length; i++) {
    const p = ordered[i];
    if (i > 0) doc.addPage("a4", "l");
    await drawCertificate(doc, p, cache);
    if (!p.awardName) {
      doc.addPage("a4", "p");
      await drawScoresheet(doc, p);
    }
    onProgress?.(i + 1, ordered.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  doc.save(`pachet-${fileName(name)}.pdf`);
}

async function drawCertificate(doc: JsPDF, p: CertificateInput, cache?: ImageCache) {
  const { entry, competition: c } = p;
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const accent = hexRgb(c.accent_color ?? undefined);
  const tier = tierOf(p.place, p.label, p.awardName);
  const achievement = p.awardName ? p.awardName : [p.place ? `Locul ${p.place}` : null, p.label].filter(Boolean).join(" — ") || "Diplomă de participare";

  doc.setFont("Noto", "bold");
  let achSize = 17;
  doc.setFontSize(achSize);
  while (doc.getTextWidth(achievement) > 170 && achSize > 10) doc.setFontSize(--achSize);
  const ribbonW = Math.max(70, doc.getTextWidth(achievement) + 26);

  const roman = !p.place && labelPlace(p.label) ? /^\s*locul\s+(\S+)/i.exec(p.label!)![1].toUpperCase() : null;
  const sealBig = p.awardName ? "★" : p.place ? String(p.place) : roman ?? (p.label && p.label.length <= 7 ? p.label.toUpperCase() : "★");
  const sealSmall = p.awardName ? "PREMIU" : p.place || roman ? "LOCUL" : p.label ? "DISTINCȚIE" : "PARTICIPARE";
  const artKey = JSON.stringify(["art", tier, accent, ribbonW, sealSmall, sealBig]);
  const art = await cached(cache, artKey, () =>
    diplomaArt({
      W,
      H,
      tier,
      accent,
      title: { cy: 50, size: 24 },
      ribbon: { cy: 121, w: ribbonW, h: 12 },
      seal: { cx: W / 2, cy: 160, r: 15.5, small: sealSmall, big: sealBig },
    }),
  );
  doc.addImage(art.img, "JPEG", 0, 0, W, H, artKey);

  const ink = art.pal.ink;
  const dark: [number, number, number] = [26, 28, 48];
  const muted: [number, number, number] = [98, 100, 120];
  const spaced = (t: string) => t.toUpperCase().split("").join("\u2009");

  doc.setTextColor(...ink);
  doc.setFont("Noto", "bold");
  doc.setFontSize(11);
  doc.text(doc.splitTextToSize(spaced(c.name), W - 70)[0], W / 2, 27, { align: "center" });
  const when = [fmtDate(c.event_date ?? null), c.location].filter((x) => x && x !== "—").join("  ·  ");
  if (when) {
    doc.setFont("Noto", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text(when, W / 2, 33, { align: "center" });
  }

  doc.setFont("Noto", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...muted);
  doc.text("Se acordă cu deosebită apreciere", W / 2, 75, { align: "center" });

  doc.setFont("Noto", "bold");
  doc.setTextColor(...dark);
  let nameSize = 34;
  doc.setFontSize(nameSize);
  while (doc.getTextWidth(entry.entry_name) > W - 80 && nameSize > 20) doc.setFontSize(--nameSize);
  const nameLines = doc.splitTextToSize(entry.entry_name, W - 80).slice(0, 2);
  const nameY = nameLines.length > 1 ? 86 : 92;
  doc.text(nameLines, W / 2, nameY, { align: "center", lineHeightFactor: 1.05 });

  const showMembers = entry.participants.length > 1 || (entry.participants[0] && entry.participants[0] !== entry.entry_name);
  const subLines = [
    showMembers ? entry.participants.join(", ") : null,
    [entry.club_name, entry.coach_name ? `Antrenor: ${entry.coach_name}` : null].filter(Boolean).join("  ·  ") || null,
  ].filter((l): l is string => !!l);
  if (subLines.length) {
    doc.setFont("Noto", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...muted);
    subLines.forEach((l, i) => doc.text(doc.splitTextToSize(l, W - 90)[0], W / 2, (subLines.length > 1 ? 101 : 104) + i * 5.5, { align: "center" }));
  }

  doc.setFont("Noto", "bold");
  doc.setFontSize(achSize);
  doc.setTextColor(...art.pal.label);
  doc.text(achievement, W / 2, 121, { align: "center", baseline: "middle" });

  doc.setFont("Noto", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...muted);
  doc.text(`${categoryLabel(categoryKey(entry))}${entry.final_score != null ? `   ·   Notă finală ${fmtScore(entry.final_score, 3)}` : ""}`, W / 2, 136, { align: "center" });

  const judges = [...p.seats].sort((a, b) => a.seat_number - b.seat_number).slice(0, 6);
  const left = judges.slice(0, Math.ceil(judges.length / 2));
  const right = judges.slice(left.length);
  const slot = async (j: PublicSeat, x: number, cw: number) => {
    if (j.signature_svg) {
      const svg = j.signature_svg;
      const png = await cached(cache, `sig:${j.id}`, () => svgToPng(svg));
      if (png) doc.addImage(png, "PNG", x + cw / 2 - 18, 158, 36, 12, `sig:${j.id}`);
    }
    doc.setDrawColor(...ink);
    doc.setLineWidth(0.3);
    doc.line(x + 4, 171, x + cw - 4, 171);
    doc.setFont("Noto", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...dark);
    doc.text(doc.splitTextToSize(j.judge_name ?? `Jurat ${j.seat_number}`, cw - 6)[0], x + cw / 2, 176, { align: "center" });
    doc.setFont("Noto", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(doc.splitTextToSize(j.judge_title || `Membru juriu · Loc ${j.seat_number}`, cw - 6)[0], x + cw / 2, 180.5, { align: "center" });
  };
  const zoneL = [26, W / 2 - 24] as const;
  const zoneR = [W / 2 + 24, W - 26] as const;
  for (const [list, [a, b]] of [[left, zoneL], [right, zoneR]] as const) {
    const cw = Math.min(58, (b - a) / Math.max(1, list.length));
    const start = (a + b) / 2 - (cw * list.length) / 2;
    for (let i = 0; i < list.length; i++) await slot(list[i], start + i * cw, cw);
  }

  doc.setFont("Noto", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(150, 145, 130);
  doc.text(`ScoreStage · ${window.location.host}`, W / 2, H - 16.5, { align: "center" });
}

/** Fișe goale pe hârtie, câte una pentru fiecare jurat, în ordinea de intrare — rezervă dacă platforma nu merge. */
export async function downloadPaperSheets(c: PdfInput["competition"], criteria: Criterion[], seats: PublicSeat[], entries: Entry[]) {
  const doc = await newDoc("l");
  const list = [...entries].sort((a, b) => a.run_order - b.run_order);
  const crit = [...criteria].sort((a, b) => a.sort_order - b.sort_order);
  const W = doc.internal.pageSize.getWidth();
  const x0 = 10;
  const tw = W - 20;
  const nrW = 14;
  const valW = 21;
  const nameW = tw - nrW - valW * (crit.length + 2);
  const rowH = 9.5;
  const perPage = 16;
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const sorted = [...seats].sort((a, b) => a.seat_number - b.seat_number);
  sorted.forEach((s, si) => {
    for (let pi = 0; pi < pages; pi++) {
      if (si > 0 || pi > 0) doc.addPage("a4", "l");
      header(doc, c, `Fișă de jurizare pe hârtie · Jurat ${s.seat_number}${s.judge_name ? `: ${s.judge_name}` : ""} · pagina ${pi + 1}/${pages}`);
      let y = 32;
      doc.setFillColor(235, 235, 240);
      doc.rect(x0, y, tw, 11, "F");
      doc.setFont("Noto", "bold");
      doc.setFontSize(8.5);
      doc.text("Nr.", x0 + nrW / 2, y + 6.5, { align: "center" });
      doc.text("Dans · categorie", x0 + nrW + 2, y + 6.5);
      const cols = [...crit.map((cr) => [cr.short_name || cr.name, `${fmtScore(cr.min_score)}–${fmtScore(cr.max_score)}`]), ["Penalizări", ""], ["Total", ""]];
      cols.forEach(([t, r], i) => {
        const cx = x0 + nrW + nameW + valW * i + valW / 2;
        let fs = 8.5;
        doc.setFontSize(fs);
        while (doc.getTextWidth(t) > valW - 2 && fs > 6.5) doc.setFontSize((fs -= 0.5));
        doc.text(doc.splitTextToSize(t, valW - 2)[0], cx, y + (r ? 4.5 : 6.5), { align: "center" });
        doc.setFontSize(8.5);
        if (r) {
          doc.setFont("Noto", "normal");
          doc.text(r, cx, y + 9.3, { align: "center" });
          doc.setFont("Noto", "bold");
        }
      });
      y += 11;
      doc.setDrawColor(170, 170, 180);
      for (const e of list.slice(pi * perPage, (pi + 1) * perPage)) {
        doc.rect(x0, y, tw, rowH);
        doc.setFont("Noto", "bold");
        doc.setFontSize(10);
        doc.text(String(e.start_number ?? "—"), x0 + nrW / 2, y + 6, { align: "center" });
        doc.setFontSize(8.5);
        doc.text(doc.splitTextToSize(e.entry_name, nameW - 4)[0], x0 + nrW + 2, y + 4);
        doc.setFont("Noto", "normal");
        doc.setFontSize(7.5);
        doc.text(doc.splitTextToSize([categoryLabel(categoryKey(e)), e.club_name].filter(Boolean).join(" · "), nameW - 4)[0], x0 + nrW + 2, y + 8);
        for (let i = 0; i <= cols.length; i++) {
          const lx = x0 + nrW + nameW + valW * i;
          doc.line(lx, y, lx, y + rowH);
        }
        doc.line(x0 + nrW, y, x0 + nrW, y + rowH);
        y += rowH;
      }
      doc.setFontSize(9);
      doc.setTextColor(90, 90, 100);
      doc.text("Notează fiecare criteriu în limitele indicate. Masa tehnică introduce notele în platformă cu „Rezervă” (notă de rezervă).", x0, 200);
      doc.setTextColor(20, 20, 20);
      doc.line(W - 80, 196, W - 10, 196);
      doc.text(`Semnătura juratului ${s.seat_number}`, W - 45, 201, { align: "center" });
    }
  });
  doc.save(`fise-hartie-${fileName(c.name)}${seats.length === 1 ? `-jurat-${seats[0].seat_number}` : ""}.pdf`);
}
