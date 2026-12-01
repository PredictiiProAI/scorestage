"use client";

import { Check, KeyRound, QrCode, RotateCcw, Trash2, X } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { SEAT_STATUS_LABEL } from "@/lib/labels";
import type { CompetitionBundle } from "@/lib/types";
import { Badge, Button, Card, Modal, confirmDialog } from "../ui";

export const isOnline = (iso: string | null) => !!iso && Date.now() - new Date(iso).getTime() < 75_000;

export function SeatsPanel({ bundle, run, busy, showPins }: { bundle: CompetitionBundle; run: (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>; busy: string | null; showPins?: boolean }) {
  const [qr, setQr] = useState<{ seat: number; url: string; img: string } | null>(null);
  const code = bundle.competition.judge_join_code ?? "";
  const openQr = async (seat: number) => {
    const url = `${window.location.origin}/judge?code=${encodeURIComponent(code)}&seat=${seat}`;
    setQr({ seat, url, img: await QRCode.toDataURL(url, { width: 360, margin: 1 }) });
  };
  return (
    <Card title="Locuri juriu" actions={<span className="text-sm text-slate-400">Cod juriu: <b className="font-mono text-slate-100">{code}</b></span>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-slate-400">
            <tr>
              <th className="py-1">Loc</th>
              {showPins && <th>PIN</th>}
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
                {showPins && <td className="font-mono">{s.seat_pin}</td>}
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
                  <Button size="sm" variant="ghost" onClick={() => openQr(s.seat_number)} title="Cod QR"><QrCode className="size-4" /></Button>
                  <Button size="sm" variant="ghost" title="Resetează locul (dezleagă dispozitivul)" onClick={async () => (await confirmDialog("Dispozitivul legat va fi deconectat, iar juratul va trebui să intre din nou.", { title: `Resetezi locul ${s.seat_number}?`, confirmLabel: "Resetează", danger: true })) && run("resetSeat", { seatId: s.id }, `rs-${s.id}`)}>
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
            <p className="text-sm text-slate-400">Juratul scanează codul, apoi introduce PIN-ul locului.</p>
          </div>
        )}
      </Modal>
    </Card>
  );
}
