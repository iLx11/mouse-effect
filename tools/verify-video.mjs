import { chromium } from 'playwright-core'

import { writeFileSync } from 'node:fs'
let b = await chromium.launch({ channel: 'chrome', headless: true })
let p = await b.newPage()
try {
  await p.goto('http://localhost:1420/index.html?test')
  let r = await p.evaluate(async () => {
    const v = document.createElement('video')
    v.muted = true
    document.body.replaceChildren(v)
    v.src = '/report/v1.3/Flux-Trails.mp4'
    const c = document.createElement('canvas')
    c.width = 960
    c.height = 1350
    const ctx = c.getContext('2d')
    const times = [1.78, 3.19, 6.67, 8.27, 11.37, 12.74, 16.17, 17.64, 20.92, 22.68]
    const actual = []
    // Sequential decode also works for fragmented recordings that do not have a seek index.
    await new Promise((resolve, reject) => {
      const check = (_, frame) => {
        const i = actual.length
        if (frame.mediaTime >= times[i]) {
          ctx.drawImage(v, (i % 2) * 480, Math.floor(i / 2) * 270, 480, 270)
          actual.push(frame.mediaTime)
        }
        if (actual.length === times.length) resolve()
        else v.requestVideoFrameCallback(check)
      }
      v.onended = () => reject(new Error(`Only got ${actual.length} frames`))
      v.requestVideoFrameCallback(check)
      v.play().catch(reject)
    })
    v.pause()
    if (actual.some((t, i) => Math.abs(times[i] - t) > 0.15))
      throw Error('Decode timestamps out of range: ' + actual.join(','))
    return { actual, image: c.toDataURL(), size: [v.videoWidth, v.videoHeight], duration: v.duration }
  })
  console.log(r.size, r.duration, r.actual)
  writeFileSync('report/v1.3/frames.png', Buffer.from(r.image.split(',')[1], 'base64'))
} finally {
  await b.close()
}
