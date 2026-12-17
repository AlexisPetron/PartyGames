import * as T from 'three'
import { roles } from '../shared/types'
import type { State, Private, Frame, Actor, Effect, Role } from '../shared/types'
import { plan, updatePlan } from './map'
import { move, eye, viewpoint, clear, distance, tick, location } from '../shared/hotel'
import type { Input } from '../shared/hotel'
import { hotel } from './scenery'
import { character, dispose, relic } from './models'
import { prefs, tone } from './preferences'
import { el, button, icon, format, toast } from './ui'
import './game.css'
const mission: Record<Role, string> = {
  shadow:
    'Élimine les témoins avant l’aube. Approche-toi, sors ton orbe avec F et clique. Cache-le à nouveau pour brouiller les pistes.',
  sleuth:
    'Neutralise le meurtrier avec ton sceptre. Sors-le avec F, vise et clique. Une erreur te coûte la vie.',
  guest: 'Survis jusqu’à l’aube. Récupère un sceptre avec E pour neutraliser le meurtrier.',
}
const keyMap: Record<string, number> = {
  KeyW: 1,
  KeyZ: 1,
  KeyS: 2,
  KeyA: 4,
  KeyQ: 4,
  KeyD: 8,
  ShiftLeft: 16,
  ShiftRight: 16,
  Space: 32,
  KeyC: 64,
}
const style = { guest: 'mint', shadow: 'coral', sleuth: 'gold' }
type Send = (event: string, data: unknown) => void
type Remote = ReturnType<typeof character>
type Particle = {
  mesh: T.Mesh<T.OctahedronGeometry, T.MeshBasicMaterial>
  velocity: T.Vector3
  life: number
}
function text(id: string, msg: string) {
  const e = el(id)
  if (e && e.textContent !== msg) e.textContent = msg
}
export class Game {
  renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(73, 1, 0.045, 54)
  remotes = new Map<string, Remote>()
  loot = new Map<number, T.Group>()
  particles: Particle[] = []
  hands = { wand: relic('wand'), orb: relic('orb') }
  state: State
  me: string
  send: Send
  secret?: Private
  own?: Actor
  current?: Frame
  pending: Input[] = []
  offset = new T.Vector3()
  deadline = 0
  cooldown = 0
  lastAction = 0
  keys = 0
  jump = false
  yaw = 0
  pitch = 0
  seq = 0
  observed = 0
  accumulator = 0
  last = performance.now()
  raf = 0
  stop = new AbortController()
  oldHint = ''
  height = eye
  lastStep = 0
  dragging = false
  constructor(state: State, me: string, send: Send) {
    this.state = state
    this.me = me
    this.send = send
    el('game').innerHTML = `
 <div id="hud">
 <div class="bar"><button class="chip" id="mapToggle" title="Plan de l’hôtel (M)">${icon('MapPin')} <span id="loc"></span> <kbd>M</kbd></button>
 <div class="chip time"><small>Manche ${state.round}/${state.settings.rounds}</small><span id="time"></span></div>
 <div class="controls"><span>${icon('UsersRound', 17)}<b id="alive"></b></span>${button('rules', 'Keyboard', 'Commandes et règles')}${button('settings', 'Settings', 'Paramètres')}${button('leave', 'LogOut', 'Quitter')}</div></div>
 <div id="cross" class="middle"></div>
 <div id="hint" class="middle chip" hidden></div>
 <button class="chip" id="capture">${icon('MousePointer2')} Clique pour contrôler la vue</button>
 <div id="spectate" class="chip middle" hidden></div>
 <div class="belt"><div class="chip role" id="role"></div><div class="chip" id="tool"></div></div>
 ${plan()}<div id="intro"><article class="panel enter" id="introContent">Distribution des rôles…</article></div>
 <div id="flash"></div></div>`
    const canvas = this.renderer.domElement
    canvas.tabIndex = 0
    el('game').prepend(canvas)
    this.scene.background = new T.Color('#241631')
    this.scene.fog = new T.FogExp2(0x301b49, 0.028)
    this.scene.add(this.camera, new T.HemisphereLight('#fff0d6', '#cc95ef', 1.85))
    const sun = new T.DirectionalLight('#ffdfb6', 1.55)
    sun.position.set(6, 9, 3)
    this.scene.add(sun, hotel())
    for (const obj of Object.values(this.hands)) {
      obj.visible = false
      obj.scale.setScalar(0.54)
      this.camera.add(obj)
    }
    this.update(state)
    this.resize()
    const opts = { signal: this.stop.signal }
    const toggleMap = () => {
      el('floorplan').hidden = !el('floorplan').hidden
    }
    el('mapToggle').addEventListener('click', toggleMap, opts)
    window.addEventListener('resize', () => this.resize(), opts)
    document.addEventListener(
      'pointerlockchange',
      () => {
        this.keys = 0
        this.dragging = false
      },
      opts,
    )
    document.addEventListener(
      'pointerlockerror',
      () => toast('Glisse avec le bouton droit pour tourner la vue.'),
      opts,
    )
    window.addEventListener(
      'blur',
      () => {
        this.keys = 0
        this.dragging = false
      },
      opts,
    )
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    const capture = () => {
      canvas.focus()
      if (!canvas.requestPointerLock) return
      try {
        canvas.requestPointerLock()?.catch(() => {})
      } catch {}
    }
    el('capture').addEventListener('click', capture, opts)
    el('intro').addEventListener('click', capture, opts)
    canvas.addEventListener(
      'mousedown',
      (e) => {
        if (e.button === 2) {
          this.dragging = true
          return
        }
        if (e.button !== 0) return
        if (!document.pointerLockElement && !this.dragging) {
          capture()
          return
        }
        if (this.own?.alive) this.send('action', { act: 'use', yaw: this.yaw, pitch: this.pitch })
        else this.observed++
      },
      opts,
    )
    window.addEventListener('mouseup', () => (this.dragging = false), opts)
    document.addEventListener(
      'mousemove',
      (e) => {
        if ((document.pointerLockElement !== canvas && !this.dragging) || !this.own?.alive) return
        const factor = 0.000046 * prefs.sensitivity
        this.yaw = (this.yaw - e.movementX * factor) % (Math.PI * 2)
        this.pitch = T.MathUtils.clamp(this.pitch - e.movementY * factor, -1.47, 1.47)
      },
      opts,
    )
    document.addEventListener(
      'keydown',
      (e) => {
        if (el<HTMLDialogElement>('modal').open) return
        if (e.code === 'Escape') {
          el('floorplan').hidden = true
          this.keys = 0
          return
        }
        if (e.code in keyMap) {
          if (e.code === 'Space') {
            if (!e.repeat && this.own?.alive) this.jump = true
          } else this.keys |= keyMap[e.code]
          e.preventDefault()
        }
        if (e.repeat) return
        if (e.code === 'KeyM' || e.key.toLowerCase() === 'm') toggleMap()
        if (e.code === 'KeyF') this.send('action', 'toggle')
        if (e.code === 'KeyE') this.send('action', 'pick')
        if (e.code === 'Space' && !this.own?.alive) this.observed++
      },
      opts,
    )
    document.addEventListener('keyup', (e) => (this.keys &= ~(keyMap[e.code] || 0)), opts)
    this.raf = requestAnimationFrame(this.draw)
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min([0.7, 1, 1.5][prefs.quality] || 1, devicePixelRatio))
    this.renderer.setSize(w, h, false)
  }
  update(s: State) {
    const started = this.state.phase === 'intro' && s.phase === 'play'
    this.state = s
    this.deadline = performance.now() + s.remaining
    el('intro').hidden = s.phase !== 'intro'
    if (started) this.keys = 0
  }
  privateUpdate(p: Private) {
    this.secret = p
    this.cooldown = performance.now() + p.cooldown
    const cls = style[p.role],
      sym = icon(p.role === 'shadow' ? 'Ghost' : p.role === 'guest' ? 'Gem' : 'WandSparkles', 31)
    const label = roles[p.role]
    el('introContent').innerHTML =
      `<span class="${cls}">${sym}</span><div class="type">Ton rôle secret</div><h2 class="${cls}">${label}</h2><p>${mission[p.role]}${p.role === 'guest' && this.state.settings.clues ? ' Trois cristaux donnent aussi un sceptre.' : ''}</p>
 <div>Début dans <b id="begin"></b> s</div><button class="cta" id="lock">Activer la souris</button>`
    if (this.own && !this.own.alive) return
    el('role').innerHTML = `${sym}<span>${label}<small id="objective"></small></span>`
    el('role').className = 'chip role ' + cls
  }
  frame(f: Frame) {
    const self = f.actors.find((a) => a.id === this.me)
    if (!self) return
    const prev = this.own
    if (!prev) {
      this.yaw = self.yaw
      this.pitch = self.pitch
      this.seq = self.seq
    }
    this.current = f
    this.deadline = performance.now() + f.remaining
    this.pending = this.pending.filter((i) => i.seq > self.seq)
    this.own = { ...self }
    if (self.alive) {
      for (const cmd of this.pending) move(this.own, cmd, this.state.settings.speed)
      if (prev) {
        this.offset.x += prev.x - this.own.x
        this.offset.y += prev.y - this.own.y
        this.offset.z += prev.z - this.own.z
        if (this.offset.length() > 0.55) this.offset.set(0, 0, 0)
      }
    } else if (!prev || prev.alive) {
      el('role').className = 'chip role'
      el('role').innerHTML = icon('Eye') + '<span>Spectateur</span>'
      el('cross').hidden = true
    }
    for (const a of f.actors) {
      if (a.id === this.me || this.remotes.has(a.id)) continue
      const info = this.state.people.find((p) => p.id === a.id)
      if (!info) continue
      const model = character(info)
      this.remotes.set(a.id, model)
      this.scene.add(model.root)
      model.root.position.set(a.x, a.y, a.z)
    }
    for (const [id, m] of this.remotes)
      if (!f.actors.some((a) => a.id === id)) {
        dispose(m.root)
        this.remotes.delete(id)
      }
    for (const item of f.items) {
      if (this.loot.has(item.id)) continue
      const obj = relic(item.kind)
      obj.position.set(item.x, 0.8, item.z)
      this.loot.set(item.id, obj)
      this.scene.add(obj)
    }
    for (const [id, obj] of this.loot)
      if (!f.items.some((i) => i.id === id)) {
        dispose(obj)
        this.loot.delete(id)
      }
    text('alive', String(f.actors.filter((a) => a.alive).length))
  }
  effect(e: Effect) {
    if (!this.own) return
    const own = e.id === this.me
    const vol = own ? 1 : Math.max(0, 1 - distance(this.own, e) / 12)
    if (vol > 0) {
      if (e.type === 'pickup') tone(520, 0.25, 1130, vol)
      else if (e.type === 'out') tone(280, 0.46, 60, vol)
      else tone(e.type === 'orb' ? 162 : 750, 0.26, 95, vol)
    }
    if (own) {
      this.lastAction = performance.now()
      el('flash').animate(
        [
          {
            boxShadow:
              'inset 0 0 180px ' +
              (e.type === 'out' ? '#ff2056' : e.type === 'orb' ? '#9c53fd' : '#ffe086'),
          },
          { boxShadow: 'inset 0 0 0 transparent' },
        ],
        { duration: e.type === 'out' ? 950 : 315 },
      )
    }
    if (prefs.quality === 0) return
    for (let i = 0; i < 14; i++) {
      const mesh = new T.Mesh(
        new T.OctahedronGeometry(0.049),
        new T.MeshBasicMaterial({ color: e.type === 'out' ? 0xef8dff : 0xffe075 }),
      )
      mesh.position.set(e.x, 1.2, e.z)
      this.scene.add(mesh)
      this.particles.push({
        mesh,
        life: 0.55,
        velocity: new T.Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(
          3.2,
        ),
      })
    }
  }
  hud(a: Actor, now: number) {
    const p = this.secret
    if (!p || !this.current || !this.own) return
    const alive = this.own.alive
    const remaining = Math.max(0, this.deadline - now)
    text('time', format(remaining))
    text('begin', String(Math.ceil(remaining / 1000)))
    if (el('lock')) text('lock', document.pointerLockElement ? 'Souris activée ✓' : 'Activer la souris')
    text('loc', location(a))
    updatePlan(a, a.id === this.me ? this.yaw : a.yaw)
    el('capture').hidden = !!document.pointerLockElement || this.dragging
    el('spectate').hidden = alive
    if (!alive)
      text(
        'spectate',
        (this.state.people.find((v) => v.id === a.id)?.name || '') + ' · Espace pour changer',
      )
    const hasItem = !!p.tool
    text(
      'objective',
      p.role === 'shadow'
        ? 'Élimine les témoins'
        : hasItem
          ? 'Neutralise le meurtrier'
          : this.state.settings.clues
            ? 'Cristaux · ' + p.clues + ' / 3'
            : 'Survis jusqu’à l’aube',
    )
    const nearest =
      alive &&
      !hasItem &&
      this.current.items
        .filter((i) => distance(i, a) < 1.9 && clear(a, i, viewpoint(a), 0.78))
        .sort((u, v) => distance(u, a) - distance(v, a))[0]
    const message = nearest
      ? '<kbd>E</kbd> Ramasser ' + (nearest.kind === 'wand' ? 'le sceptre' : 'le cristal')
      : ''
    if (this.oldHint !== message) {
      this.oldHint = message
      el('hint').hidden = !message
      el('hint').innerHTML = message
    }
    const label = p.tool === 'orb' ? 'Orbe' : 'Sceptre'
    const info = !alive
      ? 'Éliminé'
      : hasItem
        ? a.held
          ? '<kbd>F</kbd> Cacher · ' +
            (now < this.cooldown
              ? 'Recharge ' + ((this.cooldown - now) / 1000).toFixed(1) + ' s'
              : '<kbd>Clic</kbd> Utiliser')
          : '<kbd>F</kbd> ' + label + ' dissimulé'
        : '<kbd>E</kbd> Ramasser'
    if (el('tool').innerHTML !== info) el('tool').innerHTML = info
  }
  draw = (now: number) => {
    this.raf = requestAnimationFrame(this.draw)
    const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000))
    this.last = now
    const own = this.own,
      frame = this.current
    if (!own || !frame) return
    const playing = this.state.phase === 'play'
    const t = now / 1000
    if (playing && own.alive) {
      this.accumulator += dt * 1000
      while (this.accumulator >= tick) {
        this.accumulator -= tick
        if (this.pending.length > 15) {
          this.pending = []
          this.offset.set(0, 0, 0)
        }
        const cmd = {
          seq: ++this.seq,
          keys: el<HTMLDialogElement>('modal').open ? 0 : this.keys | (this.jump ? 32 : 0),
          yaw: this.yaw,
          pitch: this.pitch,
        }
        this.jump = false
        this.pending.push(cmd)
        this.send('input', cmd)
        const x = own.x,
          y = own.y,
          z = own.z
        move(own, cmd, this.state.settings.speed)
        this.offset.x += x - own.x
        this.offset.y += y - own.y
        this.offset.z += z - own.z
      }
    }
    const living = frame.actors.filter((a) => a.alive)
    const focus = own.alive ? own : living[this.observed % living.length] || own
    this.hud(focus, now)
    if (!playing) return
    const walking = own.alive && this.keys & 15 && !own.crouch && !own.y
    const bob = walking ? Math.sin(t * 12) * 0.032 : 0
    if (walking && now - this.lastStep > (this.keys & 16 ? 270 : 430)) {
      tone(108, 0.105, 57, 0.23)
      this.lastStep = now
    }
    const follow = 1 - Math.exp(-dt * 17)
    for (const a of frame.actors) {
      const m = this.remotes.get(a.id)
      if (!m) continue
      m.root.visible = a.alive && focus !== a
      m.root.position.lerp(new T.Vector3(a.x, a.y, a.z), follow)
      m.root.rotation.y +=
        Math.atan2(Math.sin(a.yaw - m.root.rotation.y), Math.cos(a.yaw - m.root.rotation.y)) * follow
      m.shadow.position.y = 0.032 - m.root.position.y
      m.body.position.y = 0.047 * Math.sin(t * 3 + a.x)
      m.body.rotation.z = 0.049 * Math.sin(t * 3 + a.z)
      m.body.scale.y += ((a.crouch ? 0.53 : 1) - m.body.scale.y) * follow
      const range = distance(a, focus)
      m.tag.visible =
        !a.crouch && range > 1 && range < 11 && clear(focus, a, viewpoint(focus), viewpoint(a))
      m.tag.scale.setScalar(Math.min(1.86, range * 0.58))
      m.tag.scale.y *= 0.19
      m.tag.position.y = 2.53
      m.held.orb.visible = a.held === 'orb'
      m.held.wand.visible = a.held === 'wand'
    }
    this.height += ((focus.crouch ? 0.79 : eye) - this.height) * follow
    if (own.alive) {
      this.offset.multiplyScalar(Math.exp(-dt * 37))
      this.camera.position.set(own.x, this.height + own.y + bob, own.z).add(this.offset)
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    } else {
      const m = this.remotes.get(focus.id)
      this.camera.position.set(focus.x, this.height + focus.y, focus.z)
      if (m) this.camera.position.copy(m.root.position).y += this.height
      this.camera.rotation.set(focus.pitch, m?.root.rotation.y ?? focus.yaw, 0, 'YXZ')
    }
    for (const name of ['orb', 'wand'] as const) {
      const obj = this.hands[name]
      obj.visible = focus.held === name
      const swing = Math.max(0, 1 - (now - this.lastAction) / 350)
      obj.position.set(
        Math.min(0.34, this.camera.aspect * 0.22),
        -0.208 + bob + 0.018 * Math.sin(t * 4) + swing * 0.13,
        -0.55 - swing * 0.16,
      )
      obj.rotation.set(-swing, Math.sin(t * 2) * 0.49, -0.28 + swing * 0.54)
    }
    for (const [id, obj] of this.loot) {
      obj.rotation.y = t * 1.6
      obj.position.y = 0.87 + 0.1 * Math.sin(t * 3 + id)
    }
    this.particles = this.particles.filter((p) => {
      p.life -= dt
      p.mesh.position.addScaledVector(p.velocity, dt)
      p.velocity.y -= dt * 5
      if (p.life <= 0) {
        dispose(p.mesh)
        return false
      }
      return true
    })
    this.renderer.render(this.scene, this.camera)
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.stop.abort()
    if (document.pointerLockElement) document.exitPointerLock()
    dispose(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    el('game').replaceChildren()
  }
}
