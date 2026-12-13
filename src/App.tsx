import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { latinToSunda, sundaToLatin } from "./lib/aksara-sunda";
import { copyPng, copyText } from "./lib/clipboard";
import { renderTextToPng } from "./lib/render-image";

const MIN_SIZE = 12;
const MAX_SIZE = 72;
const DEFAULT_SIZE = 22;
/** Aksara Sunda tampak lebih kecil dari Latin pada ukuran px yang sama. */
const SUNDA_SCALE = 1.25;

const STORAGE = { size: "aksara:size", latin: "aksara:latin" } as const;

const TITLE_SUNDA = latinToSunda("aksara sunda");
const PLACEHOLDER_LATIN = "Ketik tulisan Latin di dieu…\nContoh: Sampurasun, kumaha damang?";
const PLACEHOLDER_SUNDA = latinToSunda("sampurasun, kumaha damang?");

type Toast = { id: number; message: string; tone: "ok" | "error" };

function readStoredSize(): number {
  const n = Number(localStorage.getItem(STORAGE.size));
  return Number.isFinite(n) && n >= MIN_SIZE && n <= MAX_SIZE ? n : DEFAULT_SIZE;
}

export default function App() {
  const [latin, setLatin] = useState(() => localStorage.getItem(STORAGE.latin) ?? "");
  const [sunda, setSunda] = useState(() => latinToSunda(latin));
  const [size, setSize] = useState(readStoredSize);
  const [toast, setToast] = useState<Toast | null>(null);
  const latinRef = useRef<HTMLTextAreaElement>(null);
  const sundaRef = useRef<HTMLTextAreaElement>(null);

  const sundaSize = Math.round(size * SUNDA_SCALE);

  useEffect(() => localStorage.setItem(STORAGE.size, String(size)), [size]);
  useEffect(() => localStorage.setItem(STORAGE.latin, latin), [latin]);

  const onLatinChange = useCallback((value: string) => {
    setLatin(value);
    setSunda(latinToSunda(value));
  }, []);

  const onSundaChange = useCallback((value: string) => {
    setSunda(value);
    setLatin(sundaToLatin(value));
  }, []);

  const notify = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const changeSize = useCallback((delta: number) => {
    setSize((s) => Math.min(MAX_SIZE, Math.max(MIN_SIZE, s + delta)));
  }, []);

  const insertCurek = useCallback(() => {
    const el = latinRef.current;
    if (!el) return;
    el.focus();
    // execCommand menjaga riwayat undo (⌘Z) bawaan textarea.
    if (!document.execCommand("insertText", false, "é")) {
      const { selectionStart: start, selectionEnd: end, value } = el;
      onLatinChange(value.slice(0, start) + "é" + value.slice(end));
      requestAnimationFrame(() => el.setSelectionRange(start + 1, start + 1));
    }
  }, [onLatinChange]);

  const run = useCallback(
    async (action: () => Promise<void>, success: string) => {
      try {
        await action();
        notify(success);
      } catch (err) {
        console.error(err);
        notify("Gagal menyalin ke clipboard", "error");
      }
    },
    [notify],
  );

  const copyLatin = () => run(() => copyText(latin), "Teks Latin disalin");
  const copySunda = () => run(() => copyText(sunda), "Aksara Sunda disalin");
  const copySundaImage = () => {
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
    const card = getComputedStyle(document.documentElement).getPropertyValue("--card").trim();
    const png = renderTextToPng(sunda, {
      fontSize: Math.max(sundaSize, 28),
      color: ink,
      background: card,
    });
    return run(() => copyPng(png), "Gambar aksara Sunda disalin");
  };
  const clearAll = () => {
    onLatinChange("");
    latinRef.current?.focus();
  };

  // Pintasan: ⌘/Ctrl + =, -, 0 untuk ukuran huruf
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (e.key === "=" || e.key === "+") changeSize(2);
      else if (e.key === "-") changeSize(-2);
      else if (e.key === "0") setSize(DEFAULT_SIZE);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changeSize]);

  const empty = latin.length === 0 && sunda.length === 0;

  return (
    <div className="bg-weave flex h-full flex-col gap-4 p-6 text-ink">
      {/* Header */}
      <header className="flex items-center gap-4">
        <div className="grid size-12 place-items-center rounded-2xl bg-accent font-sunda text-2xl text-card shadow-lg shadow-accent/25">
          ᮃ
        </div>
        <div className="min-w-0">
          <h1 className="flex items-baseline gap-3 text-xl font-bold tracking-tight">
            Aksara Sunda
            <span className="font-sunda text-lg font-normal text-teal">{TITLE_SUNDA}</span>
          </h1>
          <p className="text-sm text-muted">Konversi Latin ⇄ Aksara Sunda, langsung saat mengetik.</p>
        </div>
      </header>

      {/* Toolbar */}
      <nav
        aria-label="Alat"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-card/80 p-1.5 shadow-sm backdrop-blur"
      >
        <Group label="Ukuran huruf">
          <ToolButton title="Perkecil huruf (⌘ −)" onClick={() => changeSize(-2)} disabled={size <= MIN_SIZE}>
            <IconMinus />
          </ToolButton>
          <span className="w-12 text-center text-sm font-semibold tabular-nums" aria-live="polite">
            {size}
            <span className="text-muted">px</span>
          </span>
          <ToolButton title="Perbesar huruf (⌘ +)" onClick={() => changeSize(2)} disabled={size >= MAX_SIZE}>
            <IconPlus />
          </ToolButton>
        </Group>

        <Divider />

        <ToolButton title="Sisipkan é (curek) di kotak Latin" onClick={insertCurek} wide>
          <span className="text-lg leading-none font-semibold">é</span>
          <span>Curek</span>
        </ToolButton>

        <Divider />

        <ToolButton title="Salin teks Latin" onClick={copyLatin} disabled={!latin} wide>
          <IconCopy />
          <span>Salin Latin</span>
        </ToolButton>
        <ToolButton title="Salin teks aksara Sunda" onClick={copySunda} disabled={!sunda} wide>
          <IconCopy />
          <span>Salin Sunda</span>
        </ToolButton>
        <ToolButton title="Salin aksara Sunda sebagai gambar PNG" onClick={copySundaImage} disabled={!sunda.trim()} wide accent>
          <IconImage />
          <span>Salin sebagai Gambar</span>
        </ToolButton>

        <div className="flex-1" />

        <ToolButton title="Kosongkan kedua kotak" onClick={clearAll} disabled={empty} wide>
          <IconTrash />
          <span>Bersihkan</span>
        </ToolButton>
      </nav>

      {/* Panels */}
      <main className="relative grid min-h-0 flex-1 grid-cols-2 gap-5">
        <Panel
          label="Latin"
          hint={`${[...latin].length} karakter`}
          tone="accent"
          textareaRef={latinRef}
          value={latin}
          onChange={onLatinChange}
          placeholder={PLACEHOLDER_LATIN}
          className="font-sans"
          style={{ fontSize: size, lineHeight: 1.6 }}
          autoFocus
        />
        <Panel
          label="Aksara Sunda"
          badge={TITLE_SUNDA}
          hint={`${[...sunda].length} karakter`}
          tone="teal"
          textareaRef={sundaRef}
          value={sunda}
          onChange={onSundaChange}
          placeholder={PLACEHOLDER_SUNDA}
          className="font-sunda"
          style={{ fontSize: sundaSize, lineHeight: 1.9 }}
        />

        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-card text-muted shadow-md"
        >
          <IconSwap />
        </div>
      </main>

      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`animate-toast fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-xl ${
            toast.tone === "ok" ? "bg-teal-700 dark:bg-teal-600" : "bg-red-600"
          }`}
        >
          {toast.tone === "ok" ? <IconCheck /> : <IconAlert />}
          {toast.message}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Komponen kecil
// ---------------------------------------------------------------------------

function Panel(props: {
  label: string;
  badge?: string;
  hint: string;
  tone: "accent" | "teal";
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className: string;
  style: CSSProperties;
  autoFocus?: boolean;
}) {
  const dot = props.tone === "accent" ? "bg-accent" : "bg-teal";
  const ring = props.tone === "accent" ? "focus-within:border-accent/60 focus-within:ring-accent/15" : "focus-within:border-teal/60 focus-within:ring-teal/15";
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-sm ring-4 ring-transparent transition ${ring}`}
    >
      <div className="flex items-center gap-2 border-b border-line px-5 py-3">
        <span className={`size-2 rounded-full ${dot}`} />
        <h2 className="text-sm font-semibold tracking-wide">{props.label}</h2>
        {props.badge && <span className="font-sunda text-sm text-muted">{props.badge}</span>}
        <span className="ml-auto text-xs text-muted tabular-nums">{props.hint}</span>
      </div>
      <textarea
        ref={props.textareaRef}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        autoComplete="off"
        autoFocus={props.autoFocus}
        aria-label={props.label}
        className={`min-h-0 flex-1 resize-none bg-transparent px-5 py-4 outline-none placeholder:text-muted/60 ${props.className}`}
        style={props.style}
      />
    </section>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      {children}
    </div>
  );
}

function Divider() {
  return <div className="mx-1 h-6 w-px bg-line" />;
}

function ToolButton(props: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  wide?: boolean;
  accent?: boolean;
  children: ReactNode;
}) {
  const base =
    "inline-flex h-9 items-center justify-center gap-2 rounded-xl text-sm font-medium transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";
  const size = props.wide ? "px-3" : "w-9";
  const color = props.accent
    ? "bg-accent text-card shadow-sm shadow-accent/30 hover:brightness-110"
    : "text-ink hover:bg-accent-soft hover:text-accent";
  return (
    <button
      type="button"
      title={props.title}
      aria-label={props.title}
      onClick={props.onClick}
      // Jangan curi fokus dari textarea (posisi kursor untuk é tetap terjaga).
      onMouseDown={(e) => e.preventDefault()}
      disabled={props.disabled}
      className={`${base} ${size} ${color}`}
    >
      {props.children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Ikon (inline SVG, stroke mengikuti currentColor)
// ---------------------------------------------------------------------------

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const IconMinus = () => (
  <Svg>
    <path d="M5 12h14" />
  </Svg>
);
const IconPlus = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
const IconCopy = () => (
  <Svg>
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  </Svg>
);
const IconImage = () => (
  <Svg>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="9" cy="9" r="1.8" />
    <path d="m21 15-4.5-4.5L6 21" />
  </Svg>
);
const IconTrash = () => (
  <Svg>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </Svg>
);
const IconSwap = () => (
  <Svg>
    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
  </Svg>
);
const IconCheck = () => (
  <Svg>
    <path d="m5 12 5 5L20 7" />
  </Svg>
);
const IconAlert = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </Svg>
);
