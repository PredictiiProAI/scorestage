import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { requireStaff } from "@/lib/server/auth";
import { HttpError, handle } from "@/lib/server/db";
import type { RulebookExtraction } from "@/lib/rulebook";
import { cleanText } from "@/lib/scoring";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash"];
const MAX_DISCOVERED = 5;

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

class ModelMissing extends Error {}

const S = (description?: string): Schema => ({ type: Type.STRING, ...(description ? { description } : {}) });
const N = (description?: string): Schema => ({ type: Type.NUMBER, ...(description ? { description } : {}) });
const SA: Schema = { type: Type.ARRAY, items: { type: Type.STRING } };

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    competition: {
      type: Type.OBJECT,
      properties: {
        name: S("Numele oficial al competiției"),
        event_date: S("Data evenimentului în format YYYY-MM-DD"),
        location: S(),
        num_judges: { type: Type.INTEGER, description: "Numărul de jurați" },
        scoring_formula: { type: Type.STRING, enum: ["average", "sum", "trimmed_average"], description: "average = media notelor, sum = suma, trimmed_average = media fără nota maximă și minimă" },
        placement_mode: { type: Type.STRING, enum: ["thresholds", "strict_rank"], description: "thresholds = clasare pe praguri de punctaj (ex. Aur/Argint), strict_rank = locurile 1, 2, 3" },
        anomaly_spread_threshold: N("Diferența maximă acceptată între jurați înainte de alertă"),
      },
    },
    criteria: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: S(),
          short_name: S("Abreviere scurtă, max 12 caractere"),
          description: S(),
          min_score: N(),
          max_score: N(),
          step: N("Pasul notei, ex. 0.1, 0.5 sau 1"),
          tie_break_priority: { type: Type.INTEGER, nullable: true, description: "1 = primul criteriu folosit la departajare; null dacă nu se folosește" },
          context_hints: {
            type: Type.ARRAY,
            description: "Indicații specifice pe format/categorie",
            items: { type: Type.OBJECT, properties: { context: S("ex. Solo, Grup, Duo"), hint: S() }, required: ["context", "hint"] },
          },
          scale_labels: {
            type: Type.ARRAY,
            items: { type: Type.OBJECT, properties: { value: N(), label: S() }, required: ["value", "label"] },
          },
        },
        required: ["name", "short_name", "min_score", "max_score", "step"],
        propertyOrdering: ["name", "short_name", "description", "min_score", "max_score", "step", "tie_break_priority", "context_hints", "scale_labels"],
      },
    },
    placement_thresholds: {
      type: Type.ARRAY,
      items: { type: Type.OBJECT, properties: { label: S(), min_score: N(), max_score: N() }, required: ["label", "min_score", "max_score"] },
    },
    special_awards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { name: S(), prize_label: S(), formats: SA, age_groups: SA, levels: SA, winner_count: { type: Type.INTEGER } },
        required: ["name", "prize_label", "formats", "age_groups", "levels", "winner_count"],
      },
    },
    warnings: { ...SA, description: "Avertismente în limba română despre reguli ambigue sau informații lipsă" },
  },
  required: ["competition", "criteria", "placement_thresholds", "special_awards", "warnings"],
  propertyOrdering: ["competition", "criteria", "placement_thresholds", "special_awards", "warnings"],
};

const PROMPT = `Ești un expert în regulamente de competiții (sport, dans, gimnastică, acrobatică, talent).
Analizează regulamentul / ghidul de jurizare și extrage STRICT ce apare în document:
- setările competiției (nume, dată, locație, număr jurați, formula de calcul, modul de clasare, prag de dispersie);
- criteriile de notare cu scale (min, max, pas), descrieri, priorități de departajare și etichete de scală;
- pragurile de clasare (ex. Aur, Argint, Bronz cu intervale de punctaj);
- premiile speciale (format, grupe de vârstă, niveluri, număr câștigători; liste goale dacă premiul e pentru toți).
Nu inventa valori. Când o informație lipsește sau e ambiguă, omite câmpul și adaugă un avertisment clar în română în "warnings".
Păstrează denumirile în limba documentului.`;

function num(v: unknown, d: number) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strArr = (v: unknown) => (Array.isArray(v) ? v.map((x) => cleanText(str(x))).filter(Boolean) : []);
const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : []);

function normalize(raw: Record<string, unknown>): RulebookExtraction {
  const c = (raw.competition ?? {}) as Record<string, unknown>;
  const competition: RulebookExtraction["competition"] = {};
  if (str(c.name)) competition.name = str(c.name);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str(c.event_date))) competition.event_date = str(c.event_date);
  if (str(c.location)) competition.location = str(c.location);
  if (c.num_judges != null && num(c.num_judges, 0) > 0) competition.num_judges = Math.min(50, Math.round(num(c.num_judges, 3)));
  if (["average", "sum", "trimmed_average"].includes(str(c.scoring_formula))) competition.scoring_formula = str(c.scoring_formula) as RulebookExtraction["competition"]["scoring_formula"];
  if (["thresholds", "strict_rank"].includes(str(c.placement_mode))) competition.placement_mode = str(c.placement_mode) as RulebookExtraction["competition"]["placement_mode"];
  if (c.anomaly_spread_threshold != null && num(c.anomaly_spread_threshold, -1) >= 0) competition.anomaly_spread_threshold = num(c.anomaly_spread_threshold, 2);

  return {
    competition,
    criteria: arr(raw.criteria)
      .filter((k) => str(k.name))
      .map((k) => {
        const min = num(k.min_score, 0);
        const max = Math.max(num(k.max_score, 10), min + 0.001);
        const hints: Record<string, string> = {};
        for (const h of arr(k.context_hints)) if (str(h.context) && str(h.hint)) hints[str(h.context)] = str(h.hint);
        return {
          name: str(k.name),
          short_name: str(k.short_name).slice(0, 12) || str(k.name).slice(0, 12),
          description: str(k.description) || undefined,
          min_score: min,
          max_score: max,
          step: Math.max(0.001, num(k.step, 0.5)),
          tie_break_priority: k.tie_break_priority == null ? null : Math.round(num(k.tie_break_priority, 0)) || null,
          context_hints: hints,
          scale_labels: arr(k.scale_labels).filter((s) => str(s.label)).map((s) => ({ value: num(s.value, 0), label: str(s.label) })),
        };
      }),
    placement_thresholds: arr(raw.placement_thresholds)
      .filter((t) => str(t.label))
      .map((t) => ({ label: str(t.label), min_score: num(t.min_score, 0), max_score: num(t.max_score, 0) })),
    special_awards: arr(raw.special_awards)
      .filter((a) => str(a.name))
      .map((a) => ({
        name: str(a.name),
        prize_label: str(a.prize_label),
        formats: strArr(a.formats),
        age_groups: strArr(a.age_groups),
        levels: strArr(a.levels),
        winner_count: Math.max(1, Math.round(num(a.winner_count, 1))),
      })),
    warnings: strArr(raw.warnings),
  };
}

function aiError(e: unknown): { status: number; message: string } {
  const err = e as { status?: number; message?: string };
  let message = String(err?.message ?? e);
  try {
    const j = JSON.parse(message.slice(message.indexOf("{")));
    message = j?.error?.message ?? message;
  } catch {}
  return { status: Number(err?.status) || 0, message: message.replace(/key=[^&\s]+/gi, "key=***").slice(0, 300) };
}

function friendlyAiError(status: number, message: string) {
  if (/api key|API_KEY_INVALID|permission|unauthori[sz]ed/i.test(message) || status === 401 || status === 403)
    return "Cheia GEMINI_API_KEY nu este validă sau nu are acces la Gemini API. Verifică cheia în Google AI Studio și în Vercel.";
  if (status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(message))
    return "Limita de utilizare Gemini a fost atinsă (cotă). Verifică planul în Google AI Studio sau încearcă mai târziu.";
  if (/location|region|not supported/i.test(message)) return "Gemini API nu este disponibil în regiunea serverului.";
  return `Serviciul AI nu a putut analiza documentul (${status || "rețea"}): ${message}`;
}

function isModelMissing(status: number, message: string) {
  return status === 404 || /not found|not supported for generatecontent|is not available|no longer available|unknown model|unsupported model/i.test(message);
}

async function generate(ai: GoogleGenAI, model: string, parts: Part[]): Promise<string | undefined> {
  const ask = (strict: boolean) =>
    ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: strict ? parts : [...parts, { text: `Răspunde DOAR cu JSON valid conform acestei scheme:\n${JSON.stringify(SCHEMA)}` }] }],
      config: { responseMimeType: "application/json", temperature: 0.1, ...(strict ? { responseSchema: SCHEMA } : {}) },
    });
  const fail = (e: unknown, stage: string): never => {
    const { status, message } = aiError(e);
    console.error(`gemini ${model} ${stage}`, status, message);
    if (isModelMissing(status, message)) throw new ModelMissing(message);
    throw new HttpError(502, friendlyAiError(status, message));
  };
  try {
    return (await ask(true)).text;
  } catch (e) {
    const { status, message } = aiError(e);
    if (status !== 400 || /api key/i.test(message) || isModelMissing(status, message)) fail(e, "strict");
    try {
      return (await ask(false)).text;
    } catch (e2) {
      return fail(e2, "fallback");
    }
  }
}

async function discoverModels(ai: GoogleGenAI, exclude: Set<string>): Promise<string[]> {
  const found: string[] = [];
  try {
    const pager = await ai.models.list({ config: { pageSize: 100 } });
    for await (const m of pager) {
      const name = (m.name ?? "").replace(/^models\//, "");
      if (!name.startsWith("gemini-") || exclude.has(name)) continue;
      if (m.supportedActions && !m.supportedActions.includes("generateContent")) continue;
      if (/embedding|image|tts|audio|live|robotics|computer-use/i.test(name)) continue;
      found.push(name);
    }
  } catch (e) {
    const { status, message } = aiError(e);
    console.error("gemini models.list", status, message);
    throw new HttpError(502, friendlyAiError(status, message));
  }
  const rank = (n: string) => (n.includes("flash") ? 0 : 1) + (/preview|exp/.test(n) ? 2 : 0);
  return found.sort((a, b) => rank(a) - rank(b) || b.localeCompare(a)).slice(0, MAX_DISCOVERED);
}

async function generateWithFallback(ai: GoogleGenAI, parts: Part[]): Promise<{ text: string | undefined; model: string }> {
  const preferred = process.env.GEMINI_MODEL?.trim();
  const tried = new Set<string>();
  const attempt = async (models: string[]) => {
    for (const model of models) {
      if (tried.has(model)) continue;
      tried.add(model);
      try {
        return { text: await generate(ai, model, parts), model };
      } catch (e) {
        if (!(e instanceof ModelMissing)) throw e;
      }
    }
    return null;
  };
  const first = await attempt([...(preferred ? [preferred] : []), ...FALLBACK_MODELS]);
  if (first) return first;
  const discovered = await discoverModels(ai, tried);
  const second = await attempt(discovered);
  if (second) return second;
  throw new HttpError(502, `Niciun model Gemini nu este disponibil pentru această cheie (încercate: ${[...tried].join(", ")}). Setează GEMINI_MODEL în Vercel.`);
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireStaff(req);
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new HttpError(503, "Cheia GEMINI_API_KEY nu este configurată în Vercel (Environment Variables).");

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, "Trimite un fișier sau text (multipart/form-data).");
    }
    const file = form.get("file");
    const pasted = str(form.get("text"));
    const parts: Part[] = [{ text: PROMPT }];

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) throw new HttpError(413, "Fișierul depășește 10 MB.");
      const name = file.name.toLowerCase();
      const buf = Buffer.from(await file.arrayBuffer());
      if (name.endsWith(".pdf") || file.type === "application/pdf") {
        parts.push({ inlineData: { mimeType: "application/pdf", data: buf.toString("base64") } });
      } else if (name.endsWith(".docx")) {
        const mammoth = await import("mammoth");
        const { value } = await mammoth.extractRawText({ buffer: buf });
        if (!value.trim()) throw new HttpError(422, "Documentul Word nu conține text.");
        parts.push({ text: `REGULAMENT:\n${value}` });
      } else if (name.endsWith(".txt") || file.type.startsWith("text/")) {
        parts.push({ text: `REGULAMENT:\n${buf.toString("utf8")}` });
      } else {
        throw new HttpError(415, "Format neacceptat. Folosește .pdf, .docx sau .txt.");
      }
    } else if (pasted) {
      if (pasted.length > 500_000) throw new HttpError(413, "Textul este prea lung.");
      parts.push({ text: `REGULAMENT:\n${pasted}` });
    } else {
      throw new HttpError(400, "Încarcă un fișier sau lipește textul regulamentului.");
    }

    const { text, model } = await generateWithFallback(new GoogleGenAI({ apiKey }), parts);
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(text ?? "");
    } catch {
      throw new HttpError(502, "Răspunsul AI nu a fost un JSON valid. Încearcă din nou.");
    }
    return { extraction: normalize(raw), model };
  });
}
