import { Ribbon } from '../engine/Ribbon'
import type { Pipeline } from '../engine/Pipeline'
import shade from '../glsl/blade.glsl?raw'
export class Blade extends Ribbon {
  constructor(p: Pipeline) {
    super(p, shade, { blade: true, raisedEdge: true, seconds: 0.49 })
  }
}
