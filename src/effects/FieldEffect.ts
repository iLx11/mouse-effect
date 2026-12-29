import type { Pipeline, Effect, Frame } from '../engine/Pipeline'
import { FluidSimulation } from '../engine/FluidSimulation'
export class FieldEffect implements Effect {
  sim: FluidSimulation
  body
  p: Pipeline
  constructor(p: Pipeline, sim: string, shade: string) {
    this.p = p
    this.sim = new FluidSimulation(p, sim)
    this.body = p.mesh(p.material(shade))
  }
  render(f: Frame) {
    this.sim.render(f)
    this.p.hdrTarget.scissorTest = true
    this.p.draw(this.body)
    this.p.hdrTarget.scissorTest = false
  }
  reset() {
    this.sim.reset()
  }
  dispose() {
    this.sim.dispose()
  }
}
