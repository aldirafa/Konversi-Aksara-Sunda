/** Satu string yang bisa diterjemahkan. */
export interface Entry {
  /** Id unik di dalam file (dipakai untuk mencocokkan hasil terjemahan). */
  id: string;
  /** Kunci yang tampil di tabel, mis. `home.title` atau `app_name`. */
  key: string;
  /** Teks sumber. */
  source: string;
}

export type FormatId = "json" | "android" | "xliff" | "resx" | "yaml" | "properties" | "po";

export interface ParsedFile {
  format: FormatId;
  entries: Entry[];
  /**
   * Menulis ulang file dengan terjemahan. Struktur, urutan, dan bagian yang
   * tidak diterjemahkan dipertahankan. Entri tanpa terjemahan memakai teks sumber.
   * `locale` dipakai untuk metadata bahasa di dalam file (mis. `su`, `su-Sund`).
   */
  write(translations: ReadonlyMap<string, string>, locale: string): string;
}

export class FormatError extends Error {}
