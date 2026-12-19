import { FormatError, type Entry, type ParsedFile } from "../types";

interface Line {
  /** Baris fisik asli (bisa lebih dari satu karena sambungan `\`). */
  raw: string;
  key?: string;
  /** Bagian sebelum nilai: kunci + pemisah, apa adanya. */
  head?: string;
}

/**
 * Java `.properties` (juga dipakai Spring, ResourceBundle, dll).
 * Komentar, baris kosong, dan urutan dipertahankan. Bila file asli memakai
 * escape `\uXXXX` untuk karakter non-ASCII, hasil juga memakainya.
 */
export function parseProperties(text: string): ParsedFile {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const physical = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const lines: Line[] = [];
  const entries: Entry[] = [];

  for (let i = 0; i < physical.length; i++) {
    let raw = physical[i];
    const trimmed = raw.trimStart();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) {
      lines.push({ raw });
      continue;
    }
    // Gabungkan baris lanjutan (diakhiri backslash berjumlah ganjil).
    let logical = trimmed;
    while (/(^|[^\\])(\\\\)*\\$/.test(logical) && i + 1 < physical.length) {
      i++;
      raw += newline + physical[i];
      logical = logical.slice(0, -1) + physical[i].trimStart();
    }
    const m = /^((?:\\.|[^\s=:\\])+)(\s*[=:]\s*|\s+)?/.exec(logical);
    if (!m) {
      lines.push({ raw });
      continue;
    }
    const key = unescape(m[1]);
    const value = unescape(logical.slice(m[0].length));
    const indent = raw.slice(0, raw.length - raw.trimStart().length);
    lines.push({ raw, key, head: indent + m[1] + (m[2] ?? "=") });
    if (value.trim()) entries.push({ id: key, key, source: value });
  }

  if (!entries.length && !lines.some((l) => l.key)) {
    throw new FormatError("Tidak ada pasangan kunci=nilai di file .properties ini.");
  }
  const asciiOnly = /\\u[0-9a-fA-F]{4}/.test(text) || !/[^\x00-\x7f]/.test(text);

  return {
    format: "properties",
    entries,
    write(translations) {
      return lines
        .map((l) => {
          if (l.key === undefined) return l.raw;
          const t = translations.get(l.key);
          return t === undefined ? l.raw : l.head + escapeValue(t, asciiOnly);
        })
        .join(newline);
    },
  };
}

function unescape(s: string): string {
  return s.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_, c: string) => {
    if (c.length === 5) return String.fromCharCode(parseInt(c.slice(1), 16));
    return ({ n: "\n", t: "\t", r: "\r", f: "\f" } as Record<string, string>)[c] ?? c;
  });
}

function escapeValue(s: string, asciiOnly: boolean): string {
  let out = s
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")
    .replace(/^ /, "\\ ");
  if (asciiOnly) {
    out = out.replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  }
  return out;
}
