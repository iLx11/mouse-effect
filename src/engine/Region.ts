// CSS pixels, origin at top left. Reusable bounds for offscreen and display passes.
export class Region {
  left = Infinity
  top = Infinity
  right = -Infinity
  bottom = -Infinity
  reset() {
    this.left = this.top = Infinity
    this.right = this.bottom = -Infinity
  }
  add(x: number, y: number, rx: number, ry = rx) {
    this.left = Math.min(this.left, x - rx)
    this.right = Math.max(this.right, x + rx)
    this.top = Math.min(this.top, y - ry)
    this.bottom = Math.max(this.bottom, y + ry)
  }
  // Map into a framebuffer, rounding outward and flipping Y only here.
  pixels(
    w: number,
    h: number,
    nx: number,
    ny: number,
    pad: number,
    out: { set: (x: number, y: number, w: number, h: number) => unknown },
  ) {
    const x = Math.max(0, Math.min(nx, Math.floor(((this.left - pad) * nx) / w)))
    const y = Math.max(0, Math.min(ny, Math.floor(((h - this.bottom - pad) * ny) / h)))
    const r = Math.min(nx, Math.ceil(((this.right + pad) * nx) / w))
    const t = Math.min(ny, Math.ceil(((h - this.top + pad) * ny) / h))
    out.set(x, y, Math.max(0, r - x), Math.max(0, t - y))
  }
}

// Retire old stamps in 1/16-second buckets. Unlike a running union, continuous
// input need not expand the simulation to the entire desktop permanently.
export class Footprint extends Region {
  private buckets = Array.from({ length: 256 }, () => Object.assign(new Region(), { stamp: -Infinity }))
  clear() {
    for (const r of this.buckets) r.stamp = -Infinity
    this.reset()
  }
  stamp(t: number, x: number, y: number, radius: number) {
    const i = Math.floor(t * 16),
      r = this.buckets[i & 255]
    if (r.stamp !== i) {
      r.reset()
      r.stamp = i
    }
    r.add(x, y, radius)
  }
  update(t: number, age: number, mode: number) {
    this.reset()
    const end = Math.floor(t * 16)
    for (let i = end; i >= Math.floor((t - age) * 16); i--) {
      const r = this.buckets[i & 255]
      if (r.stamp !== i) continue
      const a = Math.max(0, t - i / 16)
      const dx = a * (mode === 0 ? 95 : mode === 4 ? 195 : 175)
      this.left = Math.min(this.left, r.left - dx)
      this.top = Math.min(this.top, r.top - (mode === 0 ? a * 295 : dx))
      this.right = Math.max(this.right, r.right + dx)
      this.bottom = Math.max(this.bottom, r.bottom + (mode === 0 ? a * 70 : dx))
    }
  }
}
