import { FormatError, type Entry, type ParsedFile } from "../types";

interface Block {
  lines: string[];
  msgctxt?: string;
  msgid?: string;
  msgidPlural?: string;
  /** Indeks baris pertama dan terakhir bagian msgstr di `lines`. */
  msgstrStart: number;
  msgstrEnd: number;
  obsolete: boolean;
}

/**
 * gettext `.po` / `.pot`. Setiap msgid diterjemahkan ke msgstr. Bahasa Sunda
 * tidak membedakan bentuk jamak, jadi entri jamak memakai `nplurals=1` dan
 * terjemahan dari msgid_plural.
 */
export function parsePo(text: string): ParsedFile {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const rawBlocks = text.replace(/^\uFEFF/, "").split(/\r?\n(?:[ \t]*\r?\n)+/);
  const blocks: Block[] = rawBlocks.map(parseBlock);
  if (!blocks.some((b) => b.msgid !== undefined)) throw new FormatError("Tidak ada msgid di file .po ini.");

  const entries: Entry[] = [];
  const ids = new Map<Block, string>();
  for (const b of blocks) {
    if (b.obsolete || b.msgid === undefined || b.msgid === "") continue;
    const id = (b.msgctxt ? `${b.msgctxt}\u0004` : "") + b.msgid;
    const source = b.msgidPlural ?? b.msgid;
    entries.push({ id, key: b.msgctxt ?? truncate(b.msgid), source });
    ids.set(b, id);
  }

  return {
    format: "po",
    entries,
    write(translations, locale) {
      const out = blocks.map((b) => {
        if (b.msgid === "" && !b.obsolete && b.msgstrStart >= 0) return writeHeader(b, locale, newline);
        const id = ids.get(b);
        const t = id === undefined ? undefined : translations.get(id);
        if (t === undefined) return b.lines.join(newline);
        const msgstr = b.msgidPlural !== undefined ? [`msgstr[0] ${quote(t)}`] : [`msgstr ${quote(t)}`];
        const lines = b.msgstrStart >= 0
          ? [...b.lines.slice(0, b.msgstrStart), ...msgstr, ...b.lines.slice(b.msgstrEnd + 1)]
          : [...b.lines, ...msgstr];
        // Terjemahan baru tidak lagi "fuzzy".
        return lines
          .map((l) => (/^#,/.test(l) ? l.replace(/,\s*fuzzy\b/, "") : l))
          .filter((l) => l.trim() !== "#,")
          .join(newline);
      });
      return out.join(newline + newline);
    },
  };
}

function parseBlock(raw: string): Block {
  const lines = raw.split(/\r?\n/);
  const b: Block = { lines, msgstrStart: -1, msgstrEnd: -1, obsolete: false };
  let field: "msgctxt" | "msgid" | "msgidPlural" | "msgstr" | null = null;
  lines.forEach((line, i) => {
    if (line.startsWith("#~")) {
      b.obsolete = true;
      return;
    }
    const m = /^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+(".*")\s*$/.exec(line);
    if (m) {
      const value = unquote(m[2]);
      if (m[1] === "msgctxt") (field = "msgctxt"), (b.msgctxt = value);
      else if (m[1] === "msgid") (field = "msgid"), (b.msgid = value);
      else if (m[1] === "msgid_plural") (field = "msgidPlural"), (b.msgidPlural = value);
      else {
        field = "msgstr";
        if (b.msgstrStart < 0) b.msgstrStart = i;
        b.msgstrEnd = i;
      }
      return;
    }
    if (/^\s*".*"\s*$/.test(line) && field) {
      const value = unquote(line.trim());
      if (field === "msgstr") b.msgstrEnd = i;
      else b[field] = (b[field] ?? "") + value;
    }
  });
  return b;
}

function writeHeader(b: Block, locale: string, newline: string): string {
  const header = b.lines
    .slice(b.msgstrStart)
    .map((l) => /"(.*)"/.exec(l)?.[1] ?? "")
    .join("");
  const fields = unquote(`"${header}"`)
    .split("\n")
    .filter(Boolean)
    .filter((f) => !/^(Language|Plural-Forms):/i.test(f));
  fields.push(`Language: ${locale.replace("-", "_")}`);
  fields.push("Plural-Forms: nplurals=1; plural=0;");
  return [
    ...b.lines.slice(0, b.msgstrStart),
    'msgstr ""',
    ...fields.map((f) => quote(f + "\n")),
  ].join(newline);
}

function unquote(s: string): string {
  return s
    .slice(1, -1)
    .replace(/\\(n|t|r|"|\\)/g, (_, c: string) => ({ n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\" })[c]!);
}

function quote(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\t/g, "\\t")}"`;
}

function truncate(s: string): string {
  return s.length > 40 ? s.slice(0, 39) + "…" : s;
}
