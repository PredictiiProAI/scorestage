export type Tone = "info" | "fun" | "break" | "important";
export interface Announcement {
  id: string;
  text: string;
  tone: Tone;
  created_at: string;
}

export const ANNOUNCE_KIND = "announcement";
export const TONES: Tone[] = ["fun", "info", "break", "important"];
export const TONE_LABEL: Record<Tone, string> = {
  fun: "Bună dispoziție",
  info: "Informare",
  break: "Pauză",
  important: "Important",
};

export function parseAnnouncement(a: { id: string; message: string | null; created_at: string }): Announcement {
  let text = a.message ?? "";
  let tone: Tone = "info";
  try {
    const v = JSON.parse(text);
    if (v && typeof v.text === "string") {
      text = v.text;
      if (TONES.includes(v.tone)) tone = v.tone;
    }
  } catch {}
  return { id: a.id, text, tone, created_at: a.created_at };
}
