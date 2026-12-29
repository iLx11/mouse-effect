use windows::Win32::Graphics::Dxgi::{
    CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE, DXGI_ERROR_NOT_FOUND,
};

// The adapter inventory is not a claim about which GPU owns a WebGL context.
// Query it only on demand, not when creating layers or sampling input.
#[tauri::command]
pub async fn graphics_adapters() -> Result<Vec<String>, String> {
    adapters().map_err(|err| err.to_string())
}

fn adapters() -> windows::core::Result<Vec<String>> {
    let mut names = Vec::new();
    // SAFETY: owned DXGI interfaces are used and dropped on this thread. The
    // enumeration index advances until DXGI reports the end of the list.
    let factory = unsafe { CreateDXGIFactory1::<IDXGIFactory1>()? };
    for i in 0.. {
        let adapter = match unsafe { factory.EnumAdapters1(i) } {
            Ok(a) => a,
            Err(e) if e.code() == DXGI_ERROR_NOT_FOUND => break,
            Err(e) => return Err(e),
        };
        let desc = unsafe { adapter.GetDesc1()? };
        if desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
            continue;
        }
        let raw = desc
            .Description
            .split(|v| *v == 0)
            .next()
            .unwrap_or_default();
        let name = String::from_utf16_lossy(raw).trim().to_owned();
        // Windows may expose the same model through several virtual displays.
        // This UI lists distinct model names rather than counting physical slots.
        if !name.is_empty() && !names.contains(&name) {
            names.push(name);
        }
    }
    Ok(names)
}
