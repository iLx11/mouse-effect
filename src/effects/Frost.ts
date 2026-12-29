import type { Frame, Pipeline } from '../engine/Pipeline'
import type { Sample } from '../engine/InputManager'
import { ease, MotifTrail, rand, tau } from './MotifTrail'
import frag from '../glsl/frost.glsl?raw'

export class Frost extends MotifTrail {
  readonly releaseDuration = 0.69
  constructor(p: Pipeline) {
    super(p, frag, 28)
  }
  // Local +X is the tip. Keep the foot planted while a prism grows; only the
  // broken pieces gain independent velocity in the last half of its life.
  private spear(x: number, y: number, theta: number, len: number, seed: number, light: number) {
    const h = len * 0.5
    this.put(
      x + Math.cos(theta) * h,
      y + Math.sin(theta) * h,
      h,
      len * (0.104 + 0.106 * seed),
      theta,
      light,
      seed,
    )
  }
  protected anchor({ s }: Frame, a: Sample, u: number, r: number) {
    const side = r > 0.41 ? 1 : -1,
      k = rand(a.index + 218),
      l = rand(a.index * 19 + 41)
    const peak = (0.45 + 0.84 * a.power + 0.21 * a.burst) * s.width
    const angle = Math.atan2(a.dy, a.dx) + side * (1.38 + 0.96 * k) + 0.27 * a.turn
    const rise = ease(u * 6.8 + 0.15),
      split = Math.max(0, u - 0.43) ** 2
    const len = (27 + 66 * l * l) * peak * rise * (1 - u * u)
    const x = a.x + split * (r - 0.5) * 85,
      y = a.y - split * 110
    const light = (0.5 + 0.58 * l) * (1 - u * u) * (0.82 + 1.05 * Math.exp(-((u - 0.13) ** 2) * 153))
    this.spear(x, y, angle + split * side, len, k, light)
    this.spear(x, y, angle - side * (0.34 + 0.47 * l), len * (0.46 + 0.27 * r), l, light * 0.68)
    if (k > 0.67) this.spear(x, y, angle + side * 0.51, len * 0.54, 1 - k, light * 0.91)
    const glint = Math.sin(11 * u + k * 9) ** 12
    if (glint > 0.06)
      this.put(
        x + Math.cos(angle) * len,
        y + Math.sin(angle) * len,
        10 * peak,
        15 * peak,
        k * 0.6,
        glint * light,
        r,
        1,
      )
  }
  protected scatter({ s }: Frame, a: Sample, u: number, r: number) {
    const k = rand(81 + a.index * 43),
      theta = Math.atan2(a.dy, a.dx) + (r > 0.5 ? 1 : -1) * (1.13 + k * 1.85),
      d = (35 + 114 * r) * (0.49 + a.power * 0.65 + 0.32 * a.burst) * ease(u * 1.34) * s.width,
      size = (1.8 + 8.4 * k * k) * s.width * (1 - u * u)
    this.put(
      a.x + Math.cos(theta) * d,
      a.y + Math.sin(theta) * d + 115 * u * u - 45 * u,
      size,
      size * 0.39,
      theta + u * (4 + 4 * r),
      1.36 * (1 - u),
      r,
    )
  }
  protected blossom({ s }: Frame, x: number, y: number, u: number) {
    const spread = ease(u * 2.1),
      scale = s.width ** 0.5,
      fade = 1 - u * u,
      reach = scale * (13 + 77 * spread)
    for (let i = 0; i < 18; i++) {
      const r = rand(i + 8),
        theta = (i * tau) / 18 - 0.19 + 0.12 * r + u * u * 0.14,
        len = reach * (i % 3 === 0 ? 1 : 0.41 + 0.33 * r) * fade,
        base = scale * (12 + 39 * u * u)
      this.spear(
        x + Math.cos(theta) * base,
        y + Math.sin(theta) * base,
        theta,
        len,
        r,
        fade * (1.6 - 0.68 * r),
      )
      if (i % 3 === 0)
        this.put(
          x + Math.cos(theta) * (base + len),
          y + Math.sin(theta) * (base + len),
          12,
          20,
          theta,
          fade,
          r,
          1,
        )
    }
  }
}
