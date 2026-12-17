import type { State } from '../shared/types'
import { field, kits, teams } from '../shared/football'
import type { FootballFrame, Vector } from '../shared/football'
import { el, format, button, avatar } from './ui'
import { tone } from './preferences'
const keys: Record<string, number> = {
  KeyZ: 1,
  KeyW: 1,
  ArrowUp: 1,
  KeyS: 2,
  ArrowDown: 2,
  KeyA: 4,
  KeyQ: 4,
  ArrowLeft: 4,
  KeyD: 8,
  ArrowRight: 8,
}
const margin = 52
export class Stadium {
  state: State
  me: string
  canvas = document.createElement('canvas')
  ctx = this.canvas.getContext('2d')!
  current?: FootballFrame
  positions = new Map<string, Vector>()
  images = new Map<string, HTMLImageElement>()
  raf = 0
  keys = 0
  last = 0
  stamp = 0
  timer = 0
  stop = new AbortController()
  constructor(s: State, me: string, send: (event: string, data: unknown) => void) {
    this.me = me
    this.state = s
    const { w, h } = field(s.size)
    const c = this.canvas
    c.width = w + 2 * margin
    c.height = h + 2 * margin
    const side = s.people.find((p) => p.id === me)!.side
    el('game').innerHTML = `<div class="stadium">
 <div class="matchbar"><span style="color:${kits[side]}">${teams[side]} ${side ? '←' : '→'}</span><div id="board"></div>
 <div class="row">${button('rules', 'BookOpen', 'Règles')}${button('settings', 'Settings', 'Paramètres')}${button('leave', 'LogOut', 'Quitter')}</div></div>
 <div class="pitch"></div>
 <div class="commands"><kbd>ZQSD</kbd> Se déplacer　 <kbd>Espace</kbd> Tirer　 <kbd>E</kbd> Passer　 <kbd>Clic</kbd> Tir visé</div>
 </div>`
    document.querySelector('.pitch')!.append(c)
    for (const p of s.people) {
      const image = new Image()
      image.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(
          avatar({ color: p.side === 0 ? 0 : 2, hat: p.hat }, 58).replace(
            '<svg ',
            '<svg xmlns="http://www.w3.org/2000/svg" ',
          ),
        )
      this.images.set(p.id, image)
    }
    const opts = { signal: this.stop.signal }
    const input = (kick = 0, angle?: number) => {
      if (s.phase === 'lobby' || el<HTMLDialogElement>('modal').open) {
        this.keys = 0
        return
      }
      send('football', { keys: this.keys, kick, angle })
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || el<HTMLDialogElement>('modal').open) return
        if (keys[e.code]) {
          e.preventDefault()
          this.keys |= keys[e.code]
          input()
        }
        if (e.code === 'Space' || e.code === 'KeyE') {
          e.preventDefault()
          input(e.code === 'Space' ? 1 : 2)
        }
      },
      opts,
    )
    window.addEventListener(
      'keyup',
      (e) => {
        this.keys &= ~(keys[e.code] || 0)
        input()
      },
      opts,
    )
    window.addEventListener(
      'blur',
      () => {
        this.keys = 0
        input()
      },
      opts,
    )
    c.addEventListener(
      'pointerdown',
      (e) => {
        const p = this.positions.get(me)
        if (!p) return
        const bounds = c.getBoundingClientRect()
        input(
          1,
          Math.atan2(
            ((e.clientY - bounds.y) / bounds.height) * c.height - margin - p.y,
            ((e.clientX - bounds.x) / bounds.width) * c.width - margin - p.x,
          ),
        )
      },
      opts,
    )
    this.timer = window.setInterval(() => input(), 85)
    this.raf = requestAnimationFrame(this.draw)
  }
  frame(f: FootballFrame) {
    if (f.pause && !this.current?.pause) tone(430, 0.68, 1230)
    if (!f.pause && this.current?.pause) this.positions.clear()
    this.current = f
    this.stamp = performance.now()
    el('board').innerHTML =
      `<b style="color:${kits[0]}">${f.score[0]}</b>　${format(this.state.phase === 'intro' ? this.state.settings.minutes * 60000 : f.remaining)}　<b style="color:${kits[1]}">${f.score[1]}</b>`
  }
  dispose() {
    clearInterval(this.timer)
    cancelAnimationFrame(this.raf)
    this.stop.abort()
    el('game').replaceChildren()
  }
  draw = (time: number) => {
    this.raf = requestAnimationFrame(this.draw)
    const f = this.current
    if (!f) return
    const c = this.ctx,
      { w, h, goal } = field(this.state.size)
    const factor = 1 - Math.exp(-0.029 * (time - this.last))
    this.last = time
    function circle(x: number, y: number, r: number, color: string, fill = true) {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fillStyle = c.strokeStyle = color
      if (fill) c.fill()
      else c.stroke()
    }
    const pos = (id: string, v: Vector) => {
      const p = this.positions.get(id) || { x: v.x, y: v.y }
      p.x += (v.x - p.x) * factor
      p.y += (v.y - p.y) * factor
      this.positions.set(id, p)
      return p
    }
    c.setTransform(1, 0, 0, 1, margin, margin)
    c.clearRect(-margin, -margin, w + 2 * margin, h + 2 * margin)
    c.lineWidth = 4
    const white = '#b3eedbaa'
    c.fillStyle = '#15364b'
    c.beginPath()
    c.roundRect(-20, -20, w + 40, h + 40, 32)
    c.fill()
    c.lineWidth = 5
    c.strokeStyle = '#615187'
    c.stroke()
    c.fillStyle = '#1f936e'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? '#ffffff0d' : '#081d4522'
      c.fillRect((w * i) / 12, 0, w / 12, h)
    }
    const g = c.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.6)
    g.addColorStop(0, '#52d59566')
    g.addColorStop(1, '#0d284c80')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.lineWidth = 3
    c.strokeStyle = white
    c.strokeRect(0, 0, w, h)
    c.fillStyle = white
    c.fillRect(w / 2 - 1.5, 0, 3, h)
    circle(w / 2, h / 2, h * 0.157, white, false)
    circle(w / 2, h / 2, 5, white)
    for (const side of [0, 1]) {
      c.save()
      if (side) {
        c.translate(w, 0)
        c.scale(-1, 1)
      }
      c.strokeStyle = white
      c.strokeRect(0, h / 2 - goal * 0.79, w * 0.15, goal * 1.58)
      c.strokeRect(0, h / 2 - goal * 0.59, w * 0.06, goal * 1.18)
      circle(w * 0.1, h / 2, 4, white)
      c.fillStyle = '#132038'
      c.fillRect(-39, h / 2 - goal / 2, 39, goal)
      c.strokeStyle = kits[side]
      c.lineWidth = 1
      for (let x = -38; x < 0; x += 10) c.strokeRect(x, h / 2 - goal / 2, 9, goal)
      for (let y = 0; y < goal - 10; y += 10) c.strokeRect(-38, h / 2 - goal / 2 + y, 38, 10)
      c.lineWidth = 6
      c.strokeRect(-40, h / 2 - goal / 2, 40, goal)
      c.restore()
    }
    for (const p of f.runners) {
      const { x, y } = pos(p.id, p)
      const selected = p.id === this.me
      c.save()
      c.translate(x, y)
      circle(0, 5, 24, '#07233666')
      if (selected) {
        c.save()
        c.rotate(p.angle)
        c.fillStyle = '#ffda65'
        c.beginPath()
        c.moveTo(45, 0)
        c.lineTo(32, -6)
        c.lineTo(32, 6)
        c.fill()
        c.restore()
        circle(0, 0, 29, '#ffe177', false)
      }
      circle(0, 0, 23, kits[p.side])
      circle(0, 0, 20, '#251935')
      const img = this.images.get(p.id)
      if (img?.naturalWidth) c.drawImage(img, -27, -30 + Math.sin(time * 0.006) * 2, 54, 54)
      const name = this.state.people.find((v) => v.id === p.id)?.name || ''
      c.font = '900 15px "Nunito Variable", sans-serif'
      c.textAlign = 'center'
      c.lineWidth = 4
      c.strokeStyle = '#141332'
      c.strokeText(name, 0, -36, 136)
      c.fillStyle = selected ? '#ffe177' : 'white'
      c.fillText(name, 0, -36, 136)
      c.restore()
    }
    const b = pos('ball', f.ball)
    c.save()
    c.translate(b.x, b.y)
    circle(0, 4, 15, '#14214466')
    circle(0, 0, 14, '#201934')
    circle(0, 0, 12, 'white')
    circle(0, 0, 5, '#201934')
    c.rotate((b.x + b.y) * 0.04)
    for (let i = 0; i < 5; i++) {
      c.rotate((Math.PI * 2) / 5)
      circle(0, 11, 3, '#201934')
    }
    c.restore()
    if (f.pause || this.state.phase === 'intro') {
      c.fillStyle = '#140d2bbf'
      c.beginPath()
      c.roundRect(w / 2 - 200, h / 2 - 60, 400, 120, 26)
      c.fill()
      c.font = '42px "Lilita One"'
      c.textAlign = 'center'
      c.fillStyle = '#ffdc7d'
      c.fillText(f.pause ? 'BUUUUT !' : 'Coup d’envoi', w / 2, h / 2 - 4)
      c.font = 'bold 22px "Nunito Variable"'
      c.fillStyle = 'white'
      const who = this.state.people.find((p) => p.id === f.scorer)
      c.fillText(
        f.pause
          ? who?.name || 'Contre son camp'
          : String(Math.max(0, Math.ceil((f.remaining - time + this.stamp) / 1000))),
        w / 2,
        h / 2 + 34,
      )
    }
  }
}
