mod files;
mod secrets;
mod translate;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(secrets::SessionKey::default())
        .invoke_handler(tauri::generate_handler![
            secrets::api_key_status,
            secrets::set_api_key,
            secrets::delete_api_key,
            translate::translate_batch,
            files::save_text_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
