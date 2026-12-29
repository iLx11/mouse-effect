import { Ribbon } from '../engine/Ribbon'
import { crosses } from '../engine/InputManager'
import ion from '../glsl/ion.glsl?raw'
import { Batch } from '../engine/Batch'
import type { Pipeline, Frame, Effect } from '../engine/Pipeline'
import vert from '../glsl/arc.vert?raw'
import frag from '../glsl/lightning.glsl?raw'
const random = (n: number) => {
  let x = Math.imul(n ^ 0x32577, 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
const wobble = (n: number, phase: number) => {
  const i = Math.floor(phase),
    a = phase - i
  return random(n + i) * (1 - a) + random(n + i + 1) * a - 0.5
}
export class Lightning implements Effect {
  readonly releaseDuration = 0.46
  batch = new Batch(4096, ['ends', 'energy'])
  mesh
  vapor: Ribbon
  p: Pipeline
  constructor(p: Pipeline) {
    this.p = p
    this.vapor = new Ribbon(p, ion, { seconds: 0.72, scale: 1.53 })
    this.mesh = p.mesh(p.material(frag, vert, true), this.batch.geo)
  }
  segment(x: number, y: number, X: number, Y: number, r: number, l: number, branch = false) {
    const b = this.batch
    if (b.count >= b.max || l < 0.003) return
    this.p.region.add(x, y, r * 6 + 2)
    this.p.region.add(X, Y, r * 6 + 2)
    const i = b.count++ * 8,
      d = b.data
    d[i] = x
    d[i + 1] = y
    d[i + 2] = X
    d[i + 3] = Y
    d[i + 4] = r
    d[i + 5] = l
    d[i + 6] = branch ? 1 : 0
  }
  fork(
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    power: number,
    id: number,
    level: number,
  ) {
    for (let i = 0; i < 7; i++) {
      const theta = angle + (random(id + i * 31) - 0.5) * 1.82,
        X = x + (Math.cos(theta) * len) / 7,
        Y = y + (Math.sin(theta) * len) / 7
      this.segment(x, y, X, Y, width * (1 - i / 9), power * (1 - i / 8), true)
      if (level && i === 2)
        this.fork(
          X,
          Y,
          angle + (random(id + 12) > 0.5 ? 1 : -1) * 1.12,
          len * 0.57,
          width * 0.69,
          power * 0.78,
          id * 17,
          level - 1,
        )
      x = X
      y = Y
    }
  }
  render(f: Frame) {
    this.vapor.render(f)
    const { input, time, s } = f,
      b = this.batch
    b.count = 0
    let x = 0,
      y = 0,
      xt = 0,
      yt = 0,
      last = -1
    for (let i = input.start(time, 0.73 * s.length * s.decay); i < input.count; i++) {
      const a = input.at(i)
      if (!crosses(a, 8) && i < input.count - 1 && input.at(i + 1).stroke === a.stroke) continue
      const u = Math.max(0, time - a.t) / ((0.27 + 0.46 * a.power) * s.length * s.decay),
        key = Math.floor(a.d / 49),
        base = key * 329
      const noise =
        wobble(base, time * 11) * 32 +
        wobble(i * 73, time * 20) * 16 +
        Math.sin(a.d * 0.048 + time * 17) * 5
      const scale = Math.min(1, (input.distance - a.d) / 42) * a.power * s.width,
        X = a.x + noise * scale * a.dy,
        Y = a.y - noise * scale * a.dx
      const flicker =
          scale * (29 * Math.sin(time * 14 + a.d * 0.026) + wobble(base + 5, time * 10) * 27),
        xt2 = X + flicker * a.dy,
        yt2 = Y - flicker * a.dx
      if (last === a.stroke && u < 1) {
        const power =
            (1 - u) ** 1.65 * (0.9 + 0.39 * Math.sin(time * 43 - a.d * 0.034) + 0.29 * a.burst),
          r =
            (0.97 + 2.16 * a.power) * s.width * (0.7 + 0.92 * random(i * 322 + 7) ** 3 + 0.42 * a.burst)
        this.segment(x, y, X, Y, r, power)
        if (f.q > 0 && random(i * 53 + 29) < 0.17) {
          const reach = (random(i * 39) - 0.5) * 66 * scale
          this.segment(
            X,
            Y,
            X + reach * (a.dx - a.dy),
            Y + reach * (a.dy + a.dx),
            r * 1.43,
            power * 1.08,
          )
        }
        if (f.q > 0 && a.power > 0.44)
          this.segment(
            xt,
            yt,
            xt2,
            yt2,
            r * 0.39,
            power * (0.48 + 0.31 * Math.sin(a.d * 0.027 - time * 38)),
            true,
          )
        if (random(i * 19) < (0.39 + 0.18 * a.burst) * a.power)
          this.fork(
            X,
            Y,
            Math.atan2(a.dy, a.dx) +
              (random(i * 12) > 0.5 ? 1 : -1) *
                (1 + random(i + 5) * 1.5 + 0.51 * wobble(i * 145, time * 11)),
            (34 + random(i * 3) * 88) * a.power,
            r * 0.48,
            Math.sqrt(power) * 1.43,
            i * 47 + 2,
            f.q > 0 ? 1 : 0,
          )
      }
      x = X
      y = Y
      xt = xt2
      yt = yt2
      last = a.stroke
    }
    if (b.count) {
      b.upload()
      this.p.draw(this.mesh)
    }
  }
  burst(f: Frame, x: number, y: number, u: number) {
    this.batch.count = 0
    const k = Math.sqrt(f.s.width),
      seed = Math.floor(x * 7 + y),
      radius = (1 - (1 - Math.min(1, u * 2.9)) ** 3) * k
    for (let j = 0; j < 8; j++) {
      const id = seed + 137 * j,
        theta = j * 0.7854 + random(id) * 0.5,
        reach = (73 + random(id * 13) * 113) * radius
      let X = x,
        Y = y
      for (let i = 1; i <= 11; i++) {
        const t = i / 11,
          key = id + 53 * i,
          angle = theta + (0.7 - 0.49 * t) * (random(key) - 0.5) + 0.14 * wobble(key, u * 7)
        const px = x + Math.cos(angle) * reach * t,
          py = y + Math.sin(angle) * reach * t
        const light = (1 - u) ** 1.44 * (0.76 + 0.45 * Math.sin(t * 8 - u * 27 + j) + 0.41 * (1 - t))
        if (t > u * u) this.segment(X, Y, px, py, (3.12 - 2.32 * t) * k, light, j % 3 === 2)
        if ((i === 3 || i === 7) && u < 0.91)
          this.fork(
            px,
            py,
            angle + (i === 3 ? 1.18 : -0.95),
            reach * (1 - t) * 0.82,
            1.5 * k,
            light * 1.48,
            key,
            f.q > 0 ? 1 : 0,
          )
        X = px
        Y = py
      }
    }
    if (this.batch.count) {
      this.batch.upload()
      this.p.draw(this.mesh)
    }
  }
  reset() {
    this.vapor.reset()
    this.batch.count = 0
  }
  dispose() {
    this.vapor.dispose()
    this.batch.dispose()
  }
}
