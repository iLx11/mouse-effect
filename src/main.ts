import './studio.css'
import { RenderEngine } from './engine/RenderEngine'
import { defaults } from './settings'
import { getBench, overlay } from './DesktopOverlay'
import { studio } from './Studio'
async function start() {
  const root = document.getElementById('app')!,
    args = new URLSearchParams(location.search),
    layer = args.has('overlay')
  const benchmark = !layer && (await getBench())
  if (layer || args.has('test') || benchmark) {
    document.documentElement.className = layer ? 'bare overlay' : 'bare'
    const canvas = document.createElement('canvas')
    root.append(canvas)
    const e = new RenderEngine(canvas, defaults(), layer)
    await e.pipe.warm()
    if (layer) await overlay(e)
    else {
      Object.assign(window, { engine: e })
      console.log(e.pipe.gpu)
      e.wake()
      if (benchmark) await (await import('./benchmark')).run(e)
    }
  } else await studio(root)
}
start().catch((err) => {
  console.error(err)
  if (!location.search.includes('overlay'))
    document.getElementById('app')!.textContent = '无法启动 Flux Trails：' + String(err)
})
