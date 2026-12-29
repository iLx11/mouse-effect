import { Vector2, Vector4 } from 'three'
import type { Frame, Pipeline } from './Pipeline'
import composite from '../glsl/composite.glsl?raw'
import blur from '../glsl/blur.glsl?raw'
export class PostProcessing {
  private rect = new Vector4()
  a
  b
  blur
  mix
  p: Pipeline
  constructor(p: Pipeline, overlay: boolean) {
    this.p = p
    this.a = p.target()
    this.b = p.target()
    p.uniforms({
      emission: p.hdrTarget.texture,
      sourceTex: null,
      texel: new Vector2(),
      bloomTex: this.b.texture,
      emptyFrame: true,
      hasBloom: false,
      background: 0,
      overlay,
      pointer: new Vector2(-1000, -1000),
      strideUV: new Vector2(),
    })
    this.blur = p.mesh(p.material(blur))
    this.mix = p.mesh(p.material(composite))
  }
  draw(f: Frame, empty = false) {
    const { p, a, b } = this,
      { width: w, height: h } = p.hdrTarget,
      u = p.u
    const layer = u.overlay.value
    if (layer && (empty || p.region.right <= p.region.left)) {
      p.clear(null)
      return
    }
    u.emptyFrame.value = empty
    u.background.value = f.s.background
    u.texel.value.set(1 / w, 1 / h)
    u.hasBloom.value = !empty && f.s.glow > 0 && f.q > 0
    if (u.hasBloom.value) {
      const scale = [9, 7, 5, 4][f.q]
      a.setSize(Math.ceil(w / scale), Math.ceil(h / scale))
      b.setSize(a.width, a.height)
      if (layer) {
        // Each pass reads up to 38 CSS px beyond its output, plus bilinear taps.
        // Nest the rectangles to prevent stale bloom outside the retired footprint.
        p.region.pixels(f.w, f.h, a.width, a.height, 152, a.scissor)
        p.region.pixels(f.w, f.h, b.width, b.height, 102, b.scissor)
        a.scissorTest = b.scissorTest = true
      }
      u.sourceTex.value = p.hdrTarget.texture
      u.strideUV.value.set(4.6 / f.w, 0)
      p.draw(this.blur, a)
      u.sourceTex.value = a.texture
      u.strideUV.value.set(0, 4.6 / f.h)
      p.draw(this.blur, b)
    }
    if (layer) {
      // The drawing buffer is not persistent. Clear to transparent, then run the
      // expensive tone mapping and bloom composite only near visible content.
      p.clear(null)
      p.region.pixels(f.w, f.h, w, h, u.hasBloom.value ? 50 : 3, this.rect)
      p.r.setScissor(this.rect)
      p.r.setScissorTest(true)
    }
    p.draw(this.mix, null)
    if (layer) p.r.setScissorTest(false)
  }
  dispose() {
    this.a.dispose()
    this.b.dispose()
  }
}
