#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod desktop;
mod graphics;
mod passive;
mod startup;
use desktop::*;
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
fn show_panel(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}
#[tauri::command]
fn reveal_panel(window: tauri::WebviewWindow) {
    if window.label() == "main" {
        show_panel(window.app_handle());
    }
}
#[tauri::command]
fn to_tray(window: tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("仅主窗口可用".into());
    }
    window.hide().map_err(|e| e.to_string())
}
#[tauri::command]
fn benchmark_mode() -> bool {
    std::env::args().any(|s| s == "--benchmark")
}
#[tauri::command]
fn overlay_only() -> bool {
    benchmark_mode() && std::env::args().any(|s| s == "--overlay-only")
}
#[tauri::command]
fn route_test() -> bool {
    benchmark_mode() && std::env::args().any(|s| s == "--route-test")
}
#[tauri::command]
fn graphics_settings(window: tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("仅主窗口可用".into());
    }
    // Fixed OS settings URI only; never write per-user or global GPU policy.
    let explorer =
        std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("无法定位 Windows")?)
            .join("explorer.exe");
    std::process::Command::new(explorer)
        .arg("ms-settings:display-advancedgraphics")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn record(window: tauri::WebviewWindow, data: serde_json::Value) -> Result<(), String> {
    if !benchmark_mode() || window.label() != "main" {
        return Err("仅测试模式可用".into());
    }
    use std::io::Write;
    let mut out = std::fs::OpenOptions::new()
        .append(true)
        .create(true)
        .open("flux-bench.jsonl")
        .map_err(|e| e.to_string())?;
    writeln!(out, "{data}").map_err(|e| e.to_string())
}
fn main() {
    let mut builder = tauri::Builder::default();
    // An explicit launch restores the existing panel. A delayed login launch
    // must not steal focus if the user has already started the app manually.
    if !benchmark_mode() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|a| a == "--tray") {
                show_panel(app);
            }
        }));
    }
    builder
        .manage(Desktop::default())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            desktop_state,
            desktop_mode,
            configure,
            pause,
            to_tray,
            reveal_panel,
            startup::startup_setting,
            startup::take_login_launch,
            benchmark_mode,
            overlay_only,
            route_test,
            graphics_settings,
            graphics::graphics_adapters,
            record
        ])
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "打开控制面板", true, None::<&str>)?;
            let toggle = MenuItem::with_id(
                app,
                "toggle",
                "暂停 / 恢复    Ctrl + Alt + F8",
                true,
                None::<&str>,
            )?;
            let quit = MenuItem::with_id(app, "quit", "退出 Flux Trails", true, None::<&str>)?;
            let login = !benchmark_mode() && std::env::args_os().any(|s| s == "--tray");
            let setting = startup::read();
            let autostart = CheckMenuItem::with_id(
                app,
                "startup",
                "开机启动",
                setting.is_ok() && !benchmark_mode(),
                setting.unwrap_or(false),
                None::<&str>,
            )?;
            let line = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&show, &toggle, &autostart, &line, &quit])?;
            app.manage(startup::Startup::new(autostart, login));
            TrayIconBuilder::new()
                .tooltip("Flux Trails · 左键打开面板，右键退出或设置")
                .icon(tauri::include_image!("icons/tray.png"))
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_panel(app),
                    "toggle" => toggle_pause(app),
                    "startup" => startup::toggle_from_menu(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_panel(tray.app_handle())
                    }
                })
                .build(app)?;
            let shortcut = app
                .global_shortcut()
                .on_shortcut("ctrl+alt+f8", |app, _, e| {
                    if e.state == ShortcutState::Pressed {
                        toggle_pause(app)
                    }
                });
            if shortcut.is_err() {
                app.state::<Desktop>().0.lock().unwrap().shortcut = false;
            }
            if benchmark_mode() {
                let win = app.get_webview_window("main").unwrap();
                win.set_size(tauri::PhysicalSize::new(1920, 1080))?;
                win.center()?;
            }
            if !login {
                show_panel(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, e| {
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                    if benchmark_mode() {
                        window.app_handle().exit(0);
                    } else {
                        // The panel owns the settings, not the lifetime of the layers.
                        api.prevent_close();
                        if window.hide().is_ok() {
                            let _ = window.emit("panel-hidden", ());
                        }
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Flux Trails startup");
}
