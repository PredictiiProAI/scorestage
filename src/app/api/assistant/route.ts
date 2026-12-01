import { GoogleGenAI, type Content } from "@google/genai";
import { assertCompetition, requireStaff, seatFromToken } from "@/lib/server/auth";
import { competitionContext, guideFor, type AssistantRole } from "@/lib/server/assistantContext";
import { loadBundle } from "@/lib/server/data";
import { HttpError, json } from "@/lib/server/db";
import { FALLBACK_MODELS, aiError, discoverModels, friendlyAiError, isModelMissing } from "@/lib/server/gemini";
import { loadRulebook } from "@/lib/server/rulebookStore";
import type { JudgeSeat } from "@/lib/types";

let workingModel: string | null = null;

export const runtime = "nodejs";
export const maxDuration = 60;

const ROLE_LABEL: Record<AssistantRole, string> = { super: "Super admin", organizer: "organizator / masa tehnică", judge: "jurat" };

function systemPrompt(role: AssistantRole, guide: string, context: string, hasRulebook: boolean) {
  return `Ești Asistentul ScoreStage, o aplicație de jurizare live. Vorbești cu un ${ROLE_LABEL[role]}, de obicei în timpul concursului, deci răspunde imediat, scurt și practic, în limba română.

Reguli:
- Dă pași numerotați cu numele exacte ale butoanelor și taburilor din ghid (ex.: Masa tehnică → tabul Juriu → Aprobă).
- Folosește doar informațiile de mai jos: ghidul aplicației, datele competiției${hasRulebook ? " și regulamentul organizatorului" : ""}. Nu inventa reguli, butoane sau date.
- Când întrebarea e despre o situație concretă (un participant, un jurat, un premiu, o egalitate), uită-te în datele live și spune exact ce vezi și ce trebuie făcut.
- La departajare explică regula aplicației (nota finală → criteriile în ordinea de departajare → vot juriu → decizia mesei la vot egal)${hasRulebook ? "; dacă regulamentul organizatorului spune altceva, menționează diferența" : ""}.
${role === "judge" ? "- Juratul nu poate face operațiuni de masă tehnică; dacă e nevoie, spune-i ce să ceară masei tehnice. Nu dezvălui notele altor jurați sau clasamentul.\n" : ""}- Dacă nu găsești răspunsul, spune clar asta și cui să se adreseze (masa tehnică sau organizatorul).
- Fără tabele; text simplu, eventual **îngroșat** pentru butoane.

# GHIDUL APLICAȚIEI
${guide}

# DATELE COMPETIȚIEI (actualizate acum)
${context || "Nicio competiție selectată."}`;
}

function cleanMessages(v: unknown): Content[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-12)
    .map((m) => m as { role?: string; text?: string })
    .filter((m) => typeof m?.text === "string" && m.text.trim())
    .map((m) => ({ role: m.role === "model" ? "model" : "user", parts: [{ text: m.text!.slice(0, 4000) }] }));
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new HttpError(503, "Asistentul AI nu este configurat (lipsește GEMINI_API_KEY în Vercel).");
    const body = (await req.json().catch(() => ({}))) as { competitionId?: string; messages?: unknown };

    let role: AssistantRole;
    let cid: string | null;
    let seat: JudgeSeat | undefined;
    if (req.headers.get("x-ss-device")) {
      seat = await seatFromToken(req);
      role = "judge";
      cid = seat.competition_id;
    } else {
      const staff = await requireStaff(req);
      role = staff.role;
      cid = body.competitionId ? assertCompetition(staff, body.competitionId) : staff.competitionId;
    }

    const history = cleanMessages(body.messages);
    if (!history.length || history[history.length - 1].role !== "user") throw new HttpError(400, "Scrie o întrebare.");

    const [bundle, rulebook] = await Promise.all([cid ? loadBundle(cid) : null, cid ? loadRulebook(cid).catch(() => null) : null]);
    const contents: Content[] = [];
    if (rulebook) {
      contents.push(
        {
          role: "user",
          parts: [
            { text: "Acesta este regulamentul / ghidul de jurizare al organizatorului pentru această competiție:" },
            rulebook.mimeType === "application/pdf"
              ? { inlineData: { mimeType: "application/pdf", data: rulebook.data.toString("base64") } }
              : { text: rulebook.data.toString("utf8").slice(0, 400_000) },
          ],
        },
        { role: "model", parts: [{ text: "Am citit regulamentul." }] },
      );
    }
    contents.push(...history);

    const config = { systemInstruction: systemPrompt(role, guideFor(role), bundle ? competitionContext(bundle, role, seat) : "", !!rulebook), temperature: 0.2 };
    const ai = new GoogleGenAI({ apiKey });
    const preferred = process.env.GEMINI_MODEL?.trim();
    const tried = new Set<string>();
    let lastError = "";
    const attempt = async (models: string[]) => {
      for (const model of models) {
        if (tried.has(model)) continue;
        tried.add(model);
        try {
          const stream = await ai.models.generateContentStream({ model, contents, config });
          workingModel = model;
          const enc = new TextEncoder();
          const out = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const chunk of stream) if (chunk.text) controller.enqueue(enc.encode(chunk.text));
              } catch (e) {
                console.error("assistant stream", aiError(e));
                controller.enqueue(enc.encode("\n\n[Răspunsul s-a întrerupt. Încearcă din nou.]"));
              }
              controller.close();
            },
          });
          return new Response(out, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        } catch (e) {
          const { status, message } = aiError(e);
          console.error(`assistant ${model}`, status, message);
          if (isModelMissing(status, message)) {
            lastError = message;
            continue;
          }
          throw new HttpError(502, friendlyAiError(status, message, "răspunde"));
        }
      }
      return null;
    };
    const res =
      (await attempt([...(preferred ? [preferred] : []), ...(workingModel ? [workingModel] : []), ...FALLBACK_MODELS])) ??
      (await attempt(await discoverModels(ai, tried)));
    if (res) return res;
    throw new HttpError(502, `Niciun model Gemini disponibil (încercate: ${[...tried].join(", ")}; ${lastError}). Setează GEMINI_MODEL în Vercel.`);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Eroare internă a serverului." }, 500);
  }
}
