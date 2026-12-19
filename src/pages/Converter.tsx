import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { latinToSunda, sundaToLatin } from "../lib/aksara-sunda";
import { copyPng, copyText } from "../lib/clipboard";
import { renderTextToPng } from "../lib/render-image";
import {
  Divider,
  Group,
  IconCopy,
  IconImage,
  IconMinus,
  IconPlus,
  IconSwap,
  IconTrash,
  ToolButton,
} from "../components/ui";
import type { Notify } from "../App";

const MIN_SIZE = 12;
const MAX_SIZE = 72;
const DEFAULT_SIZE = 22;
/** Aksara Sunda tampak lebih kecil dari Latin pada ukuran px yang sama. */
const SUNDA_SCALE = 1.25;

const STORAGE = { size: "aksara:size", latin: "aksara:latin" } as const;

export const TITLE_SUNDA = latinToSunda("aksara sunda");
const PLACEHOLDER_LATIN = "Ketik tulisan Latin di dieu…\nContoh: Sampurasun, kumaha damang?";
const PLACEHOLDER_SUNDA = latinToSunda("sampurasun, kumaha damang?");

function readStoredSize(): number {
  const n = Number(localStorage.getItem(STORAGE.size));
  return Number.isFinite(n) && n >= MIN_SIZE && n <= MAX_SIZE ? n : DEFAULT_SIZE;
}

export default function ConverterPage({ notify, active }: { notify: Notify; active: boolean }) {
  const [latin, setLatin] = useState(() => localStorage.getItem(STORAGE.latin) ?? "");
  const [sunda, setSunda] = useState(() => latinToSunda(latin));
  const [size, setSize] = useState(readStoredSize);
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
    if (!active) return;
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
  }, [changeSize, active]);

  const empty = latin.length === 0 && sunda.length === 0;

  return (
    <>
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
    </>
  );
}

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
