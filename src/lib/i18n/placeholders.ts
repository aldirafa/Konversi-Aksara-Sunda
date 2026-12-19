import { latinToSunda } from "../aksara-sunda";

/**
 * Bagian teks yang tidak boleh diterjemahkan maupun dikonversi ke aksara:
 * placeholder, tag, entitas, escape, URL, dan e-mail.
 *
 * Urutan alternatif penting: yang lebih panjang/spesifik didahulukan.
 */
const TOKEN_SOURCES = [
  String.raw`<\/?[A-Za-z][^<>]*>`, // tag HTML/XML: <b>, </a>, <br/>, <x id="1"/>
  String.raw`&(?:[A-Za-z][A-Za-z0-9]*|#[0-9]+|#x[0-9A-Fa-f]+);`, // entitas: &amp; &#39;
  String.raw`\{\{[^{}]*\}\}`, // {{mustache}}
  String.raw`\$\{[^{}]*\}`, // ${template}
  String.raw`\{[A-Za-z0-9_.$-]*\}`, // {name} {0} {}
  String.raw`%(?:[0-9]+\$)?[-+0#]*(?:[0-9]+|\*)?(?:\.[0-9]+)?(?:hh|h|ll|l|L|z|j|t)?[diouxXeEfFgGaAcspn@%]`, // printf
  String.raw`%[A-Za-z_][A-Za-z0-9_]*%`, // %VARIABLE%
  String.raw`\\u[0-9A-Fa-f]{4}|\\[nrt'"\\@?]`, // escape tertulis: \n \' \u00e9
  String.raw`https?:\/\/[^\s<>"']+`, // URL
  String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+`, // e-mail
  String.raw`(?<![\w:])\:[A-Za-z_][A-Za-z0-9_]*`, // :attribute (Laravel)
];

const TOKEN_RE = new RegExp(TOKEN_SOURCES.join("|"), "g");

export type Segment = { text: string; protected: boolean };

/** Kata kunci ICU MessageFormat yang memulai blok pilihan. */
const ICU_HEAD = /^\{\s*([A-Za-z0-9_]+)\s*,\s*(plural|select|selectordinal)\s*,/;

/**
 * Memecah teks menjadi segmen terlindung dan segmen bebas.
 * Blok ICU (`{n, plural, one {...} other {...}}`) dikenali: sintaksnya
 * dilindungi, teks di dalam pilihannya tetap bebas.
 */
export function splitSegments(text: string): Segment[] {
  const out: Segment[] = [];
  const push = (t: string, p: boolean) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.protected === p) last.text += t;
    else out.push({ text: t, protected: p });
  };

  const plain = (s: string) => {
    let last = 0;
    for (const m of s.matchAll(TOKEN_RE)) {
      push(s.slice(last, m.index), false);
      push(m[0], true);
      last = m.index! + m[0].length;
    }
    push(s.slice(last), false);
  };

  /** Memproses s[i..] sampai '}' penutup level ini (atau akhir). */
  const walk = (s: string, start: number, nested: boolean): number => {
    let i = start;
    let buf = "";
    while (i < s.length) {
      const ch = s[i];
      if (ch === "{") {
        const head = ICU_HEAD.exec(s.slice(i));
        if (head) {
          plain(buf);
          buf = "";
          push(head[0], true);
          i = icuOptions(s, i + head[0].length);
          continue;
        }
      }
      if (ch === "}" && nested) {
        plain(buf);
        return i;
      }
      buf += ch;
      i++;
    }
    plain(buf);
    return i;
  };

  /** Membaca `kata {isi} kata {isi} }` setelah kepala ICU. */
  const icuOptions = (s: string, start: number): number => {
    let i = start;
    while (i < s.length) {
      const sel = /^\s*(=?[A-Za-z0-9_]+)?\s*/.exec(s.slice(i))!;
      if (s[i + sel[0].length] === "{") {
        push(sel[0] + "{", true);
        i = walk(s, i + sel[0].length + 1, true);
        if (s[i] === "}") {
          push("}", true);
          i++;
        }
        continue;
      }
      // Akhir blok ICU.
      const end = /^\s*\}/.exec(s.slice(i));
      if (end) {
        push(end[0], true);
        return i + end[0].length;
      }
      // Sintaks tak dikenal: lindungi sisa karakter agar aman.
      push(s[i], true);
      i++;
    }
    return i;
  };

  walk(text, 0, false);
  return out;
}

/** Semua token terlindung dalam teks (berurutan). */
export function protectedTokens(text: string): string[] {
  return splitSegments(text)
    .filter((s) => s.protected)
    .flatMap((s) => {
      // Pecah lagi supaya perbedaan spasi di sintaks ICU tidak dianggap salah.
      const parts = s.text.match(TOKEN_RE);
      const icu = s.text.match(/\{\s*[A-Za-z0-9_]+\s*,\s*(?:plural|select|selectordinal)\s*,|=?[A-Za-z0-9_]+\s*\{/g);
      return [...(parts ?? []), ...(icu ?? []).map((t) => t.replace(/\s+/g, ""))];
    });
}

export type PlaceholderIssue = { missing: string[]; extra: string[] };

/** Membandingkan placeholder sumber dan terjemahan (sebagai multiset). */
export function checkPlaceholders(source: string, translation: string): PlaceholderIssue | null {
  const count = (list: string[]) => {
    const m = new Map<string, number>();
    for (const t of list) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  };
  const a = count(protectedTokens(source));
  const b = count(protectedTokens(translation));
  const missing: string[] = [];
  const extra: string[] = [];
  for (const [t, n] of a) for (let i = (b.get(t) ?? 0); i < n; i++) missing.push(t);
  for (const [t, n] of b) for (let i = (a.get(t) ?? 0); i < n; i++) extra.push(t);
  return missing.length || extra.length ? { missing, extra } : null;
}

/** Konversi ke aksara Sunda tanpa menyentuh placeholder, tag, dan sintaks ICU. */
export function toAksaraPreserving(text: string): string {
  return splitSegments(text)
    .map((s) => (s.protected ? s.text : latinToSunda(s.text)))
    .join("");
}
