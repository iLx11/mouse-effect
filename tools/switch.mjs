// Include the very first displayed frames, unlike the steady-state benchmark.
import { open } from './browser.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { page, browser } = await open(1920, 1080)
try {
  const result = await page.evaluate(async () => {
    const e = window.engine,
      { defaults } = await import('/src/settings.ts')
    const loaded = performance.now()
    const output = []
    e.demo = (t) => e.input.push(960 + 718 * Math.sin(t * 2.37), 540 + 375 * Math.sin(t * 4.74), t)
    for (const i of [9, 10, 12, 1, 11, 9, 10, 12, 1, 11]) {
      const dt = []
      let last = await new Promise(requestAnimationFrame)
      e.change(defaults(i))
      for (let j = 0; j < 78; j++) {
        const t = await new Promise(requestAnimationFrame)
        dt.push(t - last)
        last = t
      }
      output.push({
        i,
        max: Math.max(...dt),
        over20: dt.filter((x) => x > 20.5).length,
        gl: e.pipe.r.getContext().getError(),
        geometries: e.pipe.r.info.memory.geometries,
      })
    }
    return { loaded, output }
  })
  console.log(result)
  assert.ok(result.output.every((r) => !r.gl))
  writeFileSync(
    'report/v1.3/switch-' + (process.argv[2] || 'after') + '.json',
    JSON.stringify(result, null, 2),
  )
} finally {
  await browser.close()
}
