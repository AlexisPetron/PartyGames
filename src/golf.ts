import { courses, green } from '../shared/golf'
import type { GolfFrame } from '../shared/golf'
import type { State } from '../shared/types'
import { el, format, button, escapeText } from './ui'
import { tone } from './preferences'
const { w, h, r } = green
const color = (n: number) => 'hsl(' + (Math.floor(n * 137 + 158) % 360) + ' 98% 73%)'
export class GolfView {
  state: State
  me: string
  canvas = document.createElement('canvas')
  current?: GolfFrame
  shot?: { x: number; y: number; angle: number; power: number }
  constructor(s: State, me: string, send: (data: unknown) => void) {
    this.state = s
    this.me = me
    const c = this.canvas
    c.width = w + 60
    c.height = h + 60
    c.style.touchAction = 'none'
    el('game').innerHTML = `<div class="stadium golf">
 <div class="matchbar"><span id="hole"></span><div id="board"></div>
 <div class="row">${button('rules', 'BookOpen', 'Règles')}${button('settings', 'Settings', 'Paramètres')}${button('leave', 'LogOut', 'Quitter')}</div></div>
 <div id="golfScore"></div>
 <div class="pitch"></div>
 <div class="commands" id="golfHint"></div></div>`
    document.querySelector('.pitch')!.append(c)
    c.onpointerdown = (e) => {
      if (!this.current || this.current.pause || e.button !== 0) return
      const b = this.current.balls.find((b) => b.id === me)
      if (!b || b.done || b.vx || b.vy) return
      c.setPointerCapture(e.pointerId)
      this.shot = { x: e.clientX, y: e.clientY, angle: 0, power: 0 }
    }
    c.onpointermove = (e) => {
      const aim = this.shot
      if (!aim) return
      const dx = e.clientX - aim.x,
        dy = e.clientY - aim.y
      aim.angle = Math.atan2(dy, dx)
      aim.power = Math.min(1, (Math.hypot(dx, dy) / c.clientWidth) * 4.5)
    }
    c.onpointerup = () => {
      if (this.shot && this.shot.power > 0.025) {
        send({ angle: this.shot.angle, power: this.shot.power })
        tone(190, 0.09, 500)
      }
      this.shot = undefined
    }
    c.onpointercancel = () => (this.shot = undefined)
  }
  dispose() {
    el('game').replaceChildren()
  }
  frame(f: GolfFrame) {
    const b = f.balls.find((v) => v.id === this.me)
    if (!b) return
    if (f.pause) this.shot = undefined
    if (b.sunk && !this.current?.balls.find((v) => v.id === this.me)?.sunk) tone(500, 0.45, 1450)
    this.current = f
    const course = courses[f.hole]
    el('hole').textContent = f.hole + 1 + '/3 · ' + course.name
    el('board').textContent = format(f.remaining)
    const scores = f.balls
      .map((v) => {
        const name = this.state.people.find((p) => p.id === v.id)?.name || ''
        return `<span style="color:${color(v.index)}">${escapeText(name)}${v === b ? ' (toi)' : ''} · ${v.total}${f.pause ? '' : ' + ' + v.shots}${v.sunk ? ' ✓' : ''}</span>`
      })
      .join('')
    if (el('golfScore').innerHTML !== scores) el('golfScore').innerHTML = scores
    el('golfHint').textContent = f.pause
      ? 'Fin du trou · Classement provisoire'
      : b.sunk
        ? 'Dans le trou !'
        : b.done
          ? 'Limite de coups atteinte'
          : b.vx || b.vy
            ? 'Balle en mouvement…'
            : this.shot
              ? 'Puissance · ' + Math.round(this.shot.power * 100) + ' %'
              : 'Glisse dans la direction du tir puis relâche · ' +
                b.shots +
                ' / ' +
                this.state.settings.limit +
                ' coups'
    const c = this.canvas.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 30, 30)
    c.clearRect(-30, -30, w + 60, h + 60)
    function box(x: number, y: number, width: number, height: number, fill: string, radius = 0) {
      c.fillStyle = fill
      c.beginPath()
      c.roundRect(x, y, width, height, radius)
      c.fill()
    }
    function circle(x: number, y: number, r: number, fill: string) {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * Math.PI)
      c.fillStyle = fill
      c.fill()
    }
    box(-22, -16, w + 44, h + 44, '#1b142e', 25)
    box(-22, -22, w + 44, h + 44, '#b8714b', 24)
    box(-19, -19, w + 38, h + 38, '#f4b770', 22)
    box(-6, -6, w + 12, h + 12, '#462946', 10)
    box(0, 0, w, h, '#29986e')
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 9; j++)
        if ((i + j) % 2) box(i * 60, j * 57, 60, Math.min(57, h - j * 57), '#ccff9f20')
    box(50, 25, 84, h - 50, '#ffffff2b', 30)
    for (const [x, y, a, d] of course.walls) {
      box(x + 3, y + 5, a, d, '#133b4c77', 6)
      box(x, y, a, d, '#65364a', 6)
      box(x + 3, y + 3, a - 6, d - 9, '#ffb56d', 5)
      box(x + 8, y + 7, a - 16, d - 18, '#d58a57', 4)
      for (const offset of [15, d - 17]) circle(x + a / 2, y + offset, 4, '#814555')
    }
    const { x, y } = course
    circle(x, y, 24, '#ffecaf')
    circle(x, y, 20, '#14152a')
    box(x - 2, y - 89, 4, 89, 'white')
    c.fillStyle = '#ff537b'
    c.beginPath()
    c.moveTo(x, y - 90)
    c.lineTo(x + 52, y - 72)
    c.lineTo(x, y - 55)
    c.fill()
    for (const v of [...f.balls.filter((v) => v !== b), b]) {
      if (v.done) continue
      if (v === b) {
        circle(v.x, v.y, 18, '#fff')
        circle(v.x, v.y, 15, '#151326')
      }
      circle(v.x, v.y + 2, r + 1, '#213044')
      circle(v.x, v.y, r, color(v.index))
      circle(v.x - 3, v.y - 4, 4, '#ffffffcc')
    }
    if (this.shot) {
      const { angle, power } = this.shot
      c.save()
      c.translate(b.x, b.y)
      c.rotate(angle)
      for (let i = 25; i < 385; i += 15) circle(i, 0, 3, '#ffffffb0')
      const n = 25 + power * 140
      box(20, -4, n - 20, 8, '#ffe07d', 3)
      c.beginPath()
      c.moveTo(n, -10)
      c.lineTo(n + 17, 0)
      c.lineTo(n, 10)
      c.fillStyle = '#ffe07d'
      c.fill()
      c.restore()
    }
  }
}
