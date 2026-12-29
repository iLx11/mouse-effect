import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { browser, page } = await open(480, 420)
try {
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  for (const i of [1, 9, 10, 11, 12]) {
    const result = await page.evaluate(async (i) => {
      const { defaults } = await import('/src/settings.ts')
      const e = window.engine
      e.change(defaults(i))
      e.frame(performance.now() * 0.001)
      const gl = e.pipe.r.getContext(),
        buffer = new Uint8Array(480 * 420 * 4)
      const read = () => {
        gl.readPixels(0, 0, 480, 420, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
        return buffer.slice()
      }
      const before = read()
      e.release(240, 210)
      const start = performance.now() * 0.001
      const pictures = []
      for (const t of i === 1
        ? [0.055, 0.14, 0.26]
        : i === 9 || i === 12
          ? [0.08, 0.19, 0.38]
          : [0.15, 0.46, 0.92]) {
        e.frame(start + t)
        pictures.push(e.canvas.toDataURL())
      }
      const during = read()
      e.frame(start + 2.6)
      const after = read()
      return {
        pictures,
        lit: during.filter((v, j) => Math.abs(v - before[j]) > 8).length,
        left: after.filter((v, j) => Math.abs(v - before[j]) > 1).length,
        idle: e.idle,
        error: gl.getError(),
      }
    }, i)
    const { pictures, ...report } = result
    console.log(i, report)
    assert.ok(report.lit > 100 && report.left === 0 && report.idle && report.error === 0)
    for (const [k, url] of pictures.entries())
      writeFileSync(`report/v1.3/click-${i}-${k}.png`, Buffer.from(url.split(',')[1], 'base64'))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
