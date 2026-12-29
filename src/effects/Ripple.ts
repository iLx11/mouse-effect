import { FieldEffect } from './FieldEffect'
import type { Pipeline } from '../engine/Pipeline'
import sim from '../glsl/rippleSim.glsl?raw'
import shade from '../glsl/ripple.glsl?raw'
export class Ripple extends FieldEffect {
  constructor(p: Pipeline) {
    super(p, sim, shade)
  }
}
