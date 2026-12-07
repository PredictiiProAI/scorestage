"use client";

import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { staffApi } from "@/lib/client/api";
import { Button, toast } from "../ui";

const MAX_SIDE = 512;

async function shrink(file: File): Promise<{ data: string; mimeType: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("Fișierul nu este o imagine validă."));
      i.src = url;
    });
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/webp", 0.9);
    if (!out.startsWith("data:image/webp")) out = canvas.toDataURL("image/png");
    const [head, data] = out.split(",");
    return { data, mimeType: head.slice(5, head.indexOf(";")) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function LogoField({ competitionId, value, onChange }: { competitionId?: string; value: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"up" | "rm" | null>(null);
  if (!competitionId) return <p className="text-xs text-slate-400">Salvează întâi competiția, apoi încarci logo-ul.</p>;
  const upload = async (file: File) => {
    setBusy("up");
    try {
      const r = await staffApi<{ logo_url: string }>("uploadLogo", { competitionId, ...(await shrink(file)) });
      onChange(r.logo_url);
      toast.success("Logo încărcat. Apare pe pagina publică și pe ecranul TV.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy("rm");
    try {
      await staffApi("removeLogo", { competitionId });
      onChange("");
      toast.success("Logo eliminat.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="flex items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="Logo" className="size-14 shrink-0 rounded-xl bg-white/90 object-contain p-1" />
      ) : (
        <span className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/20 text-[10px] text-slate-500">fără logo</span>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
      <Button size="sm" variant="secondary" loading={busy === "up"} onClick={() => input.current?.click()}><ImageUp className="size-4" /> {value ? "Schimbă" : "Încarcă logo"}</Button>
      {value && <Button size="sm" variant="ghost" loading={busy === "rm"} onClick={remove} aria-label="Elimină logo"><Trash2 className="size-4" /></Button>}
    </div>
  );
}
