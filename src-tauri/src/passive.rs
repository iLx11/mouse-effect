use tauri::WebviewWindow;
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Input::KeyboardAndMouse::IsWindowEnabled,
        Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
        WindowsAndMessaging::{
            GetWindowLongW, GWL_EXSTYLE, GWL_STYLE, HTTRANSPARENT, MA_NOACTIVATE, STYLESTRUCT,
            WM_MOUSEACTIVATE, WM_NCDESTROY, WM_NCHITTEST, WM_STYLECHANGING, WS_DISABLED,
            WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TRANSPARENT,
        },
    },
};

const PASS_FLAGS: u32 = WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE;

// Only our own overlay HWND. Cross-process pass-through relies on the layered
// and transparent styles, not on the same-thread HTTRANSPARENT fallback.
unsafe extern "system" fn passive_layer(
    hwnd: HWND,
    msg: u32,
    wp: WPARAM,
    lp: LPARAM,
    id: usize,
    _: usize,
) -> LRESULT {
    match msg {
        WM_NCHITTEST => return HTTRANSPARENT as LRESULT,
        WM_MOUSEACTIVATE => return MA_NOACTIVATE as LRESULT,
        // Showing or resizing a Tao window can re-apply cached styles, which
        // otherwise drop WS_DISABLED. Preserve the passive bits on every rewrite.
        WM_STYLECHANGING if lp != 0 => {
            let style = &mut *(lp as *mut STYLESTRUCT);
            match wp as i32 {
                GWL_EXSTYLE => style.styleNew |= PASS_FLAGS,
                GWL_STYLE => style.styleNew |= WS_DISABLED,
                _ => {}
            }
        }
        WM_NCDESTROY => {
            RemoveWindowSubclass(hwnd, Some(passive_layer), id);
        }
        _ => {}
    }
    DefSubclassProc(hwnd, msg, wp, lp)
}

// Called from the asynchronous desktop-mode command, never from the UI thread.
pub fn make_passive(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_ignore_cursor_events(true)?;
    window.set_enabled(false)?;
    let hwnd = window.hwnd()?.0 as usize;
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    window.run_on_main_thread(move || {
        let hwnd = hwnd as HWND;

        // SAFETY: the newly created, still hidden HWND belongs to this UI thread.
        let ok = unsafe {
            GetWindowLongW(hwnd, GWL_EXSTYLE) as u32 & PASS_FLAGS == PASS_FLAGS
                && IsWindowEnabled(hwnd) == 0
                && SetWindowSubclass(hwnd, Some(passive_layer), 1, 0) != 0
        };
        let _ = tx.send(ok);
    })?;
    if rx.recv_timeout(std::time::Duration::from_secs(2)) != Ok(true) {
        return Err(std::io::Error::other("无法确认鼠标穿透，已取消显示覆盖层").into());
    }
    window.show()?;
    window.set_enabled(false)?;
    let hwnd = window.hwnd()?.0;
    // Check the visible window too, after the framework has applied its show styles.
    if unsafe {
        IsWindowEnabled(hwnd) != 0
            || GetWindowLongW(hwnd, GWL_EXSTYLE) as u32 & PASS_FLAGS != PASS_FLAGS
    } {
        window.hide()?;
        return Err(std::io::Error::other("覆盖层未保持鼠标穿透，已关闭").into());
    }
    Ok(())
}
