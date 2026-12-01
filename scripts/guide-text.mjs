// Generează varianta text a ghidului (pentru asistentul AI) din src/components/guide/GuideContent.tsx.
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(new URL("../src/components/guide/GuideContent.tsx", import.meta.url), "utf8");
const KEYS = { PublicGuide: "public", JudgeGuide: "juriu", TieBreakGuide: "departajare", DeskGuide: "masa", AdminGuide: "admin" };
const out = {};
for (const [fn, key] of Object.entries(KEYS)) {
  const start = src.indexOf(`export function ${fn}()`);
  const end = src.indexOf("export function", start + 10);
  let body = src.slice(start, end === -1 ? undefined : end);
  body = body
    .replace(/<Section[^>]*title="([^"]*)"[^>]*intro="([^"]*)"[^>]*>/g, "\n## $1\n$2\n")
    .replace(/<Topic[^>]*title="([^"]*)"[^>]*>/g, "\n### $1\n")
    .replace(/<li>/g, "\n- ")
    .replace(/<\/(p|ol|ul)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\{"\s*"\}|\{" "\}/g, " ")
    .replace(/^export function[^\n]*\n/, "")
    .replace(/^\s*return \($/m, "")
    .replace(/^\s*\);\s*\}\s*$/m, "")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && l !== ");" && l !== "}" && l !== "return (")
    .join("\n");
  out[key] = body;
}
writeFileSync(
  new URL("../src/lib/guide-text.generated.ts", import.meta.url),
  `// Generat de scripts/guide-text.mjs — nu edita manual.\nexport const GUIDE_TEXT = ${JSON.stringify(out, null, 2)} as const;\n`,
);
