import { FormatError, type FormatId, type ParsedFile } from "../types";
import { parseAndroid } from "./android";
import { parseJson } from "./json";
import { parsePo } from "./po";
import { parseProperties } from "./properties";
import { parseResx } from "./resx";
import { parseXliff } from "./xliff";
import { parseYaml } from "./yaml";

export const FORMATS: Record<FormatId, { label: string; ext: string; parse: (t: string) => ParsedFile }> = {
  json: { label: "JSON / ARB", ext: "json", parse: parseJson },
  android: { label: "Android strings.xml", ext: "xml", parse: parseAndroid },
  xliff: { label: "XLIFF", ext: "xlf", parse: parseXliff },
  resx: { label: ".NET .resx", ext: "resx", parse: parseResx },
  yaml: { label: "YAML", ext: "yml", parse: parseYaml },
  properties: { label: "Java .properties", ext: "properties", parse: parseProperties },
  po: { label: "gettext .po", ext: "po", parse: parsePo },
};

const BY_EXTENSION: Record<string, FormatId> = {
  json: "json",
  arb: "json",
  xlf: "xliff",
  xliff: "xliff",
  resx: "resx",
  resw: "resx",
  yml: "yaml",
  yaml: "yaml",
  properties: "properties",
  po: "po",
  pot: "po",
};

/** Menebak format dari nama file (jika ada) lalu dari isinya. */
export function detectFormat(text: string, fileName?: string): FormatId | null {
  const ext = fileName?.split(".").pop()?.toLowerCase();
  if (ext && BY_EXTENSION[ext]) return BY_EXTENSION[ext];

  const t = text.replace(/^\uFEFF/, "").trimStart();
  if (t.startsWith("{") || t.startsWith("[")) return "json";
  if (t.startsWith("<")) {
    const root = /<(?!\?|!)([A-Za-z_][\w:.-]*)/.exec(t)?.[1]?.split(":").pop();
    if (root === "resources") return "android";
    if (root === "xliff") return "xliff";
    if (root === "root") return "resx";
    return null;
  }
  if (/^\s*(msgid|msgctxt)\s+"/m.test(t)) return "po";

  const lines = t.split(/\r?\n/).filter((l) => l.trim() && !/^\s*[#!]/.test(l));
  const props = lines.filter((l) => /^\s*[^\s=:]+\s*=/.test(l)).length;
  const yaml = lines.filter((l) => /^\s*[^\s:]+:(\s|$)/.test(l) || /^\s*-\s/.test(l)).length;
  if (props && props >= yaml) return "properties";
  if (yaml) return "yaml";
  return null;
}

export function parseFile(text: string, format: FormatId): ParsedFile {
  const parsed = FORMATS[format].parse(text);
  if (!parsed.entries.length) throw new FormatError("Tidak ada teks yang bisa diterjemahkan di file ini.");
  return parsed;
}

/**
 * Nama file hasil, mis. `messages.json` -> `messages.su.json`,
 * `Resources.resx` -> `Resources.su.resx`, `id.po` -> `su.po`.
 */
export function outputFileName(format: FormatId, locale: string, original?: string): string {
  const ext = original?.includes(".") ? original.split(".").pop()! : FORMATS[format].ext;
  if (format === "android") return "strings.xml";
  if (format === "po") return `${locale.replace("-", "_")}.po`;
  const base = original ? original.replace(/\.[^.]+$/, "") : "translation";
  // Buang kode bahasa sumber yang sudah ada di nama (messages.en.json -> messages).
  const stem = base.replace(/[._-](?:[a-z]{2,3})(?:[-_][A-Za-z]{2,4})?$/, "");
  // Nama file yang hanya berupa kode bahasa (en.json, su.json) -> su-Sund.json.
  if (/^[a-z]{2,3}(?:[-_][A-Za-z]{2,4})?$/.test(base)) return `${locale}.${ext}`;
  return `${stem || base}.${locale}.${ext}`;
}

export { FormatError };
