import { FormatError, type Entry, type ParsedFile } from "../types";
import { children, descendants, innerXml, parseXml, serializeXml, setInnerXml } from "../xml";
import type { Element } from "@xmldom/xmldom";

/**
 * XLIFF 1.2 (`<trans-unit>`) dan 2.x (`<unit>/<segment>`).
 * Teks sumber diambil dari `<source>`; hasil ditulis ke `<target>` (dibuat bila belum ada).
 */
export function parseXliff(text: string): ParsedFile {
  const doc = parseXml(text);
  const root = doc.documentElement!;
  if (root.localName !== "xliff") throw new FormatError("Bukan file XLIFF (elemen akar harus <xliff>).");
  const v2 = (root.getAttribute("version") ?? "").startsWith("2");

  const entries: Entry[] = [];
  const units = new Map<string, Element>(); // id entri -> elemen pemilik <source>

  if (v2) {
    for (const unit of descendants(root, "unit")) {
      if (unit.getAttribute("translate") === "no") continue;
      const uid = unit.getAttribute("id") ?? String(units.size);
      const segs = children(unit, "segment");
      segs.forEach((seg, i) => {
        const src = children(seg, "source")[0];
        if (!src || !innerXml(src).trim()) return;
        const id = segs.length > 1 ? `${uid}/${i}` : uid;
        entries.push({ id, key: id, source: innerXml(src) });
        units.set(id, seg);
      });
    }
  } else {
    for (const tu of descendants(root, "trans-unit")) {
      if (tu.getAttribute("translate") === "no") continue;
      const src = children(tu, "source")[0];
      if (!src || !innerXml(src).trim()) continue;
      const id = tu.getAttribute("id") ?? String(units.size);
      const note = tu.getAttribute("resname");
      entries.push({ id, key: note || id, source: innerXml(src) });
      units.set(id, tu);
    }
  }

  return {
    format: "xliff",
    entries,
    write(translations, locale) {
      if (v2) root.setAttribute("trgLang", locale);
      else for (const file of descendants(root, "file")) file.setAttribute("target-language", locale);

      for (const [id, owner] of units) {
        const t = translations.get(id);
        if (t === undefined) continue;
        const src = children(owner, "source")[0];
        let target = children(owner, "target")[0];
        if (!target) {
          target = doc.createElementNS(src.namespaceURI, src.prefix ? `${src.prefix}:target` : "target");
          owner.insertBefore(target, src.nextSibling);
          // Samakan indentasi dengan <source>.
          const ws = src.previousSibling;
          if (ws && ws.nodeType === 3 && /^\s+$/.test(ws.nodeValue ?? "")) {
            owner.insertBefore(doc.createTextNode(ws.nodeValue!), target);
          }
        }
        setInnerXml(target, t);
        if (v2) owner.setAttribute("state", "translated");
        else target.setAttribute("state", "translated");
      }
      return serializeXml(doc, text);
    },
  };
}
