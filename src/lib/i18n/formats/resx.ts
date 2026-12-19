import { FormatError, type Entry, type ParsedFile } from "../types";
import { children, parseXml, serializeXml, setText } from "../xml";
import type { Element } from "@xmldom/xmldom";

/**
 * .NET `.resx`: `<data name="..."><value>...</value></data>`.
 * Resource non-teks (punya atribut `type`/`mimetype`) dan metadata desainer
 * WinForms (`>>...`, `$this...`) dilewati.
 */
export function parseResx(text: string): ParsedFile {
  const doc = parseXml(text);
  const root = doc.documentElement!;
  const data = children(root, "data");
  if (root.localName !== "root" || (!data.length && !children(root, "resheader").length)) {
    throw new FormatError("Bukan file .resx (harus berisi <root> dengan <data>).");
  }

  const entries: Entry[] = [];
  const values = new Map<string, Element>();
  for (const el of data) {
    const name = el.getAttribute("name") ?? "";
    if (el.hasAttribute("type") || el.hasAttribute("mimetype")) continue;
    if (name.startsWith(">>") || name.startsWith("$")) continue;
    const value = children(el, "value")[0];
    const source = value?.textContent ?? "";
    if (!source.trim()) continue;
    entries.push({ id: name, key: name, source });
    values.set(name, value);
  }

  return {
    format: "resx",
    entries,
    write(translations) {
      for (const [id, value] of values) {
        const t = translations.get(id);
        if (t !== undefined) setText(value, t);
      }
      return serializeXml(doc, text);
    },
  };
}
