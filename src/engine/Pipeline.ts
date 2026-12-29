import * as T from 'three'
import { Region } from './Region'
import type { Settings } from '../settings'
import type { InputManager } from './InputManager'
import common from '../glsl/common.glsl?raw'
export interface Frame {
  time: number
  dt: number
  input: InputManager
  s: Settings
  first: number
  q: number
  w: number
  h: number
}
export interface Effect {
  render(f: Frame): void
  readonly customParticles?: boolean
  readonly needsDepth?: boolean
  readonly releaseDuration?: number
  burst?(f: Frame, x: number, y: number, progress: number): void
  reset(): void
  dispose(): void
}
export const planeVert = `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`
export type Target = T.WebGLRenderTarget
export class Pipeline {
  r: T.WebGLRenderer
  gpu: string
  hdr: boolean
  camera = new T.Camera()
  quad = new T.PlaneGeometry(2, 2)
  private meshes: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []
  u: Record<string, T.IUniform> = {}
  hdrTarget: Target
  fields: [Target, Target, Target]
  region = new Region()
  constructor(canvas: HTMLCanvasElement, powerPreference: WebGLPowerPreference) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      depth: false,
      antialias: false,
      powerPreference,
      desynchronized: true,
    })
    if (!gl) throw new Error('需要 WebGL 2，请检查显卡驱动和硬件加速设置。')
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    this.gpu = gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    this.hdr = !!gl.getExtension('EXT_color_buffer_float')
    if (!this.hdr) throw new Error('当前显卡不支持浮点渲染目标，请开启硬件加速。')
    this.r = new T.WebGLRenderer({ canvas, context: gl, alpha: true })
    this.r.autoClear = false
    this.r.setClearColor(0, 0)
    this.r.info.autoReset = false
    this.hdrTarget = this.target()
    this.fields = [this.target(), this.target(), this.target()]
    this.uniforms({
      clock: 0,
      stepTime: 0,
      size: new T.Vector2(),
      tint: new T.Color(),
      mode: 0,
      amount: 1,
      life: 1,
      span: 1,
      thickness: 1,
      detail: 2,
      field: null,
      cell: new T.Vector2(),
      warp: 1,
      glow: 1,
    })
  }
  uniforms(map: Record<string, unknown>) {
    for (const key in map) this.u[key] = { value: map[key] }
  }
  target() {
    return new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: false,
      stencilBuffer: false,
    })
  }
  update(f: Frame) {
    const { u } = this,
      s = f.s
    u.clock.value = f.time
    u.stepTime.value = f.dt
    u.size.value.set(f.w, f.h)
    u.tint.value.set(s.color)
    u.mode.value = s.effect
    u.amount.value = s.intensity
    u.life.value = s.decay
    u.span.value = s.length
    u.thickness.value = s.width
    u.detail.value = f.q
    u.warp.value = s.distortion
    u.glow.value = s.glow
    this.region.reset()
    this.r.info.reset()
  }
  material(frag: string, vert = planeVert, add = false) {
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader: vert,
      fragmentShader: common + '\n' + frag,
      depthWrite: false,
      depthTest: false,
      transparent: add,
      blending: add ? T.CustomBlending : T.NoBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      side: T.DoubleSide,
    })
    m.forceSinglePass = true
    return m
  }
  mesh(mat: T.ShaderMaterial, geo: T.BufferGeometry = this.quad) {
    const m = new T.Mesh(geo, mat)
    m.frustumCulled = false
    this.meshes.push(m)
    return m
  }
  draw(m: T.Mesh, out: Target | null = this.hdrTarget) {
    this.r.setRenderTarget(out)
    this.r.render(m, this.camera)
  }
  clear(out: Target | null, depth = false) {
    // Allocate depth only on first 3D use. Keep it across effect switches;
    // the next resize can release it without an extra framebuffer rebuild.
    if (depth && out && !out.depthBuffer) {
      out.dispose()
      out.depthBuffer = true
    }
    this.r.setRenderTarget(out)
    this.r.clear(true, depth, false)
  }
  async warm() {
    // Compile against the real vertex layouts and half-float target. ANGLE
    // defers native input-layout/pipeline creation until the first draw; a
    // compile-only pass with generic quads left a hitch on each new effect.
    const scene = new T.Scene(),
      scratch = this.target(),
      previous = this.r.getRenderTarget()
    scene.add(...this.meshes)
    this.r.setRenderTarget(scratch)
    const pending = this.r.compileAsync(scene, this.camera)
    this.r.setRenderTarget(previous)
    try {
      await pending
      const old = this.r.getRenderTarget()
      this.r.setRenderTarget(scratch)
      // One pixel. Never render synthetic input to the display, the field
      // history, or the user's trail. Preserve a frame that raced startup.
      const ranges = this.meshes.map(({ geometry: g }) => [
        g.drawRange.count,
        g instanceof T.InstancedBufferGeometry ? g.instanceCount : 0,
      ])
      try {
        for (const { geometry: g } of this.meshes) {
          g.drawRange.count = 3
          if (g instanceof T.InstancedBufferGeometry) g.instanceCount = 1
        }
        this.r.render(scene, this.camera)
      } finally {
        this.meshes.forEach(({ geometry: g }, i) => {
          g.drawRange.count = ranges[i][0]
          if (g instanceof T.InstancedBufferGeometry) g.instanceCount = ranges[i][1]
        })
        this.r.setRenderTarget(old)
      }
    } finally {
      scene.clear()
      scratch.dispose()
    }
  }
  dispose() {
    this.fields.forEach((t) => t.dispose())
    this.hdrTarget.dispose()
    this.quad.dispose()
    this.meshes.forEach((m) => m.material.dispose())
    this.meshes.length = 0
    this.r.dispose()
  }
}
