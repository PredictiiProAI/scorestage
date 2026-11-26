"use client";

import { Eraser } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "./ui";

/** Semnătură desenată cu degetul / stylus, exportată ca SVG (path-uri). */
export function SignaturePad({ onChange }: { onChange: (svg: string) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const drawing = useRef<string | null>(null);
  const W = 600;
  const H = 200;

  const point = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * W).toFixed(1)} ${(((e.clientY - r.top) / r.height) * H).toFixed(1)}`;
  };
  const emit = (list: string[]) =>
    onChange(
      list.length
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><g fill="none" stroke="#111827" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${list
            .map((d) => `<path d="${d}"/>`)
            .join("")}</g></svg>`
        : "",
    );

  return (
    <div className="flex flex-col gap-2">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="h-36 w-full touch-none rounded-lg border border-slate-600 bg-white"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          drawing.current = `M${point(e)}`;
          setPaths((p) => [...p, drawing.current!]);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          drawing.current += ` L${point(e)}`;
          setPaths((p) => [...p.slice(0, -1), drawing.current!]);
        }}
        onPointerUp={() => {
          drawing.current = null;
          setPaths((p) => {
            emit(p);
            return p;
          });
        }}
      >
        <g fill="none" stroke="#111827" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </svg>
      <div className="flex justify-between text-xs text-slate-500">
        <span>Semnează în chenar (opțional)</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => { setPaths([]); emit([]); }}>
          <Eraser className="size-4" /> Șterge
        </Button>
      </div>
    </div>
  );
}
