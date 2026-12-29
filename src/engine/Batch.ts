import * as T from 'three'
// Fixed storage for instanced patches. Upload only the active prefix.
export class Batch {
  geo = new T.InstancedBufferGeometry()
  data: Float32Array
  buffer: T.InstancedInterleavedBuffer
  count = 0
  max: number
  constructor(max: number, attributes: string[], segments = 1, rows = 1) {
    this.max = max
    const quad = new T.PlaneGeometry(2, 2, segments, rows)
    this.geo.index = quad.index
    this.geo.attributes.position = quad.attributes.position
    this.geo.attributes.uv = quad.attributes.uv
    this.data = new Float32Array(max * attributes.length * 4)
    this.buffer = new T.InstancedInterleavedBuffer(this.data, attributes.length * 4).setUsage(
      T.DynamicDrawUsage,
    )
    attributes.forEach((a, i) =>
      this.geo.setAttribute(a, new T.InterleavedBufferAttribute(this.buffer, 4, i * 4)),
    )
  }
  upload() {
    this.geo.instanceCount = this.count
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0, this.count * this.buffer.stride)
    this.buffer.needsUpdate = true
  }
  dispose() {
    this.geo.dispose()
  }
}
