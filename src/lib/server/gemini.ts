import "server-only";

export const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash"];

export function aiError(e: unknown): { status: number; message: string } {
  const err = e as { status?: number; message?: string };
  let message = String(err?.message ?? e);
  try {
    const j = JSON.parse(message.slice(message.indexOf("{")));
    message = j?.error?.message ?? message;
  } catch {}
  return { status: Number(err?.status) || 0, message: message.replace(/key=[^&\s]+/gi, "key=***").slice(0, 300) };
}

export function friendlyAiError(status: number, message: string, what = "analiza documentul") {
  if (/api key|API_KEY_INVALID|permission|unauthori[sz]ed/i.test(message) || status === 401 || status === 403)
    return "Cheia GEMINI_API_KEY nu este validă sau nu are acces la Gemini API. Verifică cheia în Google AI Studio și în Vercel.";
  if (status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(message))
    return "Limita de utilizare Gemini a fost atinsă (cotă). Verifică planul în Google AI Studio sau încearcă mai târziu.";
  if (/location|region|not supported/i.test(message)) return "Gemini API nu este disponibil în regiunea serverului.";
  return `Serviciul AI nu a putut ${what} (${status || "rețea"}): ${message}`;
}

export function isModelMissing(status: number, message: string) {
  return status === 404 || /not found|not supported for generatecontent|is not available|no longer available|unknown model|unsupported model/i.test(message);
}
