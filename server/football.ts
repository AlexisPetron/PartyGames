import { ballRadius as br, playerRadius as pr, field } from '../shared/football.ts'
import type { Disk, Runner, FootballFrame, Vector, Side } from '../shared/football.ts'

const limit = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
const dist = (a: Vector, b: Vector) => Math.hypot(a.x - b.x, a.y - b.y)
const disk = () => ({ x: 0, y: 0, vx: 0, vy: 0 })
type Control = { keys: number; angle?: number; pressed: number; kick: number; next: number }
export class Football {
  pitch: ReturnType<typeof field>
  runners: Runner[]
  ball: Disk = disk()
  score = [0, 0]
  controls = new Map<string, Control>()
  restart = 0
  scorer = ''
  lastTouch = ''
  constructor(players: { id: string; side: Side }[], size: number) {
    this.pitch = field(size)
    this.runners = players.map(({ id, side }) => ({ ...disk(), id, side, goals: 0, angle: 0 }))
    this.reset()
  }
  reset() {
    const { w, h } = this.pitch
    this.ball = { ...disk(), x: w / 2, y: h / 2 }
    this.lastTouch = ''
    for (const side of [0, 1]) {
      const team = this.runners.filter((p) => p.side === side)
      team.forEach((p, i) => {
        const factor = 0.25 + 0.11 * (i % 2)
        Object.assign(p, disk(), {
          angle: side ? Math.PI : 0,
          x: side ? w * (1 - factor) : w * factor,
          y: ((i + 1) * h) / (team.length + 1),
        })
        this.controls.set(p.id, { keys: 0, pressed: 0, kick: 0, next: 0 })
      })
    }
  }
  input(id: string, data: any) {
    const c = this.controls.get(id)
    if (!c || !Number.isInteger(data?.keys) || data.keys < 0 || data.keys > 15) return
    c.keys = data.keys
    c.pressed = Date.now()
    c.angle = Number.isFinite(data.angle) ? limit(data.angle, -Math.PI, Math.PI) : undefined
    if (data.kick === 1 || data.kick === 2) c.kick = data.kick
  }
  remove(id: string) {
    this.runners = this.runners.filter((p) => p.id !== id)
    this.controls.delete(id)
  }
  frame(remaining: number): FootballFrame {
    return {
      ball: this.ball,
      runners: this.runners,
      score: this.score,
      scorer: this.scorer,
      pause: Math.max(0, this.restart - Date.now()),
      remaining,
    }
  }
  step(now: number) {
    if (this.restart) {
      if (now < this.restart) return
      this.restart = 0
      this.reset()
    }
    const { w, h, goal } = this.pitch,
      b = this.ball
    const move = (d: Disk) => {
      d.x += d.vx / 60
      d.y += d.vy / 60
    }
    for (let step = 0; step < 2; step++) {
      for (const p of this.runners) {
        const c = this.controls.get(p.id)!
        const k = now - c.pressed > 300 ? 0 : c.keys
        const dx = ((k >> 3) & 1) - ((k >> 2) & 1),
          dy = ((k >> 1) & 1) - (k & 1)
        const velocity = 264 / (Math.hypot(dx, dy) || 1)
        p.vx += (dx * velocity - p.vx) * 0.21
        p.vy += (dy * velocity - p.vy) * 0.21
        if (c.angle !== undefined) p.angle = c.angle
        else if (dx || dy) p.angle = Math.atan2(dy, dx)
        move(p)
      }
      for (let i = 0; i < this.runners.length; i++) {
        const p = this.runners[i]
        for (let j = i + 1; j < this.runners.length; j++) {
          const other = this.runners[j],
            d = dist(p, other)
          if (d >= 2 * pr) continue
          const dx = d ? (p.x - other.x) / d : 1,
            dy = d ? (p.y - other.y) / d : 0,
            shift = pr - d / 2
          p.x += dx * shift
          p.y += dy * shift
          other.x -= dx * shift
          other.y -= dy * shift
        }
      }
      for (const p of this.runners) {
        p.x = limit(p.x, pr, w - pr)
        p.y = limit(p.y, pr, h - pr)
        const d = dist(b, p),
          c = this.controls.get(p.id)!
        if (c.kick && now >= c.next && d < pr + br + 25) {
          let angle = p.angle
          if (c.kick === 2) {
            const mate = this.runners
              .filter((m) => m !== p && m.side === p.side)
              .sort((a, b) => dist(p, a) - dist(p, b))[0]
            if (mate) angle = Math.atan2(mate.y - p.y, mate.x - p.x)
          }
          const power = c.kick === 2 ? 490 : 810
          b.vx = Math.cos(angle) * power
          b.vy = Math.sin(angle) * power
          c.next = now + 380
          this.lastTouch = p.id
        } else if (d < br + pr) {
          const nx = d ? (b.x - p.x) / d : 1,
            ny = d ? (b.y - p.y) / d : 0
          const impulse = Math.max(0, (p.vx - b.vx) * nx + (p.vy - b.vy) * ny) * 1.25
          b.x = p.x + nx * (br + pr)
          b.y = p.y + ny * (br + pr)
          b.vx += nx * impulse
          b.vy += ny * impulse
          if (impulse > 0) this.lastTouch = p.id
        }
        c.kick = 0
      }
      const damping = 0.988 * Math.min(1, 840 / (Math.hypot(b.vx, b.vy) || 1))
      b.vx *= damping
      b.vy *= damping
      move(b)
      if (b.y < br || b.y > h - br) {
        b.y = limit(b.y, br, h - br)
        b.vy *= -0.79
      }
      if (b.x < br || b.x > w - br) {
        if (Math.abs(b.y - h / 2) < goal / 2 - br * 0.5) {
          const side = b.x < br ? 1 : 0
          this.score[side]++
          this.restart = now + 2200
          const scorer = this.runners.find((p) => p.id === this.lastTouch && p.side === side)
          if (scorer) scorer.goals++
          this.scorer = scorer?.id || ''
          return
        }
        b.x = limit(b.x, br, w - br)
        b.vx *= -0.79
      }
    }
  }
}
