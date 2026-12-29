// Capture two independent frames of the preview renderer, never the desktop.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { defaults, effects } from '../src/settings.ts'
import { open } from './browser.mjs'

// Stroke duration, settling time, release time (seconds), width of the release crop (px).
const shots = {
  flame: [0.44, 0, 0.042, 126],
  lightning: [0.51, 0, 0.12, 480],
  wave: [0.44, 0.025, 0.042, 126],
  ripple: [0.58, 0.045, 0.042, 126],
  wind: [0.49, 0.035, 0.042, 126],
  blade: [0.34, 0, 0.042, 126],
  frost: [0.61, 0, 0.21, 312],
  orrery: [0.65, 0.04, 0.32, 396],
  morpho: [0.79, 0.08, 0.3, 408],
  waterblade: [0.42, 0, 0.19, 528],
  blossom: [0.89, 0.17, 0.79, 480],
  fireworks: [0.66, 0.17, 0.46, 504],
  redstorm: [0.52, 0, 0.14, 660],
}

const dir = 'docs/effects'
mkdirSync(dir, { recursive: true })
const { browser, page } = await open(960, 600)
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  assert.equal(await page.evaluate(() => window.engine.fx.length), effects.length)
  for (const [i, id] of effects.entries()) {
    if (process.argv[2] && process.argv[2] !== id) continue
    const data = await page.evaluate(
      ({ id, settings, timing: [duration, hold, delay, crop] }) => {
        const e = window.engine
        e.change({ ...settings, auto: false })
        e.retire()
        const sheet = document.createElement('canvas')
        sheet.width = 1448
        sheet.height = 400
        const ctx = sheet.getContext('2d', { willReadFrequently: true })
        ctx.fillStyle = '#373a42'
        ctx.fillRect(960, 0, 8, 400)
        ctx.imageSmoothingQuality = 'high'

        // Advance a continuous stroke at fixed steps, independent of monitor refresh.
        const steps = Math.ceil(90 * duration)
        const base = { flame: 338, blossom: 342, fireworks: 330, waterblade: 278, morpho: 310 }[id] ?? 300
        const height = { fireworks: 74, redstorm: 74, wind: 84, morpho: 70, frost: 85, ripple: 75 }[id] ?? 100
        for (let j = 0; j <= steps; j++) {
          const u = j / steps
          const t = 4 + duration * u
          e.input.push(86 + 788 * u, base + height * Math.sin(6.28 * u - 1.15), t)
          e.frame(t)
        }
        for (let j = 1; j <= Math.round(hold * 90); j++) e.frame(4 + duration + j / 90)
        ctx.drawImage(e.canvas, 0, 100, 960, 400, 0, 0, 960, 400)
        // Flush deferred WebGL copies before rendering the release into the same canvas.
        const trail = ctx.getImageData(0, 0, 960, 400)
        const hasLight = (pixels) => pixels.data.some((v, i) => i % 4 !== 3 && v > 90)
        if (!hasLight(ctx.getImageData(680, 0, 275, 400))) throw Error(`Missing trail: ${id}`)

        e.reset()
        e.release(480, 300)
        e.frame(e.mark.z + delay)
        const h = (crop * 5) / 6
        const center = { redstorm: 267, fireworks: 328, blossom: 285 }[id] ?? 300
        ctx.drawImage(e.canvas, 480 - crop / 2, center - h / 2, crop, h, 968, 0, 480, 400)
        ctx.putImageData(trail, 0, 0)
        if (!hasLight(ctx.getImageData(968, 0, 480, 400))) throw Error(`Missing release: ${id}`)
        if (e.pipe.r.getContext().getError()) throw Error(`WebGL error: ${id}`)
        e.retire()
        return sheet.toDataURL('image/webp', 0.96)
      },
      { id, settings: defaults(i), timing: shots[id] },
    )
    assert.deepEqual(errors, [])
    assert.match(data, /^data:image\/webp;base64,/)
    writeFileSync(`${dir}/${id}.webp`, Buffer.from(data.split(',')[1], 'base64'))
    console.log(`Captured ${id}`)
  }
} finally {
  await browser.close()
}
