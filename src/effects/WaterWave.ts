import { FieldEffect } from './FieldEffect'
import type { Pipeline } from '../engine/Pipeline'
import sim from '../glsl/waterSim.glsl?raw'
import shade from '../glsl/wave.glsl?raw'
export class WaterWave extends FieldEffect {
  constructor(p: Pipeline) {
    super(p, sim, shade)
  }
}
