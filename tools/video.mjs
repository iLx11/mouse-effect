// Encode a fixed-time recording of the real WebGL scene (no desktop capture).
// Avoid variable frame rate and lost startup frames with MediaRecorder on busy GPUs.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { open } from './browser.mjs'
const { browser, page } = await open(1280, 720)
const encoder = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    '60',
    '-c:v',
    'png',
    '-i',
    'pipe:0',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'report/v1.3/Flux-Trails.mp4',
  ],
  { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
)
const done = once(encoder, 'close')
try {
  await page.evaluate(async () => {
    const e = window.engine
    const { defaults } = await import('/src/settings.ts')
    // Capture and advance in the same task, before WebGL discards its backbuffer.
    window.capture = (n) => {
      const index = Math.floor(n / 288),
        i = [9, 10, 1, 12, 11][index],
        frame = n % 288,
        t = 1 + n / 60,
        u = frame / 60
      if (!frame) {
        e.change({ ...defaults(i), auto: false })
        cancelAnimationFrame(e.raf)
        e.raf = 0
      }
      if (frame < 144) {
        let x, y
        if (i === 9 || i === 1 || i === 12) {
          x = 640 + 435 * Math.sin(3.1 * u - 1.42)
          y = 354 + 153 * Math.sin(u * 6.2 + 0.44)
        }
        if (i === 10) {
          x = 640 + 390 * Math.sin(u * 2.57 - 1.48)
          y = 350 + 166 * Math.sin(u * 4.26)
        }
        if (i === 11) {
          x = 640 + 414 * Math.sin(u * 2.21 - 1.5)
          y = 366 + 145 * Math.cos(u * 4.43)
        }
        e.input.push(x, y, t)
        e.pipe.u.pointer.value.set(x, y)
      }
      if (frame === 181) {
        e.release(640, 360)
        cancelAnimationFrame(e.raf)
        e.raf = 0
        e.mark.z = t
      }
      e.frame(t)
      return e.canvas.toDataURL('image/png').split(',')[1]
    }
  })
  for (let n = 0; n < 1440; n++) {
    const data = Buffer.from(await page.evaluate((n) => window.capture(n), n), 'base64')
    if (!encoder.stdin.write(data)) await once(encoder.stdin, 'drain')
    if (n % 144 === 0) console.log('WebGL frame', n)
  }
  encoder.stdin.end()
  const [exit] = await done
  if (exit !== 0) throw Error('Video encoding failed: ' + exit)
} finally {
  if (encoder.exitCode == null) encoder.kill()
  await browser.close()
}
