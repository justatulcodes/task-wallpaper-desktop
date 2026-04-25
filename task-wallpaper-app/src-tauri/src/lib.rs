use std::io::Write;
use base64::prelude::*;

#[tauri::command]
fn set_wallpaper(base64_image: String) -> Result<(), String> {
    let decoded = BASE64_STANDARD.decode(base64_image.as_bytes())
        .map_err(|e| e.to_string())?;

    // Use dirs crate to get the user's Pictures directory, or fallback to Home dir
    let mut save_dir = dirs::picture_dir().unwrap_or_else(|| dirs::home_dir().unwrap());
    
    // Cleanup old wallpapers so we don't clutter the user's directory
    if let Ok(entries) = std::fs::read_dir(&save_dir) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.starts_with("task_wallpaper_") && name.ends_with(".png") {
                    let _ = std::fs::remove_file(entry.path());
                }
            }
        }
    }

    // Append a timestamp to the filename to bypass macOS wallpaper caching
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
        
    save_dir.push(format!("task_wallpaper_{}.png", timestamp));

    let mut file = std::fs::File::create(&save_dir).map_err(|e| e.to_string())?;
    file.write_all(&decoded).map_err(|e| e.to_string())?;

    let path_str = save_dir.to_str().ok_or("Failed to get path string")?;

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
