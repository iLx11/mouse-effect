import type { Pipeline, Frame } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import { MotifTrail, ease, rand, tau } from './MotifTrail'
import frag from '../glsl/orrery.glsl?raw'

export class Orrery extends MotifTrail {
  readonly releaseDuration = 0.84
  constructor(p: Pipeline) {
    super(p, frag, 82)
  }
  private dial(x: number, y: number, angle: number, r: number, light: number) {
    this.put(x, y, r, r, angle, light, 0.5, 1)
    for (let i = 0; i < 3; i++) {
      const theta = angle * 1.75 + (tau * i) / 3,
        l = r * 0.815
      this.put(
        x + Math.cos(theta) * l,
        y + Math.sin(theta) * l,
        r * 0.128,
        r * 0.169,
        angle * 0.45,
        light * 1.8,
        i / 3,
      )
    }
  }
  protected head(f: Frame, a: Sample, u: number) {
    const r = (30 + 48 * a.power + 9 * a.burst) * Math.sqrt(f.s.width)
    const open = ease(2 * u + 0.08),
      fade = (1 - u) ** 1.4
    // Let the gyroscope catch up on braking, then coast to a stop.
    const drift = r * 0.87 * (1 - open)
    this.dial(
      a.x - a.dx * drift,
      a.y - a.dy * drift,
      f.time * 0.48 + open * 0.6,
      r * (1 + 0.29 * open),
      fade * 1.32,
    )
  }
  protected anchor({ s, time }: Frame, a: Sample, u: number, r: number) {
    const phase = time * 3.8 + r * tau + a.d * 0.013,
      off = Math.sin(phase) * (5 + 40 * u) * s.width * a.power,
      x = a.x - a.dy * off,
      y = a.y + a.dx * off - 24 * u * u,
      radius = (8 + 20 * r * r) * (0.58 + 0.5 * a.power) * s.width,
      twinkle = 0.45 + 0.8 * (0.5 + 0.5 * Math.cos(phase * 1.6)) ** 3
    this.put(x, y, radius, radius * 1.25, phase * 0.091, twinkle * (1 - u * u) * 1.8, r)
    if (r > 0.67) this.put(x, y, radius * 1.44, radius * 1.44, -u * 0.86, 0.75 * (1 - u), r, 2)
  }
  protected scatter({ s }: Frame, a: Sample, u: number, r: number) {
    const k = rand(7891 + a.index * 13),
      theta = 1.54 + Math.sin(tau * k) * 0.87,
      d =
        (r > 0.48 ? 1 : -1) * (22 + 113 * r * k) * s.width * (a.power + 0.5 * a.burst) * ease(u * 1.15),
      drift = Math.sin(u * 6 + tau * r) * u * 23,
      x = a.x + d * (a.dx * Math.cos(theta) - a.dy * Math.sin(theta)) + a.dx * drift,
      y = a.y + d * (a.dy * Math.cos(theta) + a.dx * Math.sin(theta)) + a.dy * drift - 38 * u * u,
      size = (2.2 + 6 * k ** 4) * s.width * (1 - u * u)
    this.put(x, y, size, size * 1.35, r * 0.51, (0.34 + 1.7 * Math.sin(7 * u + k * 9) ** 4) * (1 - u), r)
  }
  protected blossom({ s }: Frame, x: number, y: number, u: number) {
    const open = ease(1.75 * u),
      l = 1 - u * u,
      r = (31 + 102 * open) * Math.sqrt(s.width)
    this.dial(x, y, open * 1.12 + u * 0.55, r, l * 1.67)
    this.put(x, y, r * 0.74, r * 0.74, -open * 0.73, l, 0.43, 2)
    for (let i = 0; i < 8; i++) {
      const t = (i * tau) / 8 - 0.34 * open,
        d = (i % 2 ? 1.08 : 0.61) * r,
        w = (i % 2 ? 9 : 16) * l
      this.put(x + Math.cos(t) * d, y + Math.sin(t) * d, w, w * 1.55, t, l * 2.1, 0.72)
    }
  }
}
