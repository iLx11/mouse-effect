//! Windows login preference. Only an explicit UI action may change this user's
//! own Flux Trails value. Never edit machine-wide policy or StartupApproved.
use std::{
    io,
    path::Path,
    sync::atomic::{AtomicBool, Ordering},
};
use tauri::{menu::CheckMenuItem, AppHandle, Emitter, Manager, WebviewWindow, Wry};
use winreg::{
    enums::{HKEY_CURRENT_USER, KEY_QUERY_VALUE, KEY_SET_VALUE},
    RegKey,
};

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const NAME: &str = "Flux Trails";

pub struct Startup {
    menu: CheckMenuItem<Wry>,
    login: AtomicBool,
}
impl Startup {
    pub fn new(menu: CheckMenuItem<Wry>, login: bool) -> Self {
        Self {
            menu,
            login: AtomicBool::new(login),
        }
    }
}
fn command(path: &Path) -> io::Result<String> {
    let path = path
        .to_str()
        .filter(|_| path.is_absolute())
        .ok_or(io::ErrorKind::InvalidInput)?;
    let line = format!(r#""{path}" --tray"#);
    if line.encode_utf16().count() >= 260 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "路径太长，请将程序移至更短的路径",
        ));
    }
    Ok(line)
}
fn read_at(key: &RegKey, value: &str) -> io::Result<bool> {
    match key.get_value::<String, _>(NAME) {
        Ok(found) => Ok(found.eq_ignore_ascii_case(value)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
    }
}
pub fn read() -> io::Result<bool> {
    let root = RegKey::predef(HKEY_CURRENT_USER);
    match root.open_subkey_with_flags(RUN, KEY_QUERY_VALUE) {
        Ok(k) => read_at(&k, &command(&std::env::current_exe()?)?),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
    }
}
fn write_at(key: &RegKey, value: &str, enable: bool) -> io::Result<bool> {
    if enable {
        key.set_value(NAME, &value)?;
    } else if read_at(key, value)? {
        key.delete_value(NAME)?;
    }
    read_at(key, value)
}
fn change(app: &AppHandle, enabled: Option<bool>) -> Result<bool, String> {
    let state = app.state::<Startup>();
    let result = (|| -> io::Result<bool> {
        if let Some(on) = enabled {
            let value = command(&std::env::current_exe()?)?;
            let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
                .create_subkey_with_flags(RUN, KEY_QUERY_VALUE | KEY_SET_VALUE)?;
            write_at(&key, &value, on)
        } else {
            read()
        }
    })();
    let checked = result
        .as_ref()
        .copied()
        .unwrap_or_else(|_| read().unwrap_or(false));
    let _ = state.menu.set_checked(checked);
    result.map_err(|e| e.to_string())
}
#[tauri::command]
pub fn startup_setting(window: WebviewWindow, enabled: Option<bool>) -> Result<bool, String> {
    if window.label() != "main" || crate::benchmark_mode() {
        return Err("仅控制面板可用".into());
    }
    change(window.app_handle(), enabled)
}
#[tauri::command]
pub fn take_login_launch(window: WebviewWindow) -> bool {
    window.label() == "main"
        && window
            .state::<Startup>()
            .login
            .swap(false, Ordering::AcqRel)
}
pub fn toggle_from_menu(app: &AppHandle) {
    if crate::benchmark_mode() {
        return;
    }
    let checked = app.state::<Startup>().menu.is_checked();
    let result = checked
        .map_err(|e| e.to_string())
        .and_then(|enabled| change(app, Some(enabled)));
    if result.is_err() {
        crate::show_panel(app);
    }
    let _ = app.emit_to("main", "startup-change", result.ok());
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn quoted_unicode_login_path_and_length_guard() {
        assert_eq!(
            command(Path::new(r"C:\测试 路径\Flux-Trails.exe")).unwrap(),
            r#""C:\测试 路径\Flux-Trails.exe" --tray"#
        );
        assert!(command(Path::new("relative.exe")).is_err());
        assert!(command(Path::new(&format!(r"C:\{}\test.exe", "a".repeat(260)))).is_err());
    }
    #[test]
    fn isolated_switch_round_trip() {
        // Never use Windows' live startup list in tests.
        let path = format!(r"Software\Flux-Trails-Test-{}", std::process::id());
        let root = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = root.create_subkey(&path).unwrap();
        let value = command(Path::new(r"C:\Demo App\Flux-Trails.exe")).unwrap();
        assert!(!read_at(&key, &value).unwrap());
        assert!(write_at(&key, &value, true).unwrap());
        assert!(!write_at(&key, "other", false).unwrap());
        assert!(read_at(&key, &value).unwrap());
        assert!(!write_at(&key, &value, false).unwrap());
        assert!(!write_at(&key, &value, false).unwrap());
        drop(key);
        root.delete_subkey(&path).unwrap();
    }
}
