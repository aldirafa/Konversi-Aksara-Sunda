import { FormatError, type Entry, type ParsedFile } from "../types";
import { children, innerXml, parseXml, serializeXml, setInnerXml } from "../xml";
import type { Element } from "@xmldom/xmldom";

/**
 * Android `res/values/strings.xml`: `<string>`, `<string-array>`, `<plurals>`.
 * String dengan `translatable="false"` dan referensi `@string/...` dilewati.
 */
export function parseAndroid(text: string): ParsedFile {
  const doc = parseXml(text);
  const root = doc.documentElement!;
  if (root.localName !== "resources") {
    throw new FormatError("Bukan file Android strings.xml (elemen akar harus <resources>).");
  }

  const entries: Entry[] = [];
  const nodes = new Map<string, Element>();
  const add = (id: string, el: Element) => {
    const source = innerXml(el);
    if (!source.trim() || /^@(string|android:string)\//.test(source.trim())) return;
    entries.push({ id, key: id, source });
    nodes.set(id, el);
  };

  for (const el of children(root)) {
    if (el.getAttribute("translatable") === "false") continue;
    const name = el.getAttribute("name") ?? "";
    if (el.localName === "string") add(name, el);
    else if (el.localName === "string-array") {
      children(el, "item").forEach((item, i) => add(`${name}[${i}]`, item));
    } else if (el.localName === "plurals") {
      for (const item of children(el, "item")) add(`${name}#${item.getAttribute("quantity")}`, item);
    }
  }

  return {
    format: "android",
    entries,
    write(translations) {
      for (const [id, el] of nodes) {
        const t = translations.get(id);
        if (t !== undefined) setInnerXml(el, escapeAndroidText(t));
      }
      return serializeXml(doc, text);
    },
  };
}

/**
 * Di Android, `'` dan `"` di teks harus di-escape (`\'`, `\"`) kecuali seluruh
 * string diapit tanda kutip. Hanya teks di luar tag yang disentuh.
 */
export function escapeAndroidText(s: string): string {
  if (/^".*"$/s.test(s.trim())) return s;
  return s
    .split(/(<[^<>]*>)/)
    .map((part, i) => (i % 2 === 1 ? part : part.replace(/(?<!\\)(['"])/g, "\\$1")))
    .join("");
}
