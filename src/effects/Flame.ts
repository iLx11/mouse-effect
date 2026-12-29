import { FieldEffect } from './FieldEffect'
import type { Pipeline } from '../engine/Pipeline'
import sim from '../glsl/fireSim.glsl?raw'
import shade from '../glsl/flame.glsl?raw'
export class Flame extends FieldEffect {
  constructor(p: Pipeline) {
    super(p, sim, shade)
  }
}
