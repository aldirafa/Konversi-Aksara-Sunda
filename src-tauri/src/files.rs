//! Menyimpan file hasil terjemahan lewat dialog "Simpan" bawaan OS.

use tauri_plugin_dialog::DialogExt;

/// Membuka dialog simpan lalu menulis `contents` ke lokasi pilihan pengguna.
/// Mengembalikan path yang dipilih, atau `None` bila dibatalkan.
#[tauri::command]
pub async fn save_text_file(
    app: tauri::AppHandle,
    file_name: String,
    contents: String,
) -> Result<Option<String>, String> {
    let Some(path) = app.dialog().file().set_file_name(&file_name).blocking_save_file() else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| format!("Lokasi tidak valid: {e}"))?;
    std::fs::write(&path, contents).map_err(|e| format!("Gagal menyimpan file: {e}"))?;
    Ok(Some(path.display().to_string()))
}
