use std::io::Write;
use base64::prelude::*;

#[tauri::command]
fn set_wallpaper(base64_image: String) -> Result<(), String> {
    let decoded = BASE64_STANDARD.decode(base64_image.as_bytes())
        .map_err(|e| e.to_string())?;

    let mut temp_file = tempfile::Builder::new()
        .suffix(".png")
        .tempfile()
        .map_err(|e| e.to_string())?;

    temp_file.write_all(&decoded).map_err(|e| e.to_string())?;

    let (_, path_buf) = temp_file.keep().map_err(|e| e.to_string())?;
    let path_str = path_buf.to_str().ok_or("Failed to get path string")?;

    wallpaper::set_from_path(path_str).map_err(|e| e.to_string())?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![set_wallpaper])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
