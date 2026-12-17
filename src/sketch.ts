import type { State } from '../shared/types'
import { inks, thickness } from '../shared/sketch'
import type { SketchFrame, Stroke } from '../shared/sketch'
import { el, format, button, escapeText, icon } from './ui'
import { tone } from './preferences'

export class SketchView {
  state: State
  me: string
  current?: SketchFrame
  send: (data: unknown) => void
  canvas = document.createElement('canvas')
  stroke?: Stroke
  ink = 0
  width = 9
  timer = 0
  lastGuess = 0
  constructor(s: State, me: string, send: (data: unknown) => void) {
    this.state = s
    this.me = me
    this.send = send
    el('game').innerHTML = `<div class="paper studio">
 <div class="matchbar"><span id="turn"></span><div id="board"></div>
 <div class="row">${button('rules', 'BookOpen', 'Règles')}${button('settings', 'Settings', 'Paramètres')}${button('leave', 'LogOut', 'Quitter')}</div></div>
 <div class="panel"><div class="row"><strong id="artist"></strong><strong class="gold" id="word"></strong></div>
 <div class="canvasRow"><div class="sheet"><div id="choices"></div></div>
 <aside><div id="scores"></div><div id="proposals"></div>
 <form class="guess" hidden><label for="guess">Ta réponse</label><div class="row"><input id="guess" maxlength="48" autocomplete="off" placeholder="Une idée ?"><button class="icon" aria-label="Envoyer">${icon('ArrowRight')}</button></div></form></aside></div>
 <div id="tools" hidden></div></div></div>`
    const c = this.canvas
    c.width = 800
    c.height = 480
    document.querySelector('.sheet')!.prepend(c)
    const add = (e: PointerEvent) => {
      const box = c.getBoundingClientRect()
      const x = Math.round(Math.min(800, Math.max(0, ((e.clientX - box.x) * 800) / box.width)))
      const y = Math.round(Math.min(480, Math.max(0, ((e.clientY - box.y) * 480) / box.height)))
      const stroke = this.stroke!
      const prev = stroke.points.slice(-2)
      stroke.points.push(x, y)
      this.paint({ ...stroke, points: [...prev, x, y] })
      if (stroke.points.length >= 76) this.flush(false)
    }
    c.onpointerdown = (e) => {
      if (
        e.button !== 0 ||
        this.current?.stage !== 'paint' ||
        this.current.drawer !== this.me ||
        this.stroke
      )
        return
      c.setPointerCapture(e.pointerId)
      this.stroke = { ink: this.ink, width: this.width, begin: true, points: [] }
      add(e)
    }
    c.onpointermove = (e) => {
      if (this.stroke && c.hasPointerCapture(e.pointerId)) add(e)
    }
    c.onpointerup = c.onpointercancel = c.onlostpointercapture = () => this.flush(true)
    this.timer = window.setInterval(() => this.flush(false), 35)
    el('choices').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (b) this.send({ turn: this.current?.turn, choice: Number(b.dataset.choice) })
    }
    el('tools').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (!b) return
      if (b.dataset.ink) this.ink = Number(b.dataset.ink)
      else if (b.dataset.width) this.width = Number(b.dataset.width)
      else this.send({ turn: this.current?.turn, action: b.dataset.action })
      this.tools()
    }
    document.querySelector<HTMLFormElement>('.guess')!.onsubmit = (e) => {
      e.preventDefault()
      const input = el<HTMLInputElement>('guess')
      if (Date.now() - this.lastGuess < 350) return
      this.lastGuess = Date.now()
      this.send({ turn: this.current?.turn, guess: input.value })
      input.value = ''
      input.focus()
    }
    this.tools()
  }
  tools() {
    el('tools').innerHTML =
      inks
        .map(
          (ink, i) =>
            `<button data-ink="${i}" title="${i === 10 ? 'Gomme' : 'Couleur ' + (i + 1)}" aria-label="${i === 10 ? 'Gomme' : 'Couleur ' + (i + 1)}" class="${i === this.ink ? 'selected' : ''}" style="background:${ink}">${i === 10 ? '✕' : ''}</button>`,
        )
        .join('') +
      thickness
        .map(
          (w) =>
            `<button data-width="${w}" aria-label="Épaisseur ${w}" class="${w === this.width ? 'selected' : ''}"><span style="width:${w * 0.84}px"></span></button>`,
        )
        .join('') +
      '<button data-action="undo">' +
      icon('RotateCcw', 16) +
      ' Annuler</button><button data-action="clear">Effacer</button>'
  }
  flush(end: boolean) {
    if (!this.stroke) return
    const { points, begin } = this.stroke
    if (begin || points.length > 2) {
      this.send({ ...this.stroke, turn: this.current?.turn })
      this.stroke = { ...this.stroke, begin: false, points: points.slice(-2) }
    }
    if (end) this.stroke = undefined
  }
  paint(s: Stroke) {
    const c = this.canvas.getContext('2d')!
    c.strokeStyle = inks[s.ink]
    c.lineWidth = s.width
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(s.points[0], s.points[1])
    for (let i = 0; i < s.points.length; i += 2) c.lineTo(s.points[i], s.points[i + 1])
    c.stroke()
  }
  dispose() {
    clearInterval(this.timer)
    el('game').replaceChildren()
  }
  frame(f: SketchFrame) {
    const self = f.scores.find((p) => p.id === this.me)
    if (!self) return
    const fresh = this.current?.stage !== f.stage || this.current.turn !== f.turn
    this.current = f
    const painting = f.stage === 'paint',
      artist = f.drawer === this.me
    const name = (id: string) => this.state.people.find((p) => p.id === id)?.name || 'Ancien joueur'
    if (f.reset) this.canvas.getContext('2d')!.clearRect(0, 0, 800, 480)
    if (f.reset || !artist) for (const s of f.strokes) this.paint(s)
    el('board').textContent = format(f.remaining)
    el('turn').textContent = 'Manche ' + f.round + ' / ' + this.state.settings.rounds
    if (fresh) {
      this.stroke = undefined
      tone(360, 0.14, 720)
      el('artist').textContent = artist ? 'À toi de dessiner !' : name(f.drawer) + ' dessine'
      el('choices').hidden = painting
      el('choices').innerHTML =
        f.stage === 'choose'
          ? f.choices
            ? '<h2>Choisis un mot</h2>' +
              f.choices
                .map((word, i) => `<button class="cta" data-choice="${i}">${escapeText(word)}</button>`)
                .join('')
            : '<h2>Choix du mot…</h2>'
          : '<h2>Le mot était « ' + escapeText(f.word || '') + ' »</h2>'
      el('tools').hidden = !painting || !artist
      el<HTMLInputElement>('guess').value = ''
    }
    const form = document.querySelector<HTMLFormElement>('.guess')!
    form.hidden = !painting || artist || self.found
    if (!form.hidden && fresh) el('guess').focus()
    el('word').textContent = f.word || f.hint
    const scores = f.scores
      .map(
        (s) =>
          `<div class="row"><span class="${s.found ? 'mint' : ''}">${escapeText(name(s.id))}${s.found ? ' ✓' : ''}</span><b>${s.total}</b></div>`,
      )
      .join('')
    if (scores !== el('scores').innerHTML) el('scores').innerHTML = scores
    const feed = el('proposals')
    const guesses = f.guesses
      .map((g) => `<div><b>${escapeText(name(g.id))}</b> · ${escapeText(g.text)}</div>`)
      .join('')
    if (guesses !== feed.innerHTML) {
      feed.innerHTML = guesses
      feed.scrollTop = feed.scrollHeight
    }
  }
}
