import { courses, green } from '../shared/golf.ts'
import type { GolfBall, GolfFrame } from '../shared/golf.ts'
import type { Participant, Settings } from '../shared/types.ts'
import type { Activity, Outcome } from './activity.ts'
import { awards } from './activity.ts'
const { w, h, r } = green
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export class Golf implements Activity {
  hole = 0
  people: Participant[]
  balls: GolfBall[]
  settings: Settings
  until = Date.now() + 90000
  pause = false
  constructor(p: Participant[], settings: Settings) {
    this.people = p
    this.settings = settings
    this.balls = p.map(({ id }, index) => ({
      id,
      index,
      total: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      done: false,
      sunk: false,
      shots: 0,
    }))
    this.start()
  }
  start() {
    this.until = Date.now() + 90000
    this.pause = false
    this.balls.forEach((b, i) =>
      Object.assign(b, {
        x: 92,
        y: h / 2 + (i - (this.balls.length - 1) / 2) * 31,
        vx: 0,
        vy: 0,
        shots: 0,
        done: false,
        sunk: false,
      }),
    )
  }
  remove(id: string) {
    this.balls = this.balls.filter((b) => b.id !== id)
    this.people = this.people.filter((p) => p.id !== id)
  }
  input(id: string, data: any) {
    const b = this.balls.find((v) => v.id === id)
    if (
      !b ||
      this.pause ||
      Date.now() >= this.until ||
      b.done ||
      b.shots >= this.settings.limit ||
      b.vx ||
      b.vy
    )
      return
    if (
      !Number.isFinite(data?.angle) ||
      !Number.isFinite(data.power) ||
      data.power <= 0 ||
      data.power > 1
    )
      return
    b.shots++
    b.vx = Math.cos(data.angle) * data.power * 950
    b.vy = Math.sin(data.angle) * data.power * 950
  }
  frame(): GolfFrame {
    return {
      hole: this.hole,
      balls: this.balls,
      pause: this.pause,
      remaining: Math.max(0, this.until - Date.now()),
    }
  }
  step(now: number): Outcome | undefined {
    if (this.pause) {
      if (now < this.until) return
      if (this.hole === courses.length - 1) {
        const scores = awards(this.people, (id) => this.balls.find((b) => b.id === id)!.total, true)
        for (const s of scores) s.label += ' coups'
        return { reason: 'Trois trous terminés. Le plus petit total gagne.', awards: scores }
      }
      this.hole++
      this.start()
      return
    }
    const course = courses[this.hole]
    for (let n = 0; n < 4; n++) {
      for (const b of this.balls) {
        if (b.done) continue
        b.x += b.vx / 120
        b.y += b.vy / 120
        b.vx *= 0.993
        b.vy *= 0.993
        if (b.x < r || b.x > w - r) {
          b.x = clamp(b.x, r, w - r)
          b.vx *= -0.81
        }
        if (b.y < r || b.y > h - r) {
          b.y = clamp(b.y, r, h - r)
          b.vy *= -0.81
        }
        for (const [x, y, width, height] of course.walls) {
          const dx = b.x - clamp(b.x, x, x + width),
            dy = b.y - clamp(b.y, y, y + height)
          const d = Math.hypot(dx, dy)
          if (d >= r || !d) continue
          const nx = dx / d,
            ny = dy / d
          b.x += nx * (r - d)
          b.y += ny * (r - d)
          const force = Math.min(0, b.vx * nx + b.vy * ny) * 1.81
          b.vx -= nx * force
          b.vy -= ny * force
        }
        if (Math.hypot(b.x - course.x, b.y - course.y) < 19 && Math.hypot(b.vx, b.vy) < 610) {
          b.done = true
          b.sunk = true
          b.vx = b.vy = 0
        }
      }
      if (this.settings.contacts) {
        for (const [i, a] of this.balls.entries())
          for (const b of this.balls.slice(i + 1)) {
            if (a.done || b.done) continue
            const d = Math.hypot(a.x - b.x, a.y - b.y)
            if (d >= 2 * r) continue
            const nx = d ? (a.x - b.x) / d : 1,
              ny = d ? (a.y - b.y) / d : 0,
              shift = (2 * r - d) * 0.5
            a.x += nx * shift
            a.y += ny * shift
            b.x -= nx * shift
            b.y -= ny * shift
            const force = Math.min(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.94
            a.vx -= force * nx
            a.vy -= force * ny
            b.vx += force * nx
            b.vy += force * ny
          }
      }
    }
    for (const b of this.balls) {
      if (!b.done && Math.hypot(b.vx, b.vy) < 17) {
        b.vx = b.vy = 0
        if (b.shots >= this.settings.limit) b.done = true
      }
    }
    if (now >= this.until || this.balls.every((b) => b.done)) {
      for (const b of this.balls) b.total += b.sunk ? b.shots : this.settings.limit + 1
      this.pause = true
      this.until = now + 3500
    }
  }
}
