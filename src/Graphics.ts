// Graphics options belong to the device, not to individual effect presets.
export type Graphics = {
  power: WebGLPowerPreference
  resolution: 'balanced' | 'economy' | 'native'
  clickFeedback: boolean
}
export const graphicsKey = 'flux.graphics.v1'
export function graphics(): Graphics {
  let cfg: Partial<Graphics> = {}
  try {
    cfg = JSON.parse(localStorage.getItem(graphicsKey) || '{}') || {}
  } catch {
    /* fall back on corrupt storage */
  }
  return {
    power: cfg.power === 'low-power' || cfg.power === 'default' ? cfg.power : 'high-performance',
    resolution:
      cfg.resolution === 'native' || cfg.resolution === 'economy' ? cfg.resolution : 'balanced',
    clickFeedback: cfg.clickFeedback !== false,
  }
}
export function renderScale(w: number, h: number, ratio: number, mode: Graphics['resolution']) {
  const pixels = mode === 'native' ? Infinity : mode === 'economy' ? 1600 * 900 : 1920 * 1080
  return Math.min(ratio, Math.sqrt(pixels / (w * h)))
}
export function gpuLabel(raw: string) {
  return raw
    .replace(/^ANGLE \([^,]+, /, '')
    .replace(/\s+\(0x[\dA-F]+\).*$/i, '')
    .replace(/ Direct3D.*$/, '')
    .replaceAll('(R)', '')
    .trim()
}
