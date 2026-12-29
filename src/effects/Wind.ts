import { FieldEffect } from './FieldEffect'
import type { Pipeline } from '../engine/Pipeline'
import sim from '../glsl/windSim.glsl?raw'
import shade from '../glsl/wind.glsl?raw'
export class Wind extends FieldEffect {
  constructor(p: Pipeline) {
    super(p, sim, shade)
  }
}
