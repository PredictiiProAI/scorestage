"use client";

import { Eraser, PenLine, Type } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button, Input, Segmented, cx } from "./ui";

const W = 600;
const H = 200;
const BASELINE = H - 45;

type SigFont = { upm: number; asc: number; desc: number; glyphs: Record<string, [number, string]> };
const STYLES = [
  { id: "great-vibes", label: "Clasic" },
  { id: "allura", label: "Elegant" },
  { id: "dancing-script", label: "Simplu" },
] as const;
type StyleId = (typeof STYLES)[number]["id"];
const fontCache = new Map<StyleId, Promise<SigFont>>();
const loadFont = (id: StyleId) => {
  let f = fontCache.get(id);
  if (!f) {
    f = fetch(`/signature-fonts/${id}.json`).then((r) => {
      if (!r.ok) throw new Error("font");
      return r.json() as Promise<SigFont>;
    });
    f.catch(() => fontCache.delete(id));
    fontCache.set(id, f);
  }
  return f;
};

/** Numele scris cu un font de mână, ca path-uri SVG (fără text, deci arată la fel peste tot). */
function typedGroup(font: SigFont, text: string, fill: string) {
  let x = 0;
  const parts: string[] = [];
  for (const ch of text) {
    const g = font.glyphs[ch] ?? font.glyphs[ch.normalize("NFD")[0]];
    if (!g) continue;
    if (g[1]) parts.push(`<path transform="translate(${x} 0)" d="${g[1]}"/>`);
    x += g[0];
  }
  if (!parts.length || x <= 0) return "";
  const k = Math.min((W - 60) / x, 150 / font.asc, 43 / -font.desc);
  const tx = (W - x * k) / 2;
  return `<g fill="${fill}" transform="translate(${tx.toFixed(1)} ${BASELINE}) scale(${k.toFixed(4)})">${parts.join("")}</g>`;
}
const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${inner}</svg>`;

/** Semnătură: desenată cu degetul / stylus sau tastată cu un font de mână; exportată ca SVG. */
export function SignaturePad({ onChange, name = "" }: { onChange: (svg: string) => void; name?: string }) {
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const drawn = useRef("");
  const typed = useRef("");
  const pick = (m: "draw" | "type") => {
    setMode(m);
    onChange(m === "draw" ? drawn.current : typed.current);
  };
  return (
    <div className="flex flex-col gap-2">
      <Segmented
        size="sm"
        value={mode}
        onChange={pick}
        options={[
          { value: "draw", label: <span className="inline-flex items-center gap-1.5"><PenLine className="size-3.5" /> Desenează</span> },
          { value: "type", label: <span className="inline-flex items-center gap-1.5"><Type className="size-3.5" /> Tastează</span> },
        ]}
      />
      <div className={cx(mode !== "draw" && "hidden")}>
        <DrawPad onChange={(svg) => { drawn.current = svg; onChange(svg); }} />
      </div>
      {mode === "type" && <TypePad name={name} onChange={(svg) => { typed.current = svg; onChange(svg); }} />}
    </div>
  );
}

function TypePad({ name, onChange }: { name: string; onChange: (svg: string) => void }) {
  const [own, setOwn] = useState<string | null>(null);
  const [style, setStyle] = useState<StyleId>("great-vibes");
  const [fonts, setFonts] = useState<Partial<Record<StyleId, SigFont>>>({});
  const [failed, setFailed] = useState(false);
  const text = (own ?? name).trim();
  const font = fonts[style];
  const emit = useEffectEvent((svg: string) => onChange(svg));

  useEffect(() => {
    let alive = true;
    for (const s of STYLES) {
      loadFont(s.id).then(
        (f) => alive && setFonts((p) => ({ ...p, [s.id]: f })),
        () => alive && setFailed(true),
      );
    }
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!font) return;
    const g = typedGroup(font, text, "#111827");
    emit(g ? wrap(g) : "");
  }, [font, text]);

  const preview = font ? typedGroup(font, text, "#f8fafc") : "";
  return (
    <div className="flex flex-col gap-2">
      <Input value={own ?? name} onChange={(e) => setOwn(e.target.value)} placeholder="Numele tău" aria-label="Numele pentru semnătură" maxLength={60} autoComplete="name" />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Semnătura tastată" className="h-40 w-full rounded-xl border border-white/15" style={{ backgroundColor: "#0f172a" }}>
        <line x1={30} x2={W - 30} y1={BASELINE} y2={BASELINE} stroke="#475569" strokeWidth={2} strokeDasharray="8 8" />
        {preview ? (
          <g dangerouslySetInnerHTML={{ __html: preview }} />
        ) : (
          <text x={W / 2} y={H / 2 - 10} textAnchor="middle" fill="#64748b" fontSize={26} fontFamily="sans-serif">
            {failed ? "Fontul nu s-a încărcat. Încearcă Desenează." : !font ? "Se încarcă…" : "Scrie-ți numele mai sus"}
          </text>
        )}
      </svg>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Stilul semnăturii">
        {STYLES.map((s) => {
          const f = fonts[s.id];
          const g = f ? typedGroup(f, text || "Semnătură", "currentColor") : "";
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={style === s.id}
              onClick={() => setStyle(s.id)}
              className={cx(
                "flex flex-col items-center gap-0.5 rounded-xl border px-1 pb-1 pt-0.5 text-slate-200 transition active:scale-[0.98]",
                style === s.id ? "border-[var(--accent)] bg-[var(--accent)]/15 ring-1 ring-[var(--accent)]" : "border-white/10 bg-black/20 hover:bg-white/[0.06]",
              )}
            >
              <svg viewBox={`0 40 ${W} ${H - 40}`} className="h-9 w-full" aria-hidden dangerouslySetInnerHTML={{ __html: g }} />
              <span className="text-[11px] text-slate-400">{s.label}</span>
            </button>
          );
        })}
      </div>
      <span className="text-xs text-slate-500">{preview ? "Semnătura apare pe diplome" : "Opțional"}</span>
    </div>
  );
}

function DrawPad({ onChange }: { onChange: (svg: string) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const list = useRef<string[]>([]);
  const drawing = useRef<string | null>(null);
  const [paths, setPaths] = useState<string[]>([]);

  const point = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * W).toFixed(1)} ${(((e.clientY - r.top) / r.height) * H).toFixed(1)}`;
  };
  const sync = () => setPaths(drawing.current ? [...list.current, drawing.current] : [...list.current]);
  const emit = () =>
    onChange(
      list.current.length
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><g fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${list.current
            .map((d) => `<path d="${d}"/>`)
            .join("")}</g></svg>`
        : "",
    );
  const end = () => {
    if (!drawing.current) return;
    list.current = [...list.current, drawing.current];
    drawing.current = null;
    sync();
    emit();
  };
  const clear = () => {
    list.current = [];
    drawing.current = null;
    sync();
    emit();
  };

  return (
    <div className="flex flex-col gap-2">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Chenar pentru semnătură"
        className="h-40 w-full cursor-crosshair touch-none select-none rounded-xl border border-white/15 bg-slate-900 [color-scheme:dark]"
        style={{ backgroundColor: "#0f172a" }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          drawing.current = `M${point(e)} l0.1 0`;
          sync();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          e.preventDefault();
          drawing.current += ` L${point(e)}`;
          sync();
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        <line x1={30} x2={W - 30} y1={H - 45} y2={H - 45} stroke="#475569" strokeWidth={2} strokeDasharray="8 8" />
        {!paths.length && (
          <text x={W / 2} y={H / 2 - 10} textAnchor="middle" fill="#64748b" fontSize={26} fontFamily="sans-serif">
            Semnează aici cu degetul
          </text>
        )}
        <g fill="none" stroke="#f8fafc" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </svg>
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{paths.length ? "Semnătura apare pe diplome" : "Opțional"}</span>
        <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={!paths.length}>
          <Eraser className="size-4" /> Șterge
        </Button>
      </div>
    </div>
  );
}
