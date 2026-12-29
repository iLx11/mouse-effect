import test from 'node:test'
import assert from 'node:assert/strict'
import { InputManager, crosses } from '../src/engine/InputManager.ts'
import { PerformanceManager } from '../src/engine/PerformanceManager.ts'
test('slow input rejects tiny jitter, preserving the tip', () => {
  const m = new InputManager()
  m.push(20, 20, 0)
  m.push(20.04, 20, 0.005)
  assert.equal(m.count, 0)
  m.push(21, 20, 0.012)
  assert.equal(m.at(m.count - 1).x, 21)
  assert.ok(m.at(0).power < 0.42)
})
test('fast diagonal is continuous and acceleration boosts energy', () => {
  const m = new InputManager()
  m.push(0, 0, 0)
  m.push(1, 0, 0.01)
  m.push(1480, 550, 0.026)
  assert.ok(m.at(m.count - 1).burst > 0.95)
  for (let i = 1; i < m.count; i++) {
    let a = m.at(i - 1),
      b = m.at(i)
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 9)
  }
  assert.equal(m.at(m.count - 1).x, 1480)
})
test('turns and stationary gaps', () => {
  const m = new InputManager()
  m.push(0, 0, 0)
  m.push(30, 0, 0.01)
  m.push(0, 0, 0.02)
  const a = m.at(m.count - 1)
  assert.ok(Math.abs(a.turn) > 3)
  assert.ok(m.rest(0.5) > 0.47)
  m.push(500, 350, 0.6)
  m.push(501, 351, 0.61)
  assert.notEqual(a.stroke, m.at(m.count - 1).stroke)
  assert.equal(m.start(20, 1), m.count)
})
test('a pixel staircase has stable heading and pressure without losing the cursor tip', () => {
  const m = new InputManager()
  for (let i = 0; i <= 400; i++) {
    const x = i * 0.8,
      y = Math.round(i / 4) * 0.8
    m.push(x, y, i / 1000)
    if (i < 64) continue
    const p = m.at(m.count - 1)
    assert.deepEqual([p.x, p.y], [x, y])
    assert.ok(Math.abs(p.turn) < 0.1 && p.burst < 0.2)
    assert.ok(Math.abs(Math.hypot(p.dx, p.dy) - 1) < 1e-6)
  }
  m.push(315, 80, 0.401)
  assert.ok(Math.abs(m.at(m.count - 1).turn) > 2.7)
})
test('a coalesced first move covers the whole screen without drawing on entry', () => {
  const m = new InputManager()
  m.push(0, 0, 0)
  assert.equal(m.count, 0)
  m.push(3840, 2160, 0.045)
  assert.deepEqual([m.at(0).x, m.at(0).y, m.at(0).t], [0, 0, 0])
  for (let i = 1; i < m.count; i++) {
    const p = m.at(i)
    assert.equal(p.from, m.at(i - 1).d)
    assert.ok(p.d - p.from < 6.61 && p.t > m.at(i - 1).t)
  }
  m.break()
  const count = m.count
  m.push(200, 200, 0.05)
  m.push(204, 200, 0.055)
  assert.equal(m.at(count).from, m.at(count).d)
  assert.notEqual(m.at(count).stroke, m.at(count - 1).stroke)
})
test('distance anchors survive different report rates and ring overwrite', () => {
  for (const step of [1, 2, 4, 16]) {
    const m = new InputManager()
    let anchors = 0
    for (let x = 0; x <= 16384; x += step) {
      const prev = m.count
      m.push(x, 0, x / 1600)
      for (let i = prev; i < m.count; i++) if (crosses(m.at(i), 8)) anchors++
    }
    assert.equal(anchors, 2049)
    const a = m.at(m.start(11, 11))
    assert.ok(a.d > a.from)
  }
})
test('a resampled long move blends pressure and retains the final acceleration', () => {
  const m = new InputManager()
  m.push(0, 0, 0)
  m.push(1, 0, 0.01)
  m.push(180, 30, 0.035)
  for (let i = 2; i < m.count; i++) {
    const change = m.at(i).power - m.at(i - 1).power
    assert.ok(change > 0 && change < 0.05)
  }
  assert.equal(m.at(m.count - 1).burst, 1)
})
test('rapid circles wrap safely after 20000 samples', () => {
  const m = new InputManager()
  for (let i = 0; i < 20000; i++)
    m.push(50 + 100 * Math.sin(i / 10), 50 + 100 * Math.cos(i / 10), i * 0.003)
  assert.equal(m.count - m.start(60, 60), 4096)
  assert.ok(m.distance > 199000)
  assert.ok(Number.isFinite(m.at(m.count - 1).speed))
})
test('hysteresis reduces load and recovers without exceeding cap', () => {
  const p = new PerformanceManager()
  for (let i = 0; i < 160; i++) p.tick(0.04, 2, true)
  assert.equal(p.quality, 0)
  for (let i = 0; i < 1600; i++) p.tick(0.01, 2, true)
  assert.equal(p.quality, 2)
  p.tick(0.1, 3, false)
  assert.equal(p.quality, 3)
})

import { Region, Footprint } from '../src/engine/Region.ts'
import { renderScale, gpuLabel } from '../src/Graphics.ts'
test('desktop budget preserves aspect ratio, low settings and native opt-out', () => {
  assert.equal(renderScale(2048, 1152, 1.25, 'balanced'), 0.9375)
  assert.equal(renderScale(2048, 1152, 1.25, 'economy'), 0.78125)
  assert.equal(renderScale(2048, 1152, 1.25, 'native'), 1.25)
  assert.equal(renderScale(1280, 720, 0.68, 'balanced'), 0.68)
  assert.equal(
    gpuLabel('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)'),
    'Intel Iris Xe Graphics',
  )
})
test('preserve the complete discrete GPU model and mobile suffix', () => {
  const nvidia = 'NVIDIA GeForce RTX 3070 Ti Laptop GPU'
  assert.equal(
    gpuLabel(`ANGLE (NVIDIA, ${nvidia} (0x000024A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`),
    nvidia,
  )
  assert.equal(gpuLabel(nvidia), nvidia)
})
test('clip maps coordinates outward and never leaks beyond the framebuffer', () => {
  const r = new Region()
  let rect = []
  const out = {
    set(...xywh) {
      rect = xywh
    },
  }
  r.pixels(100, 100, 200, 200, 0, out)
  assert.equal(rect[2] * rect[3], 0)
  r.add(2.1, 5.25, 4)
  r.pixels(100, 100, 200, 200, 0, out)
  assert.deepEqual(rect, [0, 181, 13, 17])
  r.add(101, 101, 2)
  r.pixels(100, 100, 200, 200, 8, out)
  assert.deepEqual(rect, [0, 0, 200, 200])
})
test('simulation retires old regions even during uninterrupted motion', () => {
  const f = new Footprint()
  f.stamp(1, 50, 150, 10)
  f.stamp(1.08, 70, 150, 10)
  f.stamp(2, 1200, 550, 10)
  f.update(2, 1.5, 0)
  assert.ok(f.left < 50 && f.right >= 1210)
  f.update(2.8, 1.5, 0)
  assert.ok(f.left > 1000 && f.right >= 1210)
  for (let i = 0; i < 4096; i++) f.stamp(5 + i / 16, 500, 200, 10)
  f.update(261, 1.5, 0)
  assert.ok(f.left > 300 && f.right < 700)
  f.clear()
  f.update(261, 1.5, 0)
  assert.ok(f.right < f.left)
})

import { defaults, effects, names, palette, lifetime, shortcuts } from '../src/settings.ts'
test('legacy preset ids are stable and every slot has complete material defaults', () => {
  assert.deepEqual(effects.slice(0, 6), ['flame', 'lightning', 'wave', 'ripple', 'wind', 'blade'])
  assert.equal(new Set(effects).size, 13)
  assert.deepEqual(effects.slice(6, 9), ['frost', 'orrery', 'morpho'])
  assert.equal(new Set(shortcuts).size, effects.length)
  assert.equal(names.length, effects.length)
  assert.equal(palette.length, effects.length)
  for (const [i] of effects.entries()) {
    const s = defaults(i)
    assert.match(s.color, /^#[0-9a-f]{6}$/i)
    assert.ok(Number.isFinite(lifetime(s)) && lifetime(s) > 0)
    assert.ok(lifetime({ ...s, decay: 2 }) > lifetime(s))
  }
})
