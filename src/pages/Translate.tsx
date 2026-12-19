import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Notify } from "../App";
import {
  Divider,
  Group,
  IconAlert,
  IconCopy,
  IconKey,
  IconRetry,
  IconSave,
  IconSpark,
  IconStop,
  IconUpload,
  IconX,
  ToolButton,
} from "../components/ui";
import {
  BackendError,
  MODELS,
  apiKeyStatus,
  deleteApiKey,
  desktopOnly,
  saveTextFile,
  setApiKey,
  translateBatch,
  type KeyStatus,
  type ModelId,
} from "../lib/backend";
import { copyText } from "../lib/clipboard";
import { chunkEntries } from "../lib/i18n/chunk";
import { FORMATS, FormatError, detectFormat, outputFileName, parseFile } from "../lib/i18n/formats";
import { checkPlaceholders, toAksaraPreserving } from "../lib/i18n/placeholders";
import type { Entry, FormatId, ParsedFile } from "../lib/i18n/types";

// ---------------------------------------------------------------------------
// Pengaturan
// ---------------------------------------------------------------------------

const LANGUAGES = [
  ["auto", "Deteksi otomatis"],
  ["Indonesian", "Indonesia"],
  ["English", "Inggris"],
  ["Malay", "Melayu"],
  ["Javanese", "Jawa"],
  ["Dutch", "Belanda"],
  ["German", "Jerman"],
  ["French", "Prancis"],
  ["Spanish", "Spanyol"],
  ["Portuguese", "Portugis"],
  ["Arabic", "Arab"],
  ["Japanese", "Jepang"],
  ["Korean", "Korea"],
  ["Chinese", "Mandarin"],
] as const;

type Register = "lemes" | "loma";
type Output = "latin" | "aksara" | "both";
type Mode = "translate" | "transliterate";

const LOCALE = { latin: "su", aksara: "su-Sund" } as const;
const CONSOLE_URL = "https://console.anthropic.com/settings/keys";
const CONCURRENCY = 3;
const PAGE = 200;

/** Kesalahan yang membuat semua permintaan berikutnya pasti gagal juga. */
const FATAL = new Set(["no_key", "auth", "permission", "payment", "not_found", "unknown_model", "desktop_only"]);

const STORAGE = {
  lang: "aksara:tr-lang",
  register: "aksara:tr-register",
  model: "aksara:tr-model",
  output: "aksara:tr-output",
  mode: "aksara:tr-mode",
} as const;

function useStored<T extends string>(key: string, allowed: readonly T[], fallback: T) {
  const [value, setValue] = useState<T>(() => {
    const v = localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  });
  useEffect(() => localStorage.setItem(key, value), [key, value]);
  return [value, setValue] as const;
}

// ---------------------------------------------------------------------------
// Status per baris
// ---------------------------------------------------------------------------

type Row =
  | { state: "idle" }
  | { state: "pending" }
  | { state: "done"; text: string; edited?: boolean }
  | { state: "error"; message: string };

type Rows = Record<string, Row>;

type Source = { name?: string; text: string };

export default function TranslatePage({ notify }: { notify: Notify }) {
  // --- sumber ---
  const [source, setSource] = useState<Source | null>(null);
  const [format, setFormat] = useState<FormatId | null>(null);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // --- pengaturan ---
  const [lang, setLang] = useStored(STORAGE.lang, LANGUAGES.map((l) => l[0]), "auto");
  const [register, setRegister] = useStored<Register>(STORAGE.register, ["lemes", "loma"], "lemes");
  const [model, setModel] = useStored<ModelId>(STORAGE.model, MODELS.map((m) => m.id), "claude-opus-5-5");
  const [output, setOutput] = useStored<Output>(STORAGE.output, ["latin", "aksara", "both"], "latin");
  const [mode, setMode] = useStored<Mode>(STORAGE.mode, ["translate", "transliterate"], "translate");
  /** Mode transliterasi: file sudah berbahasa Sunda (Latin), cukup dibuat versi aksaranya. Tanpa internet. */
  const translit = mode === "transliterate";
  // Di mode transliterasi, "Latin" sama dengan file asli, jadi defaultnya aksara.
  const effectiveOutput: Output = translit && output === "latin" ? "aksara" : output;

  // --- API key ---
  const [keyStatus, setKeyStatus] = useState<KeyStatus | null>(null);
  const [keyDialog, setKeyDialog] = useState(false);

  // --- proses ---
  const [rows, setRows] = useState<Rows>({});
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [usage, setUsage] = useState({ input: 0, output: 0 });
  const [banner, setBanner] = useState<string | null>(null);
  const cancelRef = useRef(false);

  // --- tabel ---
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    if (desktopOnly) return;
    apiKeyStatus()
      .then(setKeyStatus)
      .catch(() => setKeyStatus({ configured: false, persistent: false, hint: null }));
  }, []);

  /** Muat teks sumber; format ditebak bila tidak ditentukan. */
  const load = useCallback((src: Source, forced?: FormatId) => {
    const fmt = forced ?? detectFormat(src.text, src.name);
    setSource(src);
    setFormat(fmt);
    setRows({});
    setUsage({ input: 0, output: 0 });
    setProgress({ done: 0, total: 0 });
    setBanner(null);
    setLimit(PAGE);
    setOnlyIssues(false);
    if (!fmt) {
      setParsed(null);
      setParseError("Format file tidak dikenali. Pilih formatnya secara manual.");
      return;
    }
    try {
      setParsed(parseFile(src.text, fmt));
      setParseError(null);
    } catch (e) {
      setParsed(null);
      setParseError(e instanceof FormatError || e instanceof Error ? e.message : String(e));
    }
  }, []);

  const reset = useCallback(() => {
    cancelRef.current = true;
    setSource(null);
    setFormat(null);
    setParsed(null);
    setParseError(null);
    setRows({});
    setBanner(null);
  }, []);

  const entries = parsed?.entries ?? [];

  // Ringkasan status & peringatan placeholder.
  const issues = useMemo(() => {
    const map = new Map<string, ReturnType<typeof checkPlaceholders>>();
    for (const e of entries) {
      const r = rows[e.id];
      if (r?.state === "done") {
        const issue = checkPlaceholders(e.source, r.text);
        if (issue) map.set(e.id, issue);
      }
    }
    return map;
  }, [entries, rows]);

  const counts = useMemo(() => {
    let done = 0;
    let failed = 0;
    for (const e of entries) {
      const s = rows[e.id]?.state;
      if (s === "done" || translit) done++;
      else if (s === "error") failed++;
    }
    return { done, failed, todo: entries.length - done };
  }, [entries, rows, translit]);

  const translations = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) {
      const r = rows[e.id];
      if (r?.state === "done") map.set(e.id, r.text);
      else if (translit) map.set(e.id, e.source);
    }
    return map;
  }, [entries, rows, translit]);

  // ------------------------------------------------------------------------
  // Menerjemahkan
  // ------------------------------------------------------------------------

  const translate = useCallback(
    async (targets: Entry[]) => {
      if (!targets.length || running) return;
      if (!keyStatus?.configured) {
        setKeyDialog(true);
        return;
      }
      cancelRef.current = false;
      setRunning(true);
      setBanner(null);
      setRows((prev) => {
        const next = { ...prev };
        for (const e of targets) next[e.id] = { state: "pending" };
        return next;
      });

      const queue = chunkEntries(targets);
      let done = 0;
      let fatal: BackendError | null = null;
      setProgress({ done: 0, total: targets.length });

      const markError = (chunk: Entry[], message: string) =>
        setRows((prev) => {
          const next = { ...prev };
          for (const e of chunk) next[e.id] = { state: "error", message };
          return next;
        });

      const worker = async () => {
        while (queue.length && !cancelRef.current && !fatal) {
          const chunk = queue.shift()!;
          try {
            const res = await translateBatch({
              items: chunk.map((e) => ({ id: e.id, key: e.key, text: e.source })),
              sourceLanguage: lang,
              register,
              model,
            });
            if (cancelRef.current) return;
            const missing = new Set(res.missing);
            setRows((prev) => {
              const next = { ...prev };
              for (const t of res.translations) next[t.id] = { state: "done", text: t.text };
              for (const id of missing) next[id] = { state: "error", message: "Tidak dikembalikan oleh Claude." };
              return next;
            });
            setUsage((u) => ({ input: u.input + res.inputTokens, output: u.output + res.outputTokens }));
            done += chunk.length;
          } catch (e) {
            const err = e instanceof BackendError ? e : new BackendError(String(e));
            if (err.code === "max_tokens" && chunk.length > 1) {
              // Jawaban terpotong: pecah dua lalu coba lagi.
              const half = Math.ceil(chunk.length / 2);
              queue.unshift(chunk.slice(0, half), chunk.slice(half));
              continue;
            }
            if (FATAL.has(err.code)) {
              fatal = err;
              queue.unshift(chunk);
              break;
            }
            markError(chunk, err.message);
            done += chunk.length;
          }
          setProgress({ done, total: targets.length });
        }
      };

      await Promise.all(Array.from({ length: CONCURRENCY }, worker));

      // Baris yang belum sempat dikirim kembali ke "idle".
      setRows((prev) => {
        const next = { ...prev };
        for (const e of targets) if (next[e.id]?.state === "pending") next[e.id] = { state: "idle" };
        return next;
      });
      setRunning(false);

      if (fatal) {
        const err = fatal as BackendError;
        setBanner(err.message);
        if (err.code === "no_key" || err.code === "auth") {
          apiKeyStatus().then(setKeyStatus).catch(() => {});
          setKeyDialog(true);
        }
      } else if (cancelRef.current) {
        notify("Terjemahan dibatalkan.");
      } else {
        notify("Terjemahan selesai.");
      }
    },
    [running, keyStatus, lang, register, model, notify],
  );

  const pendingTargets = useMemo(() => entries.filter((e) => rows[e.id]?.state !== "done"), [entries, rows]);
  const failedTargets = useMemo(() => entries.filter((e) => rows[e.id]?.state === "error"), [entries, rows]);

  const editRow = useCallback((id: string, text: string) => {
    setRows((prev) => ({ ...prev, [id]: { state: "done", text, edited: true } }));
  }, []);

  // ------------------------------------------------------------------------
  // Ekspor
  // ------------------------------------------------------------------------

  const render = useCallback(
    (kind: "latin" | "aksara") => {
      if (!parsed) return "";
      const map =
        kind === "latin"
          ? translations
          : new Map([...translations].map(([id, text]) => [id, toAksaraPreserving(text)] as const));
      return parsed.write(map, LOCALE[kind]);
    },
    [parsed, translations],
  );

  const save = useCallback(async () => {
    if (!parsed) return;
    const kinds: ("latin" | "aksara")[] = effectiveOutput === "both" ? ["latin", "aksara"] : [effectiveOutput];
    try {
      const saved: string[] = [];
      for (const kind of kinds) {
        const name = outputFileName(parsed.format, LOCALE[kind], source?.name);
        const path = await saveTextFile(name, render(kind));
        if (!path) break;
        saved.push(path.split(/[\\/]/).pop() ?? path);
      }
      if (saved.length) notify(`Tersimpan: ${saved.join(", ")}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    }
  }, [parsed, effectiveOutput, source, render, notify]);

  const copy = useCallback(async () => {
    if (effectiveOutput === "both") return;
    try {
      await copyText(render(effectiveOutput));
      notify("Isi file disalin");
    } catch {
      notify("Gagal menyalin ke clipboard", "error");
    }
  }, [effectiveOutput, render, notify]);

  // ------------------------------------------------------------------------

  const visible = useMemo(() => {
    const list = onlyIssues
      ? entries.filter((e) => rows[e.id]?.state === "error" || issues.has(e.id))
      : entries;
    return list;
  }, [entries, rows, issues, onlyIssues]);

  return (
    <>
      {/* Toolbar */}
      <nav
        aria-label="Pengaturan terjemahan"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-card/80 p-1.5 shadow-sm backdrop-blur"
      >
        <Group label="Mode">
          <Segmented
            value={mode}
            onChange={setMode}
            disabled={running}
            options={[
              ["translate", "Terjemahkan", "Terjemahkan nilai ke bahasa Sunda dengan Claude API"],
              ["transliterate", "Transliterasi", "File sudah berbahasa Sunda (Latin): buat versi aksara Sunda, tanpa internet"],
            ]}
          />
        </Group>

        <Divider />

        {translit ? (
          <p className="px-2 text-sm text-muted">
            Teks Latin bahasa Sunda diubah ke aksara Sunda langsung di perangkat ini, tanpa internet dan tanpa API key.
          </p>
        ) : (
        <>
        <Group label="Bahasa sumber">
          <Select label="Dari" value={lang} onChange={(v) => setLang(v as typeof lang)} disabled={running}>
            {LANGUAGES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </Group>

        <Divider />

        <Group label="Ragam bahasa">
          <Segmented
            value={register}
            onChange={setRegister}
            disabled={running}
            options={[
              ["lemes", "Lemes", "Basa Sunda lemes (sopan) — cocok untuk menyapa pengguna"],
              ["loma", "Loma", "Basa Sunda loma (akrab, santai)"],
            ]}
          />
        </Group>

        <Divider />

        <Group label="Model">
          <Select label="Model" value={model} onChange={(v) => setModel(v as ModelId)} disabled={running}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id} title={m.hint}>
                {m.label}
              </option>
            ))}
          </Select>
        </Group>

        <Divider />

        <ToolButton
          title={keyStatus?.configured ? `API key: ${keyStatus.hint ?? "tersimpan"}` : "Atur API key Claude"}
          onClick={() => setKeyDialog(true)}
          disabled={desktopOnly}
          wide
        >
          <IconKey />
          <span className={keyStatus?.configured ? "" : "text-accent"}>
            {keyStatus?.configured ? "API key" : "Isi API key"}
          </span>
          <span className={`size-2 rounded-full ${keyStatus?.configured ? "bg-teal" : "bg-accent"}`} />
        </ToolButton>

        </>
        )}

        <div className="flex-1" />

        {translit ? null : running ? (
          <>
            <span className="px-2 text-sm text-muted tabular-nums" aria-live="polite">
              {progress.done}/{progress.total}
            </span>
            <ToolButton title="Batalkan terjemahan" onClick={() => (cancelRef.current = true)} wide>
              <IconStop />
              Batalkan
            </ToolButton>
          </>
        ) : (
          <>
            {counts.failed > 0 && counts.failed < counts.todo && (
              <ToolButton title="Terjemahkan ulang yang gagal saja" onClick={() => translate(failedTargets)} wide>
                <IconRetry />
                Coba lagi yang gagal ({counts.failed})
              </ToolButton>
            )}
            <ToolButton
              title="Terjemahkan string yang belum diterjemahkan"
              onClick={() => translate(pendingTargets)}
              disabled={!parsed || desktopOnly || pendingTargets.length === 0}
              wide
              accent
            >
              <IconSpark />
              {parsed && counts.done > 0 && pendingTargets.length > 0
                ? `Terjemahkan sisa (${pendingTargets.length})`
                : "Terjemahkan"}
            </ToolButton>
          </>
        )}
      </nav>

      {desktopOnly && !translit && (
        <Notice tone="info">
          Terjemahan butuh aplikasi desktop (API key disimpan di keychain sistem). Di browser kamu hanya bisa melihat isi
          file.
        </Notice>
      )}
      {banner && (
        <Notice tone="error" onClose={() => setBanner(null)}>
          {banner}
        </Notice>
      )}

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
        {!source ? (
          <SourcePicker onLoad={load} notify={notify} />
        ) : (
          <>
            {/* Kepala: file & format */}
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
              <span className="size-2 rounded-full bg-teal" />
              <h2 className="max-w-[40ch] truncate text-sm font-semibold" title={source.name}>
                {source.name ?? "Teks tempelan"}
              </h2>
              <Select
                label="Format"
                value={format ?? ""}
                onChange={(v) => load(source, v as FormatId)}
                disabled={running}
              >
                {!format && <option value="">Pilih format…</option>}
                {(Object.keys(FORMATS) as FormatId[]).map((id) => (
                  <option key={id} value={id}>
                    {FORMATS[id].label}
                  </option>
                ))}
              </Select>
              {parsed && (
                <span className="text-xs text-muted tabular-nums">
                  {entries.length} string{!translit && ` · ${counts.done} diterjemahkan`}
                  {counts.failed > 0 && <span className="text-red-600 dark:text-red-400"> · {counts.failed} gagal</span>}
                  {issues.size > 0 && <span className="text-accent"> · {issues.size} peringatan</span>}
                </span>
              )}
              <div className="flex-1" />
              {(counts.failed > 0 || issues.size > 0) && (
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={onlyIssues}
                    onChange={(e) => setOnlyIssues(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Hanya yang bermasalah
                </label>
              )}
              <ToolButton title="Tutup file" onClick={reset} disabled={running}>
                <IconX />
              </ToolButton>
            </div>

            {parseError ? (
              <div className="grid flex-1 place-items-center p-8 text-center">
                <div className="flex max-w-md flex-col items-center gap-3">
                  <span className="text-red-600 dark:text-red-400">
                    <IconAlert />
                  </span>
                  <p className="text-sm">{parseError}</p>
                </div>
              </div>
            ) : (
              <EntryTable
                entries={visible.slice(0, limit)}
                translit={translit}
                rows={rows}
                issues={issues}
                onEdit={editRow}
                disabled={running}
                more={visible.length > limit ? visible.length - limit : 0}
                onMore={() => setLimit((l) => l + PAGE)}
              />
            )}

            {/* Kaki: ekspor */}
            {parsed && (
              <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5">
                <Segmented
                  value={effectiveOutput}
                  onChange={setOutput}
                  options={[
                    ...(translit
                      ? []
                      : [["latin", "Latin", `Bahasa Sunda huruf Latin (${LOCALE.latin})`] as [Output, string, string]]),
                    ["aksara", "Aksara Sunda", `Bahasa Sunda aksara Sunda (${LOCALE.aksara})`],
                    [
                      "both",
                      "Keduanya",
                      translit
                        ? "Simpan dua file: Latin (dengan suntinganmu) dan aksara Sunda"
                        : "Simpan dua file: Latin dan aksara Sunda",
                    ],
                  ]}
                />
                <span className="truncate text-xs text-muted">
                  {(effectiveOutput === "both" ? (["latin", "aksara"] as const) : [effectiveOutput]).map((k) =>
                    outputFileName(parsed.format, LOCALE[k], source.name),
                  ).join(" + ")}
                  {counts.todo > 0 && counts.done > 0 && ` · ${counts.todo} string memakai teks sumber`}
                </span>
                {usage.input + usage.output > 0 && (
                  <span
                    className="text-xs text-muted tabular-nums"
                    title="Token yang dipakai sesi ini (masuk / keluar)"
                  >
                    · {usage.input.toLocaleString("id-ID")} / {usage.output.toLocaleString("id-ID")} token
                  </span>
                )}
                <div className="flex-1" />
                <ToolButton
                  title={effectiveOutput === "both" ? "Pilih Latin atau Aksara Sunda untuk menyalin" : "Salin isi file hasil"}
                  onClick={copy}
                  disabled={!counts.done || effectiveOutput === "both" || running}
                  wide
                >
                  <IconCopy />
                  Salin isi
                </ToolButton>
                <ToolButton
                  title="Simpan file hasil terjemahan"
                  onClick={save}
                  disabled={!counts.done || desktopOnly || running}
                  wide
                  accent
                >
                  <IconSave />
                  {effectiveOutput === "both" ? "Simpan 2 file" : "Simpan file"}
                </ToolButton>
              </div>
            )}
          </>
        )}
      </main>

      {keyDialog && (
        <KeyDialog
          status={keyStatus}
          onClose={() => setKeyDialog(false)}
          onChange={(s) => {
            setKeyStatus(s);
            setBanner(null);
          }}
          notify={notify}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Memilih sumber: file atau tempel teks
// ---------------------------------------------------------------------------

function SourcePicker({ onLoad, notify }: { onLoad: (src: Source) => void; notify: Notify }) {
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const readFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        notify("File terlalu besar (maks. 10 MB).", "error");
        return;
      }
      onLoad({ name: file.name, text: await file.text() });
    },
    [onLoad, notify],
  );

  if (mode === "paste") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-line px-5 py-3">
          <span className="size-2 rounded-full bg-accent" />
          <h2 className="text-sm font-semibold">Tempel isi file</h2>
          <span className="text-xs text-muted">JSON, strings.xml, XLIFF, .resx, YAML, .properties, atau .po</span>
          <div className="flex-1" />
          <ToolButton title="Kembali ke pilih file" onClick={() => setMode("file")} wide>
            <IconUpload />
            Pilih file
          </ToolButton>
          <ToolButton title="Muat teks" onClick={() => onLoad({ text })} disabled={!text.trim()} wide accent>
            Muat
          </ToolButton>
        </div>
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          placeholder={'{\n  "greeting": "Halo, {name}!",\n  "save": "Simpan"\n}'}
          className="min-h-0 flex-1 resize-none bg-transparent px-5 py-4 font-mono text-sm outline-none placeholder:text-muted/60"
        />
      </div>
    );
  }

  return (
    <div
      className={`m-4 grid flex-1 place-items-center rounded-2xl border-2 border-dashed transition ${
        over ? "border-accent bg-accent-soft/50" : "border-line"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        readFile(e.dataTransfer.files[0]);
      }}
    >
      <div className="flex max-w-lg flex-col items-center gap-4 p-6 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
          <IconUpload />
        </div>
        <div>
          <p className="font-semibold">Seret file terjemahan ke sini</p>
          <p className="mt-1 text-sm text-muted">
            JSON / ARB, Android strings.xml, XLIFF, .NET .resx, YAML, .properties, gettext .po. Hanya nilai yang
            diterjemahkan; kunci, placeholder, dan struktur file tetap utuh.
          </p>
        </div>
        <div className="flex gap-2">
          <ToolButton title="Pilih file" onClick={() => inputRef.current?.click()} wide accent>
            <IconUpload />
            Pilih file
          </ToolButton>
          <ToolButton title="Tempel isi file" onClick={() => setMode("paste")} wide>
            <IconCopy />
            Tempel teks
          </ToolButton>
        </div>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept=".json,.arb,.xml,.xlf,.xliff,.resx,.resw,.yml,.yaml,.properties,.po,.pot"
          onChange={(e) => {
            readFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tabel string
// ---------------------------------------------------------------------------

function EntryTable(props: {
  entries: Entry[];
  translit: boolean;
  rows: Rows;
  issues: Map<string, ReturnType<typeof checkPlaceholders>>;
  onEdit: (id: string, text: string) => void;
  disabled: boolean;
  more: number;
  onMore: () => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-card text-left text-xs font-semibold tracking-wide text-muted uppercase">
          <tr className="border-b border-line">
            <th className="w-[18%] px-5 py-2">Kunci</th>
            {!props.translit && <th className="w-[27%] px-3 py-2">Sumber</th>}
            <th className={`${props.translit ? "w-[41%]" : "w-[30%]"} px-3 py-2`}>
              {props.translit ? "Latin" : "Terjemahan"}
            </th>
            <th className={`${props.translit ? "w-[41%]" : "w-[25%]"} px-3 py-2 pr-5`}>Aksara Sunda</th>
          </tr>
        </thead>
        <tbody>
          {props.entries.map((e) => (
            <EntryRow
              key={e.id}
              entry={e}
              translit={props.translit}
              row={props.rows[e.id] ?? (props.translit ? { state: "done", text: e.source } : { state: "idle" })}
              issue={props.issues.get(e.id) ?? null}
              onEdit={props.onEdit}
              disabled={props.disabled}
            />
          ))}
        </tbody>
      </table>
      {props.more > 0 && (
        <div className="flex justify-center p-4">
          <ToolButton title="Tampilkan lebih banyak" onClick={props.onMore} wide>
            Tampilkan {Math.min(props.more, PAGE)} lagi ({props.more} tersisa)
          </ToolButton>
        </div>
      )}
    </div>
  );
}

function EntryRow(props: {
  entry: Entry;
  translit: boolean;
  row: Row;
  issue: ReturnType<typeof checkPlaceholders>;
  onEdit: (id: string, text: string) => void;
  disabled: boolean;
}) {
  const { entry, row, issue } = props;
  const [editing, setEditing] = useState(false);
  const text = row.state === "done" ? row.text : "";

  return (
    <tr className="border-b border-line/70 align-top last:border-0 hover:bg-paper/40">
      <td className="truncate px-5 py-2.5 font-mono text-xs text-muted" title={entry.key}>
        {entry.key}
      </td>
      {!props.translit && <td className="px-3 py-2.5 break-words whitespace-pre-wrap select-text">{entry.source}</td>}
      <td className="px-3 py-2">
        {editing ? (
          <textarea
            autoFocus
            defaultValue={text}
            rows={Math.min(8, Math.max(2, Math.ceil(Math.max(text.length, entry.source.length) / 40)))}
            onBlur={(e) => {
              setEditing(false);
              if (e.target.value !== text) props.onEdit(entry.id, e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setEditing(false);
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.blur();
            }}
            className="w-full resize-y rounded-lg border border-accent bg-paper/50 px-2 py-1 outline-none"
          />
        ) : (
          <button
            type="button"
            disabled={props.disabled}
            onClick={() => setEditing(true)}
            title="Klik untuk mengubah"
            className="block min-h-8 w-full rounded-lg px-2 py-0.5 text-left break-words whitespace-pre-wrap hover:bg-accent-soft/60 disabled:hover:bg-transparent"
          >
            <Cell row={row} />
          </button>
        )}
        {issue && (
          <p className="mt-1 flex items-start gap-1 px-2 text-xs text-accent">
            <span className="shrink-0 scale-75">
              <IconAlert />
            </span>
            <span>
              {issue.missing.length > 0 && <>Hilang: {issue.missing.map((t) => <Code key={t}>{t}</Code>)} </>}
              {issue.extra.length > 0 && <>Tambahan: {issue.extra.map((t) => <Code key={t}>{t}</Code>)}</>}
            </span>
          </p>
        )}
      </td>
      <td className="px-3 py-2.5 pr-5 font-sunda text-base leading-relaxed break-words whitespace-pre-wrap text-teal select-text">
        {text && toAksaraPreserving(text)}
      </td>
    </tr>
  );
}

function Cell({ row }: { row: Row }) {
  switch (row.state) {
    case "done":
      return (
        <>
          {row.text}
          {row.edited && <span className="ml-1.5 text-[10px] font-semibold text-muted uppercase">diubah</span>}
        </>
      );
    case "pending":
      return <span className="inline-block h-3 w-24 animate-pulse rounded bg-line" aria-label="Sedang diterjemahkan" />;
    case "error":
      return <span className="text-xs text-red-600 dark:text-red-400">{row.message}</span>;
    default:
      return <span className="text-muted/50">—</span>;
  }
}

const Code = ({ children }: { children: ReactNode }) => (
  <code className="mr-1 rounded bg-accent-soft px-1 font-mono">{children}</code>
);

// ---------------------------------------------------------------------------
// Dialog API key
// ---------------------------------------------------------------------------

function KeyDialog(props: {
  status: KeyStatus | null;
  onClose: () => void;
  onChange: (s: KeyStatus) => void;
  notify: Notify;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { status, onClose, onChange, notify } = props;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async () => {
    const key = value.trim();
    if (!key) return;
    if (!key.startsWith("sk-ant-")) {
      setError("API key Claude biasanya diawali “sk-ant-”. Periksa lagi yang kamu tempel.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const s = await setApiKey(key);
      onChange(s);
      notify(s.persistent ? "API key tersimpan di keychain" : "API key dipakai untuk sesi ini saja");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteApiKey();
      onChange({ configured: false, persistent: false, hint: null });
      notify("API key dihapus");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-ink/30 p-6 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        role="dialog"
        aria-modal
        aria-labelledby="key-title"
        className="flex w-full max-w-lg flex-col gap-4 rounded-3xl border border-line bg-card p-6 shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
            <IconKey />
          </div>
          <h2 id="key-title" className="flex-1 text-lg font-bold">
            API key Claude
          </h2>
          <ToolButton title="Tutup" onClick={onClose}>
            <IconX />
          </ToolButton>
        </div>

        <p className="text-sm text-muted">
          Terjemahan memakai Claude API dengan API key milikmu sendiri, jadi biayanya ditagihkan ke akun Claude Console
          kamu. Key disimpan di keychain sistem operasi dan hanya dikirim ke api.anthropic.com.
        </p>

        <div className="flex items-center gap-2 rounded-xl bg-paper/60 px-3 py-2 text-sm">
          <span className="text-muted">Buat key di</span>
          <code className="flex-1 truncate font-mono text-xs select-text">{CONSOLE_URL}</code>
          <ToolButton
            title="Salin alamat"
            onClick={() =>
              copyText(CONSOLE_URL)
                .then(() => notify("Alamat disalin"))
                .catch(() => notify("Gagal menyalin", "error"))
            }
          >
            <IconCopy />
          </ToolButton>
        </div>

        {status?.configured && (
          <p className="flex items-center gap-2 text-sm">
            <span className="size-2 rounded-full bg-teal" />
            {status.persistent ? "Tersimpan di keychain" : "Hanya untuk sesi ini (keychain tidak tersedia)"}
            {status.hint && <code className="font-mono text-xs text-muted">{status.hint}</code>}
          </p>
        )}

        <input
          type="password"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={status?.configured ? "Ganti dengan key baru…" : "sk-ant-…"}
          className="h-11 rounded-xl border border-line bg-paper/40 px-3 font-mono text-sm outline-none select-text focus:border-accent"
        />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex items-center gap-2">
          {status?.configured && (
            <ToolButton title="Hapus API key" onClick={remove} disabled={busy} wide>
              Hapus key
            </ToolButton>
          )}
          <div className="flex-1" />
          <ToolButton title="Batal" onClick={onClose} wide>
            Batal
          </ToolButton>
          <ToolButton title="Simpan API key" type="submit" onClick={() => {}} disabled={busy || !value.trim()} wide accent>
            Simpan
          </ToolButton>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kontrol kecil
// ---------------------------------------------------------------------------

function Select(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex h-9 items-center gap-2 rounded-xl px-2 text-sm hover:bg-accent-soft/60">
      <span className="text-muted">{props.label}</span>
      <select
        value={props.value}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.value)}
        className="bg-transparent font-medium outline-none disabled:opacity-50"
      >
        {props.children}
      </select>
    </label>
  );
}

function Segmented<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: [T, string, string][];
  disabled?: boolean;
}) {
  return (
    <div className="flex gap-0.5 rounded-xl bg-paper/70 p-0.5">
      {props.options.map(([id, label, title]) => (
        <button
          key={id}
          type="button"
          title={title}
          aria-pressed={props.value === id}
          disabled={props.disabled}
          onClick={() => props.onChange(id)}
          className={`h-8 rounded-[10px] px-3 text-sm font-medium transition disabled:opacity-50 ${
            props.value === id ? "bg-card text-accent shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Notice(props: { tone: "info" | "error"; onClose?: () => void; children: ReactNode }) {
  const color =
    props.tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
      : "border-line bg-teal-soft text-teal";
  return (
    <div role={props.tone === "error" ? "alert" : "note"} className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm ${color}`}>
      <IconAlert />
      <span className="flex-1">{props.children}</span>
      {props.onClose && (
        <button type="button" onClick={props.onClose} aria-label="Tutup" className="opacity-70 hover:opacity-100">
          <IconX />
        </button>
      )}
    </div>
  );
}
