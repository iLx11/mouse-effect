// Replay the same hand-like, pixel-quantized sweep at different mouse report rates.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { open } from './browser.mjs'
import { defaults, effects } from '../src/settings.ts'

const baseline = process.argv.includes('--baseline')
const dir = process.env.TRAIL_OUT || `.temp/ribbon/${baseline ? 'before' : 'after'}`
mkdirSync(dir, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null },
})
try {
  await server.listen()
  process.env.URL = server.resolvedUrls.local[0].replace(/\/$/, '')
  const { browser, page } = await open(870, 390)
  try {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    for (const hz of [1000, 250, 125, 60]) {
      for (const id of effects) {
        const { image, ...stats } = await page.evaluate(
          ({ s, hz }) => {
            const e = window.engine
            e.change({ ...s, auto: false })
            e.retire()
            const fx = e.fx[s.effect]
            const ribbon = fx.ribbon ?? fx.vapor ?? (fx.pos ? fx : null)
            const steps = Math.round(hz * 0.425)
            let next = 0
            for (let j = 0; j <= steps; j++) {
              const u = j / steps
              const x = Math.round(48 + 780 * u + 0.44 * Math.sin(j * 2.7))
              const y = Math.round(159 + 39 * Math.sin(u * 5.85 - 2.22) + 2 * Math.sin(23 * u))
              const t = 4 + 0.425 * u + 0.00017 * Math.sin(j * 1.31)
              e.input.push(x, y, t)
              if (t >= next || j === steps) {
                e.frame(t)
                next = t + (hz === 60 ? 1 / 30 : 1 / 120)
              }
            }
            const pos = ribbon?.pos.array
            const sections = ribbon ? ribbon.geo.drawRange.count / 6 + 1 : 0
            let folds = 0,
              maxJump = 0
            for (let i = 1; i < sections; i++) {
              const k = i * 6
              if (pos[k] < pos[k - 6] || pos[k + 3] < pos[k - 3]) folds++
              maxJump = Math.max(maxJump, Math.abs(pos[k + 4] - pos[k - 2]))
            }
            const tip = e.input.at(e.input.count - 1)
            const tipError = ribbon
              ? Math.hypot(pos[(sections - 1) * 6] - tip.x, pos[(sections - 1) * 6 + 1] - tip.y)
              : 0
            const image = e.canvas.toDataURL().split(',')[1]
            const gl = e.pipe.r.getContext()
            const pixels = new Uint8Array(870 * 390 * 4)
            gl.readPixels(0, 0, 870, 390, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
            let lit = 0
            for (let k = 0; k < pixels.length; k++) if (k % 4 !== 3 && pixels[k] > 90) lit++
            e.frame(9)
            return { image, sections, folds, maxJump, tipError, lit, idle: e.idle, error: gl.getError() }
          },
          { s: defaults(effects.indexOf(id)), hz },
        )
        writeFileSync(`${dir}/${id}-${hz}.png`, Buffer.from(image, 'base64'))
        const { sections, folds, maxJump, tipError, lit, idle, error } = stats
        console.log(
          `${id} ${hz} Hz:`,
          sections
            ? `${folds}/${sections} backward edges, peak step ${maxJump.toFixed(2)} px`
            : `${lit} bright channels`,
        )
        assert.ok(lit > 100 && tipError < 0.001 && idle && !error, JSON.stringify(stats))
        if (!baseline && sections)
          assert.ok(sections > 50 && folds === 0 && maxJump < 18, `${id} ${hz} Hz`)
      }
    }
    for (const id of effects) {
      const result = await page.evaluate(
        (s) => {
          const e = window.engine
          e.change({ ...s, width: 2.25, auto: false })
          e.retire()
          const fx = e.fx[s.effect]
          const ribbon = fx.ribbon ?? fx.vapor ?? (fx.pos ? fx : null)
          if (!ribbon) return null
          // A noisy curvature estimate can create radial teeth even with smooth tangents.
          for (let j = 0; j <= 420; j++) {
            const a = (j * Math.PI) / 210
            e.input.push(
              Math.round(435 + 132 * Math.cos(a)),
              Math.round(195 + 132 * Math.sin(a)),
              5 + j / 1000,
            )
          }
          e.frame(5.42)
          const pos = ribbon.pos.array,
            idx = ribbon.idx.array
          let flipped = 0,
            peakStep = 0
          for (let j = 0; j < ribbon.geo.drawRange.count; j += 3) {
            const a = 3 * idx[j],
              b = 3 * idx[j + 1],
              c = 3 * idx[j + 2]
            const area =
              (pos[b] - pos[a]) * (pos[c + 1] - pos[a + 1]) -
              (pos[b + 1] - pos[a + 1]) * (pos[c] - pos[a])
            if (area > 0.001) flipped++
            if (j % 6) continue
            for (const k of [a, b])
              peakStep = Math.max(peakStep, Math.hypot(pos[k + 6] - pos[k], pos[k + 7] - pos[k + 1]))
          }
          return { flipped, peakStep, image: e.canvas.toDataURL().split(',')[1] }
        },
        defaults(effects.indexOf(id)),
      )
      if (!result) continue
      const { flipped, peakStep, image } = result
      console.log(
        `${id} wide circle: ${flipped} flipped triangles, max side step ${peakStep.toFixed(2)} px`,
      )
      writeFileSync(`${dir}/wide-${id}.png`, Buffer.from(image, 'base64'))
      if (!baseline) assert.ok(flipped === 0 && peakStep < 14, id)
    }
    if (!baseline) {
      // A bright patch alone does not prove a wake is continuous. Disable
      // sparkles and glow, then scan the rendered wake across its width.
      for (const id of ['flame', 'wave', 'wind']) {
        const missing = await page.evaluate((s) => {
          const e = window.engine
          e.change({ ...s, width: 0.25, glow: 0, particles: 0, background: 1, auto: false })
          e.retire()
          for (let j = 0; j <= 12; j++) {
            const t = 1 + j / 90
            e.input.push(45 + j * 65, 195, t)
            if ([0, 1, 4, 6, 11, 12].includes(j)) e.frame(t)
          }
          const gl = e.pipe.r.getContext(), bytes = new Uint8Array(870 * 120 * 4)
          gl.readPixels(0, 135, 870, 120, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
          let gaps = 0
          for (let x = 70; x < 800; x++) {
            let peak = 0
            for (let k = x * 4; k < bytes.length; k += 870 * 4)
              peak = Math.max(peak, bytes[k], bytes[k + 1], bytes[k + 2])
            if (peak < 3) gaps++
          }
          return gaps
        }, defaults(effects.indexOf(id)))
        console.log(`${id}: ${missing}/730 blank columns in thin wake`)
        assert.equal(missing, 0, id)
      }
      for (const name of ['slow', 'circle', 'reverse', 'split']) {
        const result = await page.evaluate(
          ({ name, s }) => {
            const e = window.engine
            e.change({ ...s, auto: false })
            e.retire()
            const ribbon = e.fx[s.effect].ribbon
            const m = e.input
            let maxError = 0
            for (let j = 0; j <= 450; j++) {
              const u = j / 450
              let x = 86 + u * 698,
                y = 140 + 10 * Math.sin(8 * u)
              if (name === 'slow') {
                x = 342 + u * 152
                y = 161 + u * 47
              } else if (name === 'circle') {
                x = 435 + Math.cos(u * 10) * 130
                y = 195 + Math.sin(u * 10) * 130
              } else if (name === 'reverse') {
                x = 164 + 549 * (1 - Math.abs(2 * u - 1))
                y = 91 + 202 * u
              } else if (j === 225) m.break()
              const t = 1 + j / 1000
              m.push(Math.round(x * 1.25) / 1.25, Math.round(y * 1.25) / 1.25, t)
              if (j % 10 || !m.count) continue
              e.frame(t)
              const pos = ribbon.pos.array,
                idx = ribbon.idx.array
              const head = m.at(m.count - 1)
              const k = 6 * head.index
              maxError = Math.max(maxError, Math.hypot(pos[k] - head.x, pos[k + 1] - head.y))
              for (let i = 0; i < ribbon.geo.drawRange.count; i += 3) {
                const a = idx[i],
                  b = idx[i + 2]
                if (m.at(a >> 1).stroke !== m.at(b >> 1).stroke) throw Error('Linked separate strokes')
                if (!Number.isFinite(pos[3 * a] + pos[3 * a + 1])) throw Error('Non-finite ribbon')
              }
            }
            const image = e.canvas.toDataURL().split(',')[1]
            e.frame(6)
            return { image, maxError, idle: e.idle }
          },
          { name, s: defaults(effects.indexOf('waterblade')) },
        )
        writeFileSync(`${dir}/${name}.png`, Buffer.from(result.image, 'base64'))
        assert.ok(result.maxError < 0.001 && result.idle, name)
        console.log(name, 'max tip error:', result.maxError)
      }
    }
    if (!baseline) {
      await page.setViewportSize({ width: 390, height: 844 })
      const pixels = await page.evaluate((s) => {
        const e = window.engine
        e.change({ ...s, auto: false })
        e.retire()
        for (let j = 0; j <= 36; j++) {
          e.input.push(36 + j * 9, 405 + 64 * Math.sin(j * 0.14), 1 + j / 90)
          e.frame(1 + j / 90)
        }
        const gl = e.pipe.r.getContext(), bytes = new Uint8Array(390 * 844 * 4)
        gl.readPixels(0, 0, 390, 844, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
        let lit = 0
        for (let k = 2; k < bytes.length; k += 4) if (bytes[k] > 90) lit++
        return { lit, image: e.canvas.toDataURL().split(',')[1] }
      }, defaults(effects.indexOf('waterblade')))
      assert.ok(pixels.lit > 100)
      writeFileSync(`${dir}/portrait.png`, Buffer.from(pixels.image, 'base64'))
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
