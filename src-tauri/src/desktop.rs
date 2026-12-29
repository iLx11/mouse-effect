use serde_json::Value;
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::{
    AppHandle, Emitter, EventTarget, Manager, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
use windows_sys::Win32::{Foundation::POINT, UI::WindowsAndMessaging::GetPhysicalCursorPos};
#[derive(Clone, serde::Serialize)]
pub struct Status {
    pub enabled: bool,
    pub paused: bool,
    pub shortcut: bool,
    prefs: Value,
    monitors: usize,
}
impl Default for Status {
    fn default() -> Self {
        Self {
            enabled: false,
            paused: false,
            shortcut: true,
            prefs: Value::Null,
            monitors: 0,
        }
    }
}
#[derive(Default)]
pub struct Desktop(
    pub Mutex<Status>,
    Mutex<Option<Arc<AtomicBool>>>,
    AtomicBool,
    AtomicBool, // optional release feedback; never observe button state when off
);
#[tauri::command]
pub fn desktop_state(d: State<Desktop>) -> Status {
    d.0.lock().unwrap().clone()
}
#[tauri::command]
pub fn configure(app: AppHandle, d: State<Desktop>, prefs: Value) {
    let mut s = d.0.lock().unwrap();
    d.3.store(
        prefs["clickFeedback"].as_bool().unwrap_or(true),
        Ordering::Relaxed,
    );
    s.prefs = prefs;
    if s.enabled {
        let _ = app.emit("settings", s.prefs.clone());
    }
}
#[tauri::command]
pub fn pause(app: AppHandle, d: State<Desktop>, stop: bool) {
    d.2.store(stop, Ordering::Relaxed);
    d.0.lock().unwrap().paused = stop;
    let _ = app.emit("pause", stop);
}
pub fn toggle_pause(app: &AppHandle) {
    let d = app.state::<Desktop>();
    let stop = !d.2.load(Ordering::Relaxed);
    pause(app.clone(), d, stop)
}
#[derive(Clone, Copy)]
struct Bounds {
    left: i32,
    top: i32,
    w: i32,
    h: i32,
}
impl Bounds {
    // Physical rectangles are half open. Keep coordinates normalized until
    // the receiving WebView maps them to its actual CSS viewport (mixed DPI).
    fn local(&self, pt: POINT) -> Option<(f64, f64)> {
        let x = pt.x - self.left;
        let y = pt.y - self.top;
        if (0..self.w).contains(&x) && (0..self.h).contains(&y) {
            Some((x as f64 / self.w as f64, y as f64 / self.h as f64))
        } else {
            None
        }
    }
}
struct Screen {
    window: WebviewWindow,
    event: String,
    bounds: Bounds,
}
type Sample = (f64, f64, f64);
#[derive(Clone, serde::Serialize)]
struct Batch<'a> {
    points: &'a [Sample],
    released: bool,
}
impl Screen {
    // Use a separate event name as well as a window target, so inactive
    // WebViews do not receive even a no-op eval of the high-rate message.
    fn send(&self, batch: Option<Batch<'_>>) {
        let _ = self.window.emit_to(
            EventTarget::webview_window(self.window.label()),
            &self.event,
            batch,
        );
    }
}
fn create_layers(app: &AppHandle) -> tauri::Result<Vec<Screen>> {
    let monitors = app.available_monitors()?;
    let mut screens = Vec::new();
    for (i, m) in monitors.into_iter().enumerate() {
        let pos = *m.position();
        let size = *m.size();
        let window = WebviewWindowBuilder::new(
            app,
            format!("overlay-{i}"),
            WebviewUrl::App("index.html?overlay".into()),
        )
        .title(format!("Flux Layer {i}"))
        .visible(false)
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .always_on_top(true)
        .resizable(false)
        .build()?;
        // Set click-through before the surface can ever become visible. Coordinates are physical pixels.
        window.set_position(pos)?;
        window.set_size(size)?;
        crate::passive::make_passive(&window)?;
        screens.push(Screen {
            event: format!("input-{}", window.label()),
            window,
            bounds: Bounds {
                left: pos.x,
                top: pos.y,
                w: size.width as i32,
                h: size.height as i32,
            },
        });
    }
    Ok(screens)
}
fn close_layers(app: &AppHandle) {
    for (id, w) in app.webview_windows() {
        if id.starts_with("overlay-") {
            let _ = w.destroy();
        }
    }
}
#[tauri::command]
pub async fn desktop_mode(app: AppHandle, enabled: bool, prefs: Value) -> Result<Status, String> {
    let d = app.state::<Desktop>();
    if let Some(cancel) = d.1.lock().unwrap().take() {
        cancel.store(true, Ordering::Release);
    }
    close_layers(&app);
    {
        let mut s = d.0.lock().unwrap();
        d.3.store(
            prefs["clickFeedback"].as_bool().unwrap_or(true),
            Ordering::Relaxed,
        );
        s.prefs = prefs;
        s.enabled = enabled;
        s.monitors = 0;
    }
    if enabled {
        let screens = match create_layers(&app) {
            Ok(v) if !v.is_empty() => v,
            e => {
                close_layers(&app);
                d.0.lock().unwrap().enabled = false;
                return Err(e
                    .err()
                    .map(|err| err.to_string())
                    .unwrap_or_else(|| "没有可用显示器".into()));
            }
        };
        d.0.lock().unwrap().monitors = screens.len();
        let cancel = Arc::new(AtomicBool::new(false));
        *d.1.lock().unwrap() = Some(cancel.clone());
        let handle = app.clone();
        std::thread::spawn(move || sample(handle, screens, cancel));
    }
    Ok(desktop_state(d))
}
// Normal input and the isolated benchmark take the same routing path.
struct Router<'a> {
    screens: &'a [Screen],
    owner: Option<usize>,
    pending: Vec<Sample>,
    sent: Instant,
}
impl Router<'_> {
    fn switch(&mut self, next: Option<usize>) {
        if self.owner == next {
            return;
        }
        self.pending.clear();
        if let Some(previous) = self.owner {
            // A null batch retires the previous layer, including particles,
            // residual waves and the release pulse. Never join across displays.
            self.screens[previous].send(None);
        }
        self.owner = next;
    }
    fn push(&mut self, pt: POINT, t: f64, released: bool) {
        let hit = self
            .screens
            .iter()
            .enumerate()
            .find_map(|(i, s)| s.bounds.local(pt).map(|xy| (i, xy)));
        let Some((id, (x, y))) = hit else {
            self.switch(None);
            return;
        };
        let entered = self.owner != Some(id);
        self.switch(Some(id));
        self.pending.push((x, y, t));
        if entered || released {
            self.flush(released);
        }
    }
    fn flush(&mut self, released: bool) {
        if let Some(id) = self.owner {
            if !self.pending.is_empty() {
                self.screens[id].send(Some(Batch {
                    points: &self.pending,
                    released,
                }));
                self.pending.clear();
                self.sent = Instant::now();
            }
        }
    }
}

// Test-only source for the packaged app. No cursor movement or button injection.
// A -> B -> A with a short simulated press during each visit.
fn benchmark_input(screens: &[Screen], t: f64) -> (POINT, bool) {
    let visit = (t / 3.2).floor().min(2.0) as usize;
    let b = screens[visit % 2].bounds;
    let phase = t - visit as f64 * 3.2;
    let u = if phase < 2.0 {
        phase
    } else {
        (phase - 0.12).max(2.0)
    };
    (
        POINT {
            x: b.left + (b.w as f64 * (0.5 + 0.19 * (4.0 * u).sin())) as i32,
            y: b.top + (b.h as f64 * (0.5 + 0.11 * (8.0 * u).cos())) as i32,
        },
        (2.02..2.09).contains(&phase),
    )
}

// One read-only cursor sampler. Only the current screen is fed, with immediate
// handoff/release and batched motion during ordinary movement.
fn sample(app: AppHandle, screens: Vec<Screen>, cancel: Arc<AtomicBool>) {
    let paused = app.state::<Desktop>();
    let route_test = crate::route_test() && screens.len() >= 2;
    let start = Instant::now();
    let mut last = None;
    let mut changed = Instant::now();
    let mut router = Router {
        screens: &screens,
        owner: None,
        pending: Vec::with_capacity(4),
        sent: start,
    };
    let mut press: Option<(i32, i32, Instant)> = None;
    let mut held = false;
    while !cancel.load(Ordering::Acquire) {
        if paused.2.load(Ordering::Relaxed) {
            router.switch(None);
            last = None;
            press = None;
            held = true;
            std::thread::sleep(Duration::from_millis(45));
            continue;
        }
        let feedback = paused.3.load(Ordering::Relaxed);
        let t = start.elapsed().as_secs_f64();
        let (pt, down) = if route_test {
            benchmark_input(&screens, t)
        } else {
            let mut pt = POINT { x: 0, y: 0 };
            // SAFETY: Windows writes one POINT. Match the physical screen bounds.
            if unsafe { GetPhysicalCursorPos(&mut pt) } == 0 {
                router.switch(None);
                last = None;
                press = None;
                std::thread::sleep(Duration::from_millis(16));
                continue;
            }
            // Observe only. Never capture, consume, wait on, or replay a click.
            (
                pt,
                feedback && unsafe { GetAsyncKeyState(VK_LBUTTON as i32) } < 0,
            )
        };
        if down && !held {
            press = Some((pt.x, pt.y, Instant::now()));
        }
        if let Some((x, y, t)) = press {
            if !feedback
                || x.abs_diff(pt.x) > 6
                || y.abs_diff(pt.y) > 6
                || t.elapsed().as_millis() > 600
            {
                press = None;
            }
        }
        let released = held && !down && press.take().is_some();
        held = down;
        if Some((pt.x, pt.y)) != last || released {
            last = Some((pt.x, pt.y));
            changed = Instant::now();
            router.push(pt, t, released);
        }
        if !router.pending.is_empty() && router.sent.elapsed() >= Duration::from_millis(7) {
            router.flush(false);
        }
        std::thread::sleep(Duration::from_millis(
            if !held && changed.elapsed().as_millis() > 750 {
                12
            } else {
                4
            },
        ));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn negative_origin_shared_edge_and_gap() {
        let left = Bounds {
            left: -2560,
            top: 0,
            w: 2560,
            h: 1600,
        };
        let right = Bounds {
            left: 0,
            top: 0,
            w: 2560,
            h: 1440,
        };
        for (x, y, expected) in [
            (-2560, 0, Some(0)),
            (-1, 1439, Some(0)),
            (0, 1439, Some(1)),
            (2559, 0, Some(1)),
            (2560, 0, None),
            (0, 1440, None),
            (-1, 1599, Some(0)),
            (-1, 1600, None),
        ] {
            let hits: Vec<_> = [left, right]
                .iter()
                .enumerate()
                .filter_map(|(i, b)| b.local(POINT { x, y }).map(|_| i))
                .collect();
            assert_eq!(hits, expected.into_iter().collect::<Vec<_>>());
        }
    }
    #[test]
    fn offset_portrait_and_mixed_dpi() {
        let above = Bounds {
            left: 160,
            top: -1920,
            w: 1080,
            h: 1920,
        };
        let (x, y) = above.local(POINT { x: 700, y: -960 }).unwrap();
        // Same physical point maps to the right position in 125% and 150% CSS viewports.
        assert_eq!((x * 864., y * 1536.), (432., 768.));
        assert_eq!((x * 720., y * 1280.), (360., 640.));
        assert!(above.local(POINT { x: 159, y: -960 }).is_none());
    }
}
