"use client";

import { Check, Copy, KeyRound, MessageCircle, PlayCircle, QrCode, RotateCcw, Trash2, X } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { SEAT_STATUS_LABEL } from "@/lib/labels";
import type { CompetitionBundle } from "@/lib/types";
import { Badge, Button, Card, Modal, confirmDialog, toast } from "../ui";

export const isOnline = (iso: string | null) => !!iso && Date.now() - new Date(iso).getTime() < 75_000;

export function SeatsPanel({ bundle, run, busy, showPins }: { bundle: CompetitionBundle; run: (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>; busy: string | null; showPins?: boolean }) {
  const [qr, setQr] = useState<{ seat: number; url: string; img: string; pin?: string } | null>(null);
  const code = bundle.competition.judge_join_code ?? "";
  const linkFor = (seat: number) => `${window.location.origin}/judge?code=${encodeURIComponent(code)}&seat=${seat}`;
  const demoLink = () => `${window.location.origin}/demo/juriu`;
  const messageFor = (seat: number, pin?: string) => `${bundle.competition.name} · Juriu, locul ${seat}\nDeschide linkul pe tabletă sau telefon:\n${linkFor(seat)}${pin ? `\nPIN: ${pin}` : ""}\nDemo video, cum se jurizează: ${demoLink()}`;
  const demoMessage = () => `${bundle.competition.name} · Demo video pentru jurați\nCum intri pe loc, notezi și corectezi notele:\n${demoLink()}`;
  const copyDemo = async () => {
    try {
      await navigator.clipboard.writeText(demoMessage());
      toast.success("Copiat: linkul demo pentru jurați");
    } catch {
      toast.error(`Copierea nu a mers. Linkul este ${demoLink()}`);
    }
  };
  const copy = async (seat: number, pin?: string) => {
    try {
      await navigator.clipboard.writeText(messageFor(seat, pin));
      toast.success(`Copiat: link și PIN pentru locul ${seat}`);
    } catch {
      toast.error("Copierea nu a mers. Deschide codul QR și copiază linkul de acolo.");
    }
  };
  const openQr = async (seat: number, pin?: string) => {
    const url = linkFor(seat);
    setQr({ seat, pin, url, img: await QRCode.toDataURL(url, { width: 360, margin: 1 }) });
  };
  return (
    <Card
      title="Locuri juriu"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-400">Cod juriu: <b className="font-mono text-slate-100">{code}</b></span>
          <Button size="sm" variant="secondary" onClick={copyDemo} title="Copiază linkul către video-ul demo"><PlayCircle className="size-4" /> Link demo jurați</Button>
          <a href={`https://wa.me/?text=${encodeURIComponent(demoMessage())}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary" title="Trimite demo-ul pe WhatsApp"><MessageCircle className="size-4 text-emerald-400" /> Demo pe WhatsApp</Button></a>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-slate-400">
            <tr>
              <th className="py-1">Loc</th>
              <th>PIN</th>
              <th>Jurat</th>
              <th>Status</th>
              <th>Conexiune</th>
              <th className="text-right">Acțiuni</th>
            </tr>
          </thead>
          <tbody>
            {bundle.seats.map((s) => (
              <tr key={s.id} className="border-t border-white/[0.07]">
                <td className="py-2 font-semibold">{s.seat_number}</td>
                <td><span className="rounded-lg bg-white/[0.07] px-2 py-1 font-mono text-base font-bold tracking-[0.2em] text-white">{s.seat_pin ?? "—"}</span></td>
                <td>
                  {s.judge_name ?? <span className="text-slate-500">—</span>}
                  {s.judge_title && <div className="text-xs text-slate-400">{s.judge_title}</div>}
                </td>
                <td>
                  <Badge className={s.status === "approved" ? "bg-emerald-700 text-white" : s.status === "pending" ? "bg-amber-600 text-white" : undefined}>
                    {SEAT_STATUS_LABEL[s.status]}
                  </Badge>
                </td>
                <td>{s.device_token ? (isOnline(s.last_seen_at) ? <span className="text-emerald-400">● online</span> : <span className="text-slate-500">○ offline</span>) : "—"}</td>
                <td className="flex flex-wrap justify-end gap-1 py-1">
                  {s.status === "pending" && (
                    <>
                      <Button size="sm" variant="success" loading={busy === `ap-${s.id}`} onClick={() => run("approveSeat", { seatId: s.id }, `ap-${s.id}`)}><Check className="size-4" /> Aprobă</Button>
                      <Button size="sm" variant="danger" onClick={() => run("rejectSeat", { seatId: s.id }, `rj-${s.id}`)}><X className="size-4" /></Button>
                    </>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => copy(s.seat_number, s.seat_pin)} title="Copiază linkul și PIN-ul"><Copy className="size-4" /> Copiază</Button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(messageFor(s.seat_number, s.seat_pin))}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary" title="Trimite pe WhatsApp"><MessageCircle className="size-4 text-emerald-400" /> WhatsApp</Button></a>
                  <Button size="sm" variant="ghost" onClick={() => openQr(s.seat_number, s.seat_pin)} title="Cod QR"><QrCode className="size-4" /></Button>
                  <Button size="sm" variant="ghost" title="Resetează locul (dezleagă dispozitivul)" onClick={async () => (await confirmDialog("Toate dispozitivele de pe acest loc vor fi deconectate. Numele și semnătura rămân salvate; juratul intră din nou cu linkul și PIN-ul (ex. de pe alt dispozitiv), confirmă datele, iar tu îl aprobi.", { title: `Resetezi locul ${s.seat_number}?`, confirmLabel: "Resetează", danger: true })) && run("resetSeat", { seatId: s.id }, `rs-${s.id}`)}>
                    <RotateCcw className="size-4" />
                  </Button>
                  {(s.judge_name || s.device_token) && (
                    <Button size="sm" variant="ghost" title="Șterge juratul și notele lui" loading={busy === `rm-${s.id}`} onClick={async () => (await confirmDialog(`${s.judge_name ?? "Juratul"} va fi scos de pe locul ${s.seat_number}, iar toate notele date de el în această competiție vor fi șterse definitiv. Locul rămâne liber, cu PIN nou.`, { title: "Ștergi juratul?", confirmLabel: "Șterge", danger: true })) && run("removeJudge", { seatId: s.id }, `rm-${s.id}`)}>
                      <Trash2 className="size-4 text-rose-400" />
                    </Button>
                  )}
                  {showPins && (
                    <Button size="sm" variant="ghost" title="PIN nou" onClick={async () => (await confirmDialog("Dispozitivul legat va fi deconectat; juratul intră cu noul PIN.", { title: "Generezi un PIN nou?", confirmLabel: "PIN nou" })) && run("regeneratePin", { seatId: s.id }, `pin-${s.id}`)}>
                      <KeyRound className="size-4" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!qr} onClose={() => setQr(null)} title={`Cod QR — loc ${qr?.seat}`}>
        {qr && (
          <div className="flex flex-col items-center gap-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.img} alt="Cod QR juriu" className="w-72 rounded-lg bg-white p-2" />
            <div className="break-all font-mono text-xs text-slate-400">{qr.url}</div>
            {qr.pin && <div className="text-sm text-slate-400">PIN: <b className="font-mono text-2xl tracking-[0.25em] text-white">{qr.pin}</b></div>}
            <p className="text-sm text-slate-400">Juratul scanează codul, apoi introduce PIN-ul locului.</p>
            <Button variant="secondary" onClick={() => copy(qr.seat, qr.pin)}><Copy className="size-4" /> Copiază linkul și PIN-ul</Button>
          </div>
        )}
      </Modal>
    </Card>
  );
}
