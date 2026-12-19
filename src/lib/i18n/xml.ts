import { DOMParser, XMLSerializer, type Document, type Element, type Node } from "@xmldom/xmldom";
import { FormatError } from "./types";

const ELEMENT_NODE = 1;

export function parseXml(text: string): Document {
  try {
    const doc = new DOMParser({
      onError: (level, msg) => {
        if (level !== "warning") throw new FormatError(`XML tidak valid: ${msg}`);
      },
    }).parseFromString(text, "text/xml");
    if (!doc.documentElement) throw new FormatError("XML kosong.");
    return doc;
  } catch (err) {
    if (err instanceof FormatError) throw err;
    throw new FormatError(`XML tidak valid: ${(err as Error).message}`);
  }
}

export function serializeXml(doc: Document, original: string): string {
  let out = new XMLSerializer().serializeToString(doc);
  // xmldom tidak selalu menyertakan deklarasi XML; kembalikan bila aslinya ada.
  const decl = /^\uFEFF?\s*(<\?xml[^?]*\?>)/.exec(original)?.[1];
  if (decl && !out.startsWith("<?xml")) out = `${decl}\n${out}`;
  if (original.endsWith("\n") && !out.endsWith("\n")) out += "\n";
  return out;
}

export function children(el: Element | Document, localName?: string): Element[] {
  const out: Element[] = [];
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === ELEMENT_NODE && (!localName || (n as Element).localName === localName)) {
      out.push(n as Element);
    }
  }
  return out;
}

/** Semua elemen turunan dengan localName tertentu (abaikan namespace). */
export function descendants(root: Element | Document, localName: string): Element[] {
  const out: Element[] = [];
  const visit = (el: Element | Document) => {
    for (const c of children(el)) {
      if (c.localName === localName) out.push(c);
      visit(c);
    }
  };
  visit(root);
  return out;
}

/** Isi elemen sebagai string XML (termasuk tag inline). */
export function innerXml(el: Element): string {
  const s = new XMLSerializer();
  let out = "";
  for (let n: Node | null = el.firstChild; n; n = n.nextSibling) out += s.serializeToString(n);
  // Diserialisasi terpisah, elemen inline mendapat xmlns induknya; buang karena berlebih.
  if (el.namespaceURI) {
    const ns = el.namespaceURI.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(` xmlns="${ns}"`, "g"), "");
  }
  return out;
}

/**
 * Mengganti isi elemen dengan potongan XML. Jika potongan bukan XML yang valid
 * (mis. ada `<` yang tak berpasangan), teks dimasukkan apa adanya sebagai teks.
 */
export function setInnerXml(el: Element, xml: string): void {
  while (el.firstChild) el.removeChild(el.firstChild);
  const ns = el.namespaceURI ? ` xmlns="${el.namespaceURI}"` : "";
  let frag: Document | null = null;
  try {
    frag = new DOMParser({
      onError: (level) => {
        if (level !== "warning") throw new Error("fragment");
      },
    }).parseFromString(`<r${ns}>${xml}</r>`, "text/xml");
  } catch {
    frag = null;
  }
  const doc = el.ownerDocument!;
  if (!frag?.documentElement) {
    el.appendChild(doc.createTextNode(xml));
    return;
  }
  for (let n = frag.documentElement.firstChild; n; n = n.nextSibling) {
    el.appendChild(doc.importNode(n, true));
  }
}

export function setText(el: Element, text: string): void {
  while (el.firstChild) el.removeChild(el.firstChild);
  el.appendChild(el.ownerDocument!.createTextNode(text));
}
