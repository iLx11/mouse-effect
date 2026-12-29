export class PerformanceManager {
  quality = 2
  fps = 0
  private frames = 0
  private elapsed = 0
  private slow = 0
  private fast = 0
  reset() {
    this.frames = this.elapsed = this.slow = this.fast = this.fps = 0
  }
  tick(dt: number, limit: number, auto: boolean) {
    if (!auto || limit < this.quality) this.quality = limit
    this.frames++
    this.elapsed += dt
    if (this.elapsed < 0.6) return false
    this.fps = Math.round(this.frames / this.elapsed)
    this.frames = this.elapsed = 0
    if (auto) {
      this.slow = this.fps < 54 ? this.slow + 1 : 0
      this.fast = this.fps >= 59 ? this.fast + 1 : 0
      if (this.slow >= 2 && this.quality > 0) {
        this.quality--
        this.slow = 0
      }
      if (this.fast >= 10 && this.quality < limit) {
        this.quality++
        this.fast = 0
      }
    }
    return true
  }
}
