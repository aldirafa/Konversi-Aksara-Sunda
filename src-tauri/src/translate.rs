//! Terjemahan string UI ke bahasa Sunda dengan Claude API.
//!
//! Frontend memecah file menjadi kelompok kecil dan memanggil
//! [`translate_batch`] satu kelompok per panggilan, sehingga progres dan
//! pembatalan diatur di frontend. API key tidak pernah keluar dari sisi Rust.

use anthropic::types::beta::messages::{
    BetaEffortLevel, BetaFallbacksParam, BetaMessageParam, BetaOutputConfig, BetaStopReason,
    MessageCreateParams,
};
use anthropic::{ApiErrorKind, CallError, Client};
use serde::{Deserialize, Serialize};

use crate::secrets::{SessionKey, current_key};

/// Model yang boleh dipilih di pengaturan. Default: Claude Opus 5.5.
const MODELS: [&str; 3] = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"];

const SYSTEM_PROMPT: &str = r#"You translate user-interface strings of a software application into Sundanese (basa Sunda), written in Latin script with standard Sundanese spelling: "é" for the taling vowel, "e" for the pepet vowel, and "eu".

The user message is JSON with:
- "source_language": the language of the strings, or "auto" to detect it per string.
- "register": "lemes" for polite Sundanese (undak-usuk lemes, as used when addressing app users respectfully) or "loma" for casual, friendly Sundanese.
- "items": strings to translate. "key" is the string's identifier in the app and is context only: never translate or output it.

Rules for every "text":
1. Copy these exactly, unchanged and in a sensible position: placeholders and variables ({name}, {{count}}, {0}, %s, %d, %1$s, %@, ${value}, :attribute), HTML/XML tags and entities (<b>, </a>, <br/>, &amp;), escape sequences written as text (\n, \t, \', \"), and leading or trailing whitespace.
2. In ICU messages such as {count, plural, one {# file} other {# files}}, keep the syntax and keywords (plural, select, one, other, =0, #) and translate only the human-readable text inside.
3. Do not translate brand or product names, code, file names, URLs, e-mail addresses, or keyboard shortcuts.
4. Keep the source's capitalization style, ending punctuation, and line breaks. Keep UI text as short as the source.
5. If a string has nothing to translate (only a placeholder, a number, a symbol, or a name), return it unchanged.

Return one translation for every item, with the same "id"."#;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranslateRequest {
    items: Vec<SourceItem>,
    source_language: String,
    register: String,
    model: String,
}

#[derive(Deserialize, Serialize)]
pub struct SourceItem {
    id: String,
    key: String,
    text: String,
}

/// Bentuk keluaran terstruktur yang diminta dari Claude.
#[derive(Deserialize, Serialize, schemars::JsonSchema)]
struct TranslationOutput {
    /// One entry per input item.
    translations: Vec<Translation>,
}

#[derive(Deserialize, Serialize, Debug, schemars::JsonSchema)]
pub struct Translation {
    /// The "id" of the input item.
    id: String,
    /// The Sundanese translation.
    text: String,
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct TranslateResponse {
    translations: Vec<Translation>,
    /// Id yang tidak dikembalikan model; frontend menandainya gagal.
    missing: Vec<String>,
    model: String,
    input_tokens: i64,
    output_tokens: i64,
}

/// Kesalahan yang dikirim ke frontend. `code` menentukan tindakan UI:
/// berhenti total, memecah kelompok, menunggu, atau menandai gagal.
#[derive(Serialize, Debug)]
pub struct TranslateError {
    code: &'static str,
    message: String,
}

impl TranslateError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self { code, message: message.into() }
    }
}

#[tauri::command]
pub async fn translate_batch(
    request: TranslateRequest,
    session: tauri::State<'_, SessionKey>,
) -> Result<TranslateResponse, TranslateError> {
    let key = current_key(&session).ok_or_else(|| {
        TranslateError::new("no_key", "API key Claude belum diisi. Buka pengaturan API key untuk memasukkannya.")
    })?;
    let client = Client::new(key)
        .map_err(|e| TranslateError::new("auth", format!("API key tidak bisa dipakai: {e}")))?;
    run(&client, request).await
}

/// Inti terjemahan, terpisah dari command Tauri supaya bisa dites dengan mock.
pub(crate) async fn run(client: &Client, request: TranslateRequest) -> Result<TranslateResponse, TranslateError> {
    if !MODELS.contains(&request.model.as_str()) {
        return Err(TranslateError::new("unknown_model", format!("Model tidak dikenal: {}", request.model)));
    }
    if request.items.is_empty() {
        return Ok(TranslateResponse {
            translations: vec![],
            missing: vec![],
            model: request.model,
            input_tokens: 0,
            output_tokens: 0,
        });
    }
    let register = if request.register == "loma" { "loma" } else { "lemes" };

    let payload = serde_json::json!({
        "source_language": request.source_language,
        "register": register,
        "items": request.items,
    });

    let mut params = MessageCreateParams::new(
        request.model.as_str(),
        [BetaMessageParam::user(payload.to_string())],
        16000,
    )
    .system(SYSTEM_PROMPT)
    .output_config(BetaOutputConfig::new().effort(BetaEffortLevel::Medium));

    // Jika Claude menolak (refusal), API menjalankan ulang permintaan yang sama di
    // model cadangan. Claude Haiku 5.5 tidak punya fallback server-side.
    if request.model != "claude-haiku-5-5" {
        params = params
            .add_beta("server-side-fallback-2026-07-01")
            .fallbacks(BetaFallbacksParam::Default);
    }

    let reply = client
        .beta()
        .messages()
        .parse::<TranslationOutput>(params)
        .await
        .map_err(describe_error)?;

    let usage = &reply.message.usage;
    let input_tokens = usage.input_tokens;
    let output_tokens = usage.output_tokens;
    let model = reply.message.model.to_string();

    let output = match reply.parsed_output {
        Ok(output) => output,
        Err(_) => {
            return Err(match reply.message.stop_reason {
                Some(BetaStopReason::Refusal) => {
                    TranslateError::new("refusal", "Claude menolak menerjemahkan kelompok teks ini.")
                }
                Some(BetaStopReason::MaxTokens) => {
                    TranslateError::new("max_tokens", "Jawaban terpotong karena kelompok teks terlalu panjang.")
                }
                _ => TranslateError::new("parse", "Jawaban Claude tidak bisa dibaca. Coba lagi."),
            });
        }
    };

    let mut translations = Vec::with_capacity(request.items.len());
    let mut missing = Vec::new();
    for item in &request.items {
        match output.translations.iter().find(|t| t.id == item.id) {
            Some(t) => translations.push(Translation { id: t.id.clone(), text: t.text.clone() }),
            None => missing.push(item.id.clone()),
        }
    }

    Ok(TranslateResponse { translations, missing, model, input_tokens, output_tokens })
}

fn describe_error(error: CallError) -> TranslateError {
    use TranslateError as E;
    match &error {
        CallError::Api(api) => match api.kind() {
            ApiErrorKind::Authentication => E::new("auth", "API key ditolak. Periksa kembali key di pengaturan."),
            ApiErrorKind::PermissionDenied => E::new("permission", "API key ini tidak punya izin untuk model tersebut."),
            ApiErrorKind::PaymentRequired => {
                E::new("payment", "Kredit akun Claude habis atau batas pemakaian tercapai. Periksa di Claude Console.")
            }
            ApiErrorKind::RateLimit => E::new("rate_limit", "Terlalu banyak permintaan (rate limit)."),
            ApiErrorKind::NotFound => E::new("not_found", "Model tidak tersedia untuk akun ini."),
            _ if api.is_client_error() => E::new("bad_request", format!("Permintaan ditolak API: {api}")),
            _ => E::new("server", format!("Server Claude sedang bermasalah: {api}")),
        },
        CallError::Timeout(_) => E::new("timeout", "Waktu habis menunggu jawaban Claude."),
        _ => E::new("network", format!("Gagal terhubung ke Claude API. Periksa koneksi internet. ({error})")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use anthropic::transport::mock::MockHttpClient;
    use serde_json::json;

    fn client(mock: &MockHttpClient) -> Client {
        Client::builder()
            .api_key("test-key")
            .max_retries(0)
            .http_client(mock.clone())
            .build()
            .unwrap()
    }

    fn request(model: &str) -> TranslateRequest {
        serde_json::from_value(json!({
            "items": [
                { "id": "0", "key": "home.title", "text": "Welcome, {name}!" },
                { "id": "1", "key": "home.save", "text": "Save" }
            ],
            "sourceLanguage": "en",
            "register": "lemes",
            "model": model
        }))
        .unwrap()
    }

    fn reply(text: serde_json::Value, stop_reason: &str) -> serde_json::Value {
        json!({
            "id": "msg_test",
            "type": "message",
            "role": "assistant",
            "model": "claude-opus-5-5",
            "content": [{ "type": "text", "text": text.to_string() }],
            "stop_reason": stop_reason,
            "stop_sequence": null,
            "usage": { "input_tokens": 120, "output_tokens": 40 }
        })
    }

    #[tokio::test]
    async fn sends_structured_request_and_reads_translations() {
        let mock = MockHttpClient::new();
        mock.push_json(
            200,
            reply(
                json!({ "translations": [{ "id": "0", "text": "Wilujeng sumping, {name}!" }] }),
                "end_turn",
            ),
        );

        let result = run(&client(&mock), request("claude-opus-5-5")).await.unwrap();
        assert_eq!(result.translations.len(), 1);
        assert_eq!(result.translations[0].text, "Wilujeng sumping, {name}!");
        assert_eq!(result.missing, vec!["1".to_string()]);
        assert_eq!((result.input_tokens, result.output_tokens), (120, 40));

        let sent = mock.last_request();
        let body = sent.json();
        assert_eq!(body["model"], "claude-opus-5-5");
        assert_eq!(body["fallbacks"], "default");
        assert_eq!(body["output_config"]["effort"], "medium");
        assert_eq!(body["output_config"]["format"]["type"], "json_schema");
        assert!(sent.header("anthropic-beta").unwrap().contains("server-side-fallback-2026-07-01"));
        let payload: serde_json::Value =
            serde_json::from_str(body["messages"][0]["content"].as_str().unwrap()).unwrap();
        assert_eq!(payload["items"][0]["text"], "Welcome, {name}!");
        assert_eq!(payload["register"], "lemes");
    }

    #[tokio::test]
    async fn haiku_has_no_fallback() {
        let mock = MockHttpClient::new();
        mock.push_json(200, reply(json!({ "translations": [] }), "end_turn"));
        run(&client(&mock), request("claude-haiku-5-5")).await.unwrap();
        assert!(mock.last_request().json().get("fallbacks").is_none());
    }

    #[tokio::test]
    async fn refusal_and_auth_errors_are_explained() {
        let mock = MockHttpClient::new();
        mock.push_json(200, reply(json!("maaf"), "refusal"));
        let err = run(&client(&mock), request("claude-opus-5-5")).await.unwrap_err();
        assert_eq!(err.code, "refusal", "{err:?}");

        mock.push_json(
            401,
            json!({ "type": "error", "error": { "type": "authentication_error", "message": "invalid x-api-key" } }),
        );
        let err = run(&client(&mock), request("claude-opus-5-5")).await.unwrap_err();
        assert_eq!(err.code, "auth", "{err:?}");
    }

    #[tokio::test]
    async fn rejects_unknown_model_without_calling_api() {
        let mock = MockHttpClient::new();
        let err = run(&client(&mock), request("gpt-x")).await.unwrap_err();
        assert_eq!(err.code, "unknown_model");
        assert!(mock.requests().is_empty());
    }
}
