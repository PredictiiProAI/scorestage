"use client";

import { Eraser } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "./ui";

const W = 600;
const H = 200;

/** Semnătură desenată cu degetul / stylus, exportată ca SVG (path-uri). */
export function SignaturePad({ onChange }: { onChange: (svg: string) => void }) {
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
