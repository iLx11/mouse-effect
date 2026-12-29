export interface Sample {
  x: number
  y: number
  t: number
  dx: number
  dy: number
  speed: number
  accel: number
  turn: number
  from: number
  d: number
  power: number
  burst: number
  stroke: number
  index: number
}
const blank = (): Sample => ({
  x: 0,
  y: 0,
  t: 0,
  dx: 0,
  dy: 0,
  speed: 0,
  accel: 0,
  turn: 0,
  from: 0,
  d: 0,
  power: 0,
  burst: 0,
  stroke: 0,
  index: 0,
})
export const capacity = 4096

// Distance cells stay put when the history tail expires or the ring wraps.
// The zero-length origin belongs to the stroke, but deposits no extra ink.
export function crosses(a: Sample, spacing: number) {
  return a.from === a.d || Math.floor(a.from / spacing) !== Math.floor(a.d / spacing)
}
export class InputManager {
  private history = Array.from({ length: capacity }, blank)
  private last = blank()
  private live = false
  private stroke = 0
  count = 0
  distance = 0
  lastTime = -Infinity
  sensitivity = 1
  at(i: number) {
    return this.history[i & (capacity - 1)]
  }
  rest(now: number) {
    return Math.max(0, now - this.lastTime)
  }
  break() {
    this.live = false
  }
  clear() {
    this.break()
    this.count = this.distance = 0
    this.lastTime = -Infinity
  }
  // Monotone timestamps in seconds. Never delay or average the cursor position.
  push(x: number, y: number, t: number) {
    if (!Number.isFinite(x + y + t)) return
    const l = this.last
    if (!this.live || t - l.t > 0.115) {
      Object.assign(l, blank(), { x, y, t, d: this.distance, stroke: ++this.stroke })
      this.live = true
      return
    }
    const vx = x - l.x,
      vy = y - l.y,
      dist = Math.hypot(vx, vy)
    if (dist < 0.45) return
    t = Math.max(l.t + 0.0001, t)
    const dt = t - l.t,
      rawX = vx / dist,
      rawY = vy / dist
    // A one-pixel staircase is not a series of 45-degree turns. Filter the
    // direction over pixels travelled, not event count, even for coalesced input.
    const reverse = l.dx * rawX + l.dy * rawY < -0.55
    const blend = !l.speed || reverse ? 1 : 1 - Math.exp(-dist / 8)
    const tx = l.dx + (rawX - l.dx) * blend,
      ty = l.dy + (rawY - l.dy) * blend,
      inv = 1 / Math.sqrt(tx * tx + ty * ty),
      nx = tx * inv,
      ny = ty * inv
    const instant = Math.min(6800, dist / dt),
      speed = l.speed ? l.speed + (instant - l.speed) * (1 - Math.exp(-dt * 52)) : instant
    const accel = (speed - l.speed) / Math.max(dt, 0.006),
      turn = l.speed ? Math.atan2(l.dx * ny - l.dy * nx, l.dx * nx + l.dy * ny) : 0
    const k = 1 - Math.exp((-speed * this.sensitivity) / 1130),
      burst = Math.min(1, Math.max(0, (accel - 3000) / 48000) + 0.52 * Math.abs(turn))
    const power = Math.min(1.4, 0.19 + 0.86 * k + 0.23 * burst)
    const n = Math.min(1024, Math.max(1, Math.ceil(dist / (2.2 + 4.4 * k))))
    const mix = l.speed && Math.abs(turn) < 1.65 ? 0.52 : 0
    // Commit the first point only once motion is confirmed. A coalesced first
    // event must cover the start of the sweep without a stamp on pointer enter.
    let from = this.distance
    for (let i = l.speed ? 1 : 0; i <= n; i++) {
      const f = i / n,
        bend = f * (1 - f) * (1 - f) * mix * dist
      const p = this.at(this.count)
      p.index = this.count++
      p.stroke = this.stroke
      p.x = l.x + f * vx + (l.dx - rawX) * bend
      p.y = l.y + f * vy + (l.dy - rawY) * bend
      if (mix && i < n) {
        const x = l.dx + (nx - l.dx) * f,
          y = l.dy + (ny - l.dy) * f
        const norm = 1 / Math.sqrt(x * x + y * y)
        p.dx = x * norm
        p.dy = y * norm
      } else {
        p.dx = nx
        p.dy = ny
      }
      p.from = from
      p.d = from = this.distance + dist * f
      p.t = l.t + (t - l.t) * f
      p.speed = speed
      // Avoid copying one abrupt pressure change across a long frame gap.
      const ramp = l.speed ? f : 1
      p.turn = turn * ramp
      p.accel = accel
      p.power = l.power + ramp * (power - l.power)
      p.burst = l.burst + ramp * (burst - l.burst)
    }
    this.distance += dist
    this.lastTime = t
    Object.assign(l, this.at(this.count - 1))
  }
  start(now: number, age: number) {
    let i = this.count
    const end = Math.max(0, i - capacity)
    while (i > end && now - this.at(i - 1).t < age) i--
    return i
  }
}
