"use client";

import { Copy, Download, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button, Modal } from "./ui";

const publicUrl = (slug: string) => `${window.location.origin}/e/${slug}`;

export function useQr(slug: string, width: number) {
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(`${publicUrl(slug)}?src=qr`, { width, margin: 1 }).then((d) => live && setImg(d));
    return () => {
      live = false;
    };
  }, [slug, width]);
  return img;
}

async function downloadPoster(slug: string, name: string) {
  const url = publicUrl(slug);
  const W = 1240, H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#0f172a";
  g.textAlign = "center";
  const fit = (text: string, size: number, y: number, weight = "700") => {
    let s = size;
    do g.font = `${weight} ${s}px system-ui, sans-serif`;
    while (g.measureText(text).width > W - 160 && (s -= 4) > 20);
    g.fillText(text, W / 2, y);
  };
  fit(name, 84, 250);
  fit("Rezultate live pe telefon", 56, 360, "500");
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, `${url}?src=qr`, { width: 900, margin: 1 });
  g.drawImage(qr, (W - 900) / 2, 440);
  fit("Scanează cu camera telefonului", 48, 1450, "500");
  fit(url.replace(/^https?:\/\//, ""), 44, 1540, "600");
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `qr-public-${slug}.png`;
  a.click();
}

export function PublicQrButton({ slug, name }: { slug: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} title="Cod QR pentru public" aria-label="Cod QR pentru public">
        <QrCode className="size-4" /> <span className="hidden sm:inline">QR public</span>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Cod QR pentru public" dismissable>
        {open && <QrBody slug={slug} name={name} copied={copied} setCopied={setCopied} />}
      </Modal>
    </>
  );
}

function QrBody({ slug, name, copied, setCopied }: { slug: string; name: string; copied: boolean; setCopied: (v: boolean) => void }) {
  const img = useQr(slug, 600);
  const url = publicUrl(slug);
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="text-sm text-slate-400">Spectatorii scanează codul și văd pe telefon programul, cine e pe scenă și rezultatele publicate. Pagina e vizibilă doar când competiția e „Live” sau „Încheiată”.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img ? <img src={img} alt="Cod QR pagina publică" className="w-64 max-w-full rounded-lg bg-white p-2 sm:w-72" /> : <div className="size-64 animate-pulse rounded-lg bg-white/10" />}
      <a href={url} target="_blank" rel="noreferrer" className="break-all font-mono text-sm text-cyan-300 hover:underline">{url}</a>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" onClick={() => downloadPoster(slug, name)}><Download className="size-4" /> Afiș A4 pentru printat</Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
        >
          <Copy className="size-4" /> {copied ? "Copiat" : "Copiază linkul"}
        </Button>
      </div>
    </div>
  );
}

/** QR mic pe ecranul TV, ca spectatorii să deschidă rezultatele pe telefon. */
export function ScreenQr({ slug }: { slug: string }) {
  const img = useQr(slug, 240);
  if (!img) return null;
  return (
    <div className="hidden shrink-0 items-center gap-3 rounded-2xl bg-white/[0.05] p-2 pr-4 ring-1 ring-white/10 lg:flex">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="Cod QR rezultate" className="size-20 rounded-lg bg-white p-1 xl:size-28" />
      <div className="text-left text-sm font-semibold leading-tight text-slate-300 xl:text-base">Rezultate<br />pe telefon</div>
    </div>
  );
}
