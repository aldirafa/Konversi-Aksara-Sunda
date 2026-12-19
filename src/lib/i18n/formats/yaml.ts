import { isMap, isScalar, isSeq, parseDocument, type Node as YamlNode, Scalar } from "yaml";
import { FormatError, type Entry, type ParsedFile } from "../types";

const LOCALE_KEY = /^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/;

/**
 * YAML (Rails, Laravel, Symfony, dll). Komentar dan urutan dipertahankan.
 * Jika akar hanya punya satu kunci berupa kode bahasa (gaya Rails, mis. `en:`),
 * kunci itu diganti dengan locale tujuan.
 */
export function parseYaml(text: string): ParsedFile {
  const doc = parseDocument(text, { keepSourceTokens: false });
  if (doc.errors.length) throw new FormatError(`YAML tidak valid: ${doc.errors[0].message}`);
  if (!isMap(doc.contents) && !isSeq(doc.contents)) {
    throw new FormatError("YAML harus berisi map atau daftar.");
  }

  const entries: Entry[] = [];
  const scalars = new Map<string, Scalar>();
  const walk = (node: YamlNode | null, path: string[]) => {
    if (isScalar(node)) {
      if (typeof node.value === "string" && node.value.trim()) {
        const key = path.join(".");
        entries.push({ id: key, key, source: node.value });
        scalars.set(key, node);
      }
    } else if (isMap(node)) {
      for (const pair of node.items) {
        const k = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
        walk(pair.value as YamlNode | null, [...path, k]);
      }
    } else if (isSeq(node)) {
      node.items.forEach((item, i) => walk(item as YamlNode | null, [...path, String(i)]));
    }
  };
  walk(doc.contents as YamlNode, []);

  return {
    format: "yaml",
    entries,
    write(translations, locale) {
      for (const [id, scalar] of scalars) {
        const t = translations.get(id);
        if (t !== undefined) scalar.value = t;
      }
      const root = doc.contents;
      if (isMap(root) && root.items.length === 1 && isScalar(root.items[0].key)) {
        const key = root.items[0].key as Scalar;
        if (typeof key.value === "string" && LOCALE_KEY.test(key.value)) key.value = locale;
      }
      return doc.toString({ lineWidth: 0 });
    },
  };
}
