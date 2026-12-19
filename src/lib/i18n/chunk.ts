import type { Entry } from "./types";

/**
 * Membagi entri menjadi kelompok untuk satu permintaan API: paling banyak
 * `maxItems` string dan sekitar `maxChars` karakter teks sumber.
 */
export function chunkEntries<T extends Pick<Entry, "source">>(
  entries: readonly T[],
  maxItems = 40,
  maxChars = 4000,
): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let chars = 0;
  for (const e of entries) {
    if (cur.length && (cur.length >= maxItems || chars + e.source.length > maxChars)) {
      out.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(e);
    chars += e.source.length;
  }
  if (cur.length) out.push(cur);
  return out;
}
