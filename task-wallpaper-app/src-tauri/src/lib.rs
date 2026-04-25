use std::io::Write;
use base64::prelude::*;

#[tauri::command]
fn set_wallpaper(base64_image: String) -> Result<(), String> {
    let decoded = BASE64_STANDARD.decode(base64_image.as_bytes())
        .map_err(|e| e.to_string())?;

    // Use dirs crate to get the user's Pictures directory, or fallback to Home dir
    let mut save_path = dirs::picture_dir().unwrap_or_else(|| dirs::home_dir().unwrap());
    save_path.push("task_wallpaper.png");

    let mut file = std::fs::File::create(&save_path).map_err(|e| e.to_string())?;
    file.write_all(&decoded).map_err(|e| e.to_string())?;

    let path_str = save_path.to_str().ok_or("Failed to get path string")?;

    println!("Setting wallpaper to: {}", path_str);

    // Call wallpaper crate to set it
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
