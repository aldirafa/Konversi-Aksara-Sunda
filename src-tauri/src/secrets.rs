//! Penyimpanan API key Claude milik pengguna.
//!
//! Key disimpan di penyimpanan aman sistem operasi (Keychain di macOS,
//! Credential Manager di Windows, Secret Service di Linux) dan tidak pernah
//! dikirim ke webview. Jika penyimpanan aman tidak tersedia (mis. Linux tanpa
//! gnome-keyring/kwallet), key hanya disimpan di memori selama aplikasi terbuka.

use std::sync::Mutex;

use serde::Serialize;

const SERVICE: &str = "id.thesettlement.sundaconv";
const ACCOUNT: &str = "anthropic-api-key";

/// Key sementara bila keychain tidak bisa dipakai.
#[derive(Default)]
pub struct SessionKey(pub Mutex<Option<String>>);

#[derive(Serialize)]
pub struct KeyStatus {
    /// Ada key yang bisa dipakai.
    pub configured: bool,
    /// Key tersimpan permanen di keychain (bukan hanya untuk sesi ini).
    pub persistent: bool,
    /// Empat karakter terakhir, untuk ditampilkan (mis. "…a1B2").
    pub hint: Option<String>,
}

fn entry() -> keyring::Result<keyring::Entry> {
    keyring::Entry::new(SERVICE, ACCOUNT)
}

fn hint(key: &str) -> String {
    let tail: String = key.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
    format!("…{tail}")
}

/// Key yang sedang aktif: dari memori sesi, atau dari keychain.
pub fn current_key(session: &SessionKey) -> Option<String> {
    if let Some(key) = session.0.lock().ok().and_then(|k| k.clone()) {
        return Some(key);
    }
    entry().ok()?.get_password().ok()
}

#[tauri::command]
pub fn api_key_status(session: tauri::State<'_, SessionKey>) -> KeyStatus {
    if let Some(key) = session.0.lock().ok().and_then(|k| k.clone()) {
        return KeyStatus { configured: true, persistent: false, hint: Some(hint(&key)) };
    }
    match entry().and_then(|e| e.get_password()) {
        Ok(key) => KeyStatus { configured: true, persistent: true, hint: Some(hint(&key)) },
        Err(_) => KeyStatus { configured: false, persistent: false, hint: None },
    }
}

#[tauri::command]
pub fn set_api_key(key: String, session: tauri::State<'_, SessionKey>) -> Result<KeyStatus, String> {
    let key = key.trim().to_string();
    if key.is_empty() {
        return Err("API key kosong.".into());
    }
    let saved = entry().and_then(|e| e.set_password(&key));
    let mut slot = session.0.lock().map_err(|_| "Gagal menyimpan key.".to_string())?;
    match saved {
        Ok(()) => {
            *slot = None;
            Ok(KeyStatus { configured: true, persistent: true, hint: Some(hint(&key)) })
        }
        Err(_) => {
            let status = KeyStatus { configured: true, persistent: false, hint: Some(hint(&key)) };
            *slot = Some(key);
            Ok(status)
        }
    }
}

#[tauri::command]
pub fn delete_api_key(session: tauri::State<'_, SessionKey>) -> Result<(), String> {
    if let Ok(mut slot) = session.0.lock() {
        *slot = None;
    }
    match entry().and_then(|e| e.delete_credential()) {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(err) => Err(format!("Gagal menghapus key dari keychain: {err}")),
    }
}
