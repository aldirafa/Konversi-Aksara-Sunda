import { invoke, isTauri } from "@tauri-apps/api/core";

/** Perintah Rust untuk fitur terjemahan (lihat src-tauri/src). */

export type KeyStatus = { configured: boolean; persistent: boolean; hint: string | null };

export type TranslateItem = { id: string; key: string; text: string };

export type TranslateResult = {
  translations: { id: string; text: string }[];
  missing: string[];
  model: string;
  inputTokens: number;
  outputTokens: number;
};

export const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", hint: "Kualitas terbaik (default)" },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", hint: "Lebih cepat & lebih murah" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", hint: "Paling cepat & paling murah" },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];

export const desktopOnly = !isTauri();

/**
 * Kesalahan dari Rust. `code` untuk terjemahan: no_key, auth, permission,
 * payment, rate_limit, not_found, bad_request, server, timeout, network,
 * refusal, max_tokens, parse, unknown_model. Selain itu: "error".
 */
export class BackendError extends Error {
  constructor(
    message: string,
    readonly code: string = "error",
  ) {
    super(message);
  }
}

function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (desktopOnly) return Promise.reject(new BackendError("Fitur ini hanya tersedia di aplikasi desktop.", "desktop_only"));
  return invoke<T>(cmd, args).catch((err) => {
    if (typeof err === "string") throw new BackendError(err);
    if (err && typeof err === "object" && "message" in err) {
      throw new BackendError(String(err.message), "code" in err ? String(err.code) : "error");
    }
    throw new BackendError(String(err));
  });
}

export const apiKeyStatus = () => call<KeyStatus>("api_key_status");
export const setApiKey = (key: string) => call<KeyStatus>("set_api_key", { key });
export const deleteApiKey = () => call<void>("delete_api_key");

export const translateBatch = (request: {
  items: TranslateItem[];
  sourceLanguage: string;
  register: "lemes" | "loma";
  model: ModelId;
}) => call<TranslateResult>("translate_batch", { request });

/** Membuka dialog simpan. Mengembalikan path, atau null bila dibatalkan. */
export const saveTextFile = (fileName: string, contents: string) =>
  call<string | null>("save_text_file", { fileName, contents });
