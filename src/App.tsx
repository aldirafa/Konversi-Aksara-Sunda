import { useCallback, useEffect, useState } from "react";
import { IconAlert, IconCheck } from "./components/ui";
import ConverterPage, { TITLE_SUNDA } from "./pages/Converter";
import TranslatePage from "./pages/Translate";

type Toast = { id: number; message: string; tone: "ok" | "error" };
export type Notify = (message: string, tone?: Toast["tone"]) => void;

type Tab = "convert" | "translate";
const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: "convert", label: "Konversi", hint: "Konversi Latin ⇄ Aksara Sunda, langsung saat mengetik." },
  { id: "translate", label: "Terjemah i18n", hint: "Terjemahkan file JSON, XML, YAML, dan lainnya ke bahasa Sunda (eksperimental)." },
];
const TAB_KEY = "aksara:tab";

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem(TAB_KEY) === "translate" ? "translate" : "convert"));
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => localStorage.setItem(TAB_KEY, tab), [tab]);

  const notify = useCallback<Notify>((message, tone = "ok") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === "error" ? 4000 : 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const hint = TABS.find((t) => t.id === tab)!.hint;

  return (
    <div className="bg-weave flex h-full flex-col gap-4 p-6 text-ink">
      <header className="flex items-center gap-4">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent font-sunda text-2xl text-card shadow-lg shadow-accent/25">
          ᮃ
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-baseline gap-3 text-xl font-bold tracking-tight">
            Aksara Sunda
            <span className="font-sunda text-lg font-normal text-teal">{TITLE_SUNDA}</span>
          </h1>
          <p className="truncate text-sm text-muted">{hint}</p>
        </div>

        <nav
          role="tablist"
          aria-label="Halaman"
          className="flex shrink-0 gap-1 rounded-2xl border border-line bg-card/80 p-1 shadow-sm backdrop-blur"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`h-9 rounded-xl px-4 text-sm font-semibold transition ${
                tab === t.id ? "bg-ink text-card shadow-sm" : "text-muted hover:bg-accent-soft hover:text-accent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Kedua halaman tetap terpasang supaya isinya tidak hilang saat pindah tab. */}
      <div className={tab === "convert" ? "contents" : "hidden"}>
        <ConverterPage notify={notify} active={tab === "convert"} />
      </div>
      <div className={tab === "translate" ? "contents" : "hidden"}>
        <TranslatePage notify={notify} />
      </div>

      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`animate-toast fixed bottom-6 left-1/2 z-50 flex max-w-[80vw] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white shadow-xl ${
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
