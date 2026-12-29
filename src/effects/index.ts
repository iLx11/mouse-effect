import type { Effect, Pipeline } from '../engine/Pipeline'
import { Flame } from './Flame'
import { WaterWave } from './WaterWave'
import { Lightning } from './Lightning'
import { Ripple } from './Ripple'
import { Wind } from './Wind'
import { Blade } from './Blade'
import { Frost } from './Frost'
import { Orrery } from './Orrery'
import { Morpho } from './Morpho'
import { WaterBlade } from './WaterBlade'
import { Blossom } from './Blossom'
import { Fireworks } from './Fireworks'
import { RedStorm } from './RedStorm'
export function buildEffects(p: Pipeline): Effect[] {
  return [
    new Flame(p),
    new Lightning(p),
    new WaterWave(p),
    new Ripple(p),
    new Wind(p),
    new Blade(p),
    new Frost(p),
    new Orrery(p),
    new Morpho(p),
    new WaterBlade(p),
    new Blossom(p),
    new Fireworks(p),
    new RedStorm(p),
  ]
}
