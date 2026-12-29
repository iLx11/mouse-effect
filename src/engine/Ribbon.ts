import * as T from 'three'
import type { Frame, Pipeline, Effect } from './Pipeline'
import { capacity, type InputManager } from './InputManager'
import vert from '../glsl/blade.vert?raw'
export interface StripProfile {
  seconds?: number
  scale?: number
  raisedEdge?: boolean
  blade?: boolean
}
export class Ribbon implements Effect {
  geo = new T.BufferGeometry()
  pos = new T.BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(T.DynamicDrawUsage)
  attr = new T.BufferAttribute(new Float32Array(capacity * 8), 4).setUsage(T.DynamicDrawUsage)
  idx = new T.BufferAttribute(new Uint16Array(capacity * 6), 1).setUsage(T.DynamicDrawUsage)
  private smooth = new Float32Array(capacity * 4)
  private path = new Float32Array(capacity * 2)
  p: Pipeline
  mesh
  constructor(
    p: Pipeline,
    shade: string,
    private profile: StripProfile = {},
  ) {
    this.p = p
    this.geo.setAttribute('position', this.pos)
    this.geo.setAttribute('trail', this.attr)
    this.geo.setIndex(this.idx)
    this.mesh = p.mesh(p.material(shade, vert, true), this.geo)
  }
  // Filter in both directions along the available stroke. Sampling by distance
  // avoids dependence on mouse report rate and never waits for another event.
  private prepare(input: InputManager, first: number, end: number, radius: number) {
    const data = this.smooth
    for (let pass = 0; pass < 2; pass++) {
      const step = pass ? -1 : 1
      let dx = 0,
        dy = 0,
        power = 0,
        turn = 0,
        sx = 0,
        sy = 0
      for (let i = pass ? end : first; i >= first && i <= end; i += step) {
        const a = input.at(i),
          k = (i - first) * 4
        if (i === (pass ? end : first)) {
          // Do not let a single quantized pixel rotate the entire tip.
          let j = i + step
          while (j > first && j < end && Math.abs(input.at(j).d - a.d) < radius) j += step
          const b = input.at(j)
          const inv = 1 / (b.d - a.d)
          sx = dx = (b.x - a.x) * inv
          sy = dy = (b.y - a.y) * inv
          power = a.power
          turn = 0
        } else {
          const b = input.at(i - step)
          const ds = a.d - b.d,
            w = 1 - Math.exp(-Math.abs(ds) / radius)
          const vx = (a.x - b.x) / ds,
            vy = (a.y - b.y) / ds
          const near = 1 - Math.exp(-Math.abs(ds) / 5)
          sx += (vx - sx) * near
          sy += (vy - sy) * near
          dx += (vx - dx) * w
          dy += (vy - dy) * w
          power += (a.power - power) * w
          turn += (Math.min(24, Math.abs(a.turn) * 42) - turn) * w
        }
        const j = (i - first) * 2
        if (!pass) {
          this.path[j] = sx
          this.path[j + 1] = sy
          data[k] = dx
          data[k + 1] = dy
          data[k + 2] = power
          data[k + 3] = turn
        } else {
          // Integrate short-range tangent differences to remove pixel stairs
          // from the spine. Keep both ends locked to their input positions.
          const weight = Math.min(5, a.d - input.at(first).d, input.at(end).d - a.d) * 0.5
          this.path[j] = a.x + weight * (sx - this.path[j])
          this.path[j + 1] = a.y + weight * (sy - this.path[j + 1])
          // Opposing tangents cancel at a hairpin instead of flipping a full-width quad.
          data[k] = (data[k] + dx) * 0.5
          data[k + 1] = (data[k + 1] + dy) * 0.5
          data[k + 2] = (data[k + 2] + power) * 0.5
          data[k + 3] = (data[k + 3] + turn) * 0.5
        }
      }
    }
  }
  render(f: Frame) {
    const { input, time, s } = f,
      limit = (this.profile.seconds ?? 0.83) * s.length * s.decay,
      first = input.start(time, limit)
    const scale = s.width * (this.profile.scale ?? 1),
      radius = Math.max(12, 18 * Math.sqrt(scale)),
      tail = Math.max(68, scale * 65),
      tip = Math.max(106, scale * 65),
      data = this.smooth
    let count = 0,
      start = first,
      end = first - 1
    for (let i = first; i < input.count; i++) {
      const a = input.at(i),
        k = (i - first) * 2,
        age = Math.max(0, (time - a.t) / limit)
      if (i > end) {
        start = end = i
        while (end + 1 < input.count && input.at(end + 1).stroke === a.stroke) end++
        if (end === start) continue
        this.prepare(input, start, end, radius)
      } else {
        const d = this.idx.array
        d[count++] = k - 2
        d[count++] = k - 1
        d[count++] = k
        d[count++] = k
        d[count++] = k - 1
        d[count++] = k + 1
      }
      const n = (i - start) * 4,
        dx = data[n],
        dy = data[n + 1],
        power = data[n + 2],
        edge = Math.min(1, (a.d - input.at(start).d) / tail, (input.at(end).d - a.d) / tip),
        taper = Math.min(edge * (1 + edge * (1 - edge)), Math.sqrt(1 - age))
      const path = this.path,
        m = (i - start) * 2,
        x = path[m],
        y = path[m + 1]
      const width =
          taper *
          scale *
          ((this.profile.blade ? 38 : 30) + (this.profile.blade ? 66 : 78) * power + data[n + 3]),
        shift =
          taper *
          power *
          (this.profile.raisedEdge
            ? Math.sin(age * 3.14) * 29
            : Math.sin(a.d * 0.018 + time * 2.8) * age * 21)
      for (let j = 0; j < 2; j++) {
        let off = (j - (this.profile.raisedEdge ? 0.19 : 0.5)) * width + shift
        // Each triangle has one free corner and one complete cross-section.
        // Keep the corner on the correct side of that section's normal line.
        const side = j ? 1 : -1,
          b = n + side * 4
        if (b >= 0 && b <= (end - start) * 4) {
          const bx = data[b],
            by = data[b + 1],
            bend = side * (dx * by - dy * bx)
          const run = side * (bx * (path[m + side * 2] - x) + by * (path[m + side * 2 + 1] - y))
          if (off * bend > 0 && off * bend > 0.8 * run) off = (0.8 * Math.max(0, run)) / bend
        }
        this.p.region.add(x - dy * off, y + dx * off, 2)
        this.pos.setXYZ(k + j, x - dy * off, y + dx * off, 0)
        this.attr.setXYZW(k + j, a.d, j, age, Math.sqrt(taper) * (1 - age) * (0.55 + power * 0.96))
      }
    }
    this.geo.setDrawRange(0, count)
    if (!count) return
    for (const a of [this.idx, this.pos, this.attr]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, a === this.idx ? count : (input.count - first) * 2 * a.itemSize)
      a.needsUpdate = true
    }
    this.p.draw(this.mesh)
  }
  reset() {
    this.geo.setDrawRange(0, 0)
  }
  dispose() {
    this.geo.dispose()
  }
}
