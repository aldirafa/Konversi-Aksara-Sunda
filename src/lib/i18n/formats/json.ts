import { FormatError, type Entry, type ParsedFile } from "../types";

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/**
 * JSON bertingkat (i18next, vue-i18n, next-intl, dll) dan ARB (Flutter).
 * Hanya nilai string yang diterjemahkan. Kunci ARB berawalan `@` adalah
 * metadata dan dilewati; `@@locale` diganti dengan locale tujuan.
 */
export function parseJson(text: string): ParsedFile {
  let data: Json;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (err) {
    throw new FormatError(`JSON tidak valid: ${(err as Error).message}`);
  }
  if (typeof data !== "object" || data === null) {
    throw new FormatError("JSON harus berupa objek atau array.");
  }

  const entries: Entry[] = [];
  const walk = (node: Json, path: string[]) => {
    if (typeof node === "string") {
      const key = path.join(".");
      entries.push({ id: key, key, source: node });
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, [...path, String(i)]));
    } else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) {
        if (k.startsWith("@")) continue;
        walk(v, [...path, k]);
      }
    }
  };
  walk(data, []);

  const indent = /^[{[]\r?\n([ \t]+)/.exec(text)?.[1] ?? 2;
  const newline = text.includes("\r\n") ? "\r\n" : "\n";

  return {
    format: "json",
    entries,
    write(translations, locale) {
      const replace = (node: Json, path: string[]): Json => {
        if (typeof node === "string") return translations.get(path.join(".")) ?? node;
        if (Array.isArray(node)) return node.map((v, i) => replace(v, [...path, String(i)]));
        if (node && typeof node === "object") {
          const out: { [k: string]: Json } = {};
          for (const [k, v] of Object.entries(node)) {
            if (k === "@@locale" && path.length === 0) out[k] = locale.replace("-", "_");
            else out[k] = k.startsWith("@") ? v : replace(v, [...path, k]);
          }
          return out;
        }
        return node;
      };
      let out = JSON.stringify(replace(data, []), null, indent);
      if (newline !== "\n") out = out.replace(/\n/g, newline);
      return /\r?\n$/.test(text) ? out + newline : out;
    },
  };
}
