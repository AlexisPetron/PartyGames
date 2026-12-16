import { pack } from '../shared/transport.ts'
import { Sketch } from './sketch.ts'
import { Bac } from './bac.ts'
import { Golf } from './golf.ts'
import type { Activity, Outcome } from './activity.ts'
import { isMode } from '../shared/types.ts'
import { Football } from './football.ts'
import { teams } from '../shared/football.ts'
import type { Mode } from '../shared/types.ts'
import { randomInt, randomUUID } from 'node:crypto'
import type { Socket } from 'socket.io'
import { capacity, colors, hats, options } from '../shared/types.ts'
import type {
  Actor,
  Frame,
  Participant,
  Phase,
  Private,
  Profile,
  Reply,
  Result,
  Role,
  Settings,
  State,
  Effect,
  Item,
} from '../shared/types.ts'
import { clear, distance, viewpoint, gems, move, spawns } from '../shared/hotel.ts'
import type { Input } from '../shared/hotel.ts'

export const grace = 15000
type Player = {
  public: Participant
  token: string
  socket?: Socket
  expires: number
  actor: Actor
  secret: Private
  queue: Input[]
  bonus: number
}
function shuffled<T>(arr: T[]) {
  const a = arr.slice()
  for (let n = a.length - 1; n > 0; n--) {
    const j = randomInt(n + 1)
    ;[a[j], a[n]] = [a[n], a[j]]
  }
  return a
}
function avatar(id: string): Actor {
  return { id, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, vy: 0, alive: true, held: '', seq: 0 }
}
export function profile(data: any): Profile | undefined {
  const name = typeof data?.name === 'string' ? data.name.trim().replace(/ +/g, ' ') : ''
  if (
    !/^[\p{L}\p{M}\p{N} _.'’\-]{1,16}$/u.test(name) ||
    !Number.isInteger(data.color) ||
    !colors[data.color] ||
    !Number.isInteger(data.hat) ||
    !hats[data.hat]
  )
    return
  return { name, color: data.color, hat: data.hat }
}
const error = (error: string) => ({ error })
export class Room {
  code: string
  mode: Mode = 'hotel'
  size = 1
  match?: Football
  activity?: Activity
  host = ''
  phase: Phase = 'lobby'
  round = 0
  until = 0
  players = new Map<string, Player>()
  items: Item[] = []
  nextId = 0
  snapshots = 0
  itemsChanged = false
  result?: Result
  settings: Settings = {
    minutes: 4,
    rounds: 1,
    shadows: 1,
    clues: 1,
    speed: 4,
    limit: 8,
    contacts: 0,
    seconds: 90,
  }
  constructor(code: string) {
    this.code = code
  }
  get all() {
    return [...this.players.values()]
  }
  get active() {
    return this.phase === 'intro' || this.phase === 'play'
  }
  get remaining() {
    return Math.max(0, this.until - Date.now())
  }
  send(event: string, data: unknown) {
    for (const p of this.players.values()) p.socket?.emit(event, data)
  }
  frame(): Frame {
    // Le client conserve la précision locale des angles entre deux instantanés.
    return {
      actors: this.all.map((p) => ({
        ...p.actor,
        yaw: Math.round(p.actor.yaw * 1e4) / 1e4,
        pitch: Math.round(p.actor.pitch * 1e4) / 1e4,
      })),
      items: this.items,
      remaining: this.remaining,
    }
  }
  state(): State {
    return {
      mode: this.mode,
      size: this.size,
      people: this.all.map((p) => p.public),
      code: this.code,
      host: this.host,
      settings: this.settings,
      phase: this.phase,
      result: this.result,
      round: this.round,
      remaining: this.remaining,
    }
  }
  sync() {
    this.send('state', this.state())
    if (this.active && this.activity) this.stream(true)
    else if (this.active && this.match) {
      this.send('football', this.match.frame(this.remaining))
    } else if (this.active) {
      this.send('frame', this.frame())
      for (const p of this.all) this.privateUpdate(p)
    }
  }
  privateUpdate(p: Player) {
    p.socket?.emit('private', { ...p.secret, cooldown: Math.max(0, p.secret.cooldown - Date.now()) })
  }
  join(socket: Socket, info: Profile, token?: string): Reply {
    let p: Player | undefined
    if (token) {
      p = this.all.find((p) => p.token === token)
      if (!p) return error('Session expirée. Rejoins à nouveau le salon.')
      if (p.socket) return error('Session déjà ouverte dans un autre onglet.')
    } else {
      if (this.phase !== 'lobby') return error('Partie en cours. Attends le retour au salon.')
      if (this.players.size >= capacity) return error('Ce salon est complet.')
      if (this.all.some((p) => p.public.name.toLowerCase() === info.name.toLowerCase()))
        return error('Ce pseudo est déjà pris dans le salon.')
      const id = randomUUID()
      p = {
        public: {
          ...info,
          id,
          side: this.all.filter((v) => v.public.side === 0).length > this.players.size / 2 ? 1 : 0,
          ready: false,
          online: true,
          points: 0,
          wins: 0,
          games: 0,
        },
        token: randomUUID(),
        actor: avatar(id),
        expires: 0,
        secret: { role: 'guest', tool: '', clues: 0, cooldown: 0 },
        queue: [],
        bonus: 0,
      }
      this.players.set(id, p)
    }
    p.socket = socket
    p.public.online = true
    p.expires = 0
    if (!this.players.get(this.host)?.socket) this.host = p.public.id
    return { session: { id: p.public.id, token: p.token, code: this.code } }
  }
  disconnect(p: Player) {
    p.socket = undefined
    p.expires = Date.now() + grace
    p.public.online = false
    p.public.ready = false
    p.queue = []
    if (p.public.id === this.host) this.host = this.all.find((v) => v.socket)?.public.id || this.host
    this.sync()
  }
  remove(p: Player) {
    const id = p.public.id
    if (this.activity) this.activity.remove(id)
    else if (this.match) this.match.remove(id)
    else if (this.active && p.actor.alive) this.out(p)
    this.players.delete(id)
    if (this.host === id) this.host = (this.all.find((v) => v.socket) || this.all[0])?.public.id || ''
    if (this.players.size < 7) this.settings.shadows = 1
    if (this.active && this.activity) {
      if (this.players.size < 2) this.lobby()
    } else if (this.active && this.match) this.checkFootball()
    else if (this.active) this.check()
    this.sync()
  }
  command(p: Player, cmd: string, data: unknown): Reply {
    if (cmd === 'ready' && this.phase === 'lobby') {
      p.public.ready = !p.public.ready
    } else if (
      cmd === 'side' &&
      this.phase === 'lobby' &&
      this.mode === 'football' &&
      (data === 0 || data === 1)
    ) {
      p.public.side = data
      p.public.ready = false
    } else {
      if (this.host !== p.public.id) return error('Action réservée à l’hôte.')
      if (cmd === 'return' && this.phase === 'results') {
        this.lobby()
        return {}
      }
      if (this.phase !== 'lobby') return error('Partie en cours.')
      switch (cmd) {
        case 'kick':
        case 'transfer': {
          const target = typeof data === 'string' ? this.players.get(data) : null
          if (!target || target === p || (!target.socket && cmd === 'transfer'))
            return error('Joueur indisponible.')
          if (cmd === 'transfer') this.host = target.public.id
          else {
            target.socket?.emit('kicked')
            this.remove(target)
            return {}
          }
          break
        }
        case 'mode':
          if (!isMode(data)) return error('Jeu inconnu.')
          this.mode = data
          for (const v of this.all) v.public.ready = false
          break
        case 'shuffle':
          if (this.mode !== 'football') return error('Choisis le football.')
          shuffled(this.all).forEach((v, i) => {
            v.public.side = i % 2 ? 1 : 0
            v.public.ready = false
          })
          break
        case 'size':
          if (this.mode !== 'football' || (data !== 0 && data !== 1 && data !== 2))
            return error('Terrain inconnu.')
          this.size = data
          for (const v of this.all) v.public.ready = false
          break
        case 'reset':
          for (const v of this.all) v.public.points = v.public.wins = v.public.games = 0
          break
        case 'settings': {
          const next = { ...this.settings }
          for (const key of Object.keys(options) as (keyof Settings)[]) {
            const value = (data as Settings)?.[key]
            if (!options[key].includes(value as never)) return error('Paramètre invalide.')
            next[key] = value
          }
          if (next.shadows === 2 && this.players.size < 7)
            return error('Il faut au moins 7 joueurs pour 2 meurtriers.')
          this.settings = next
          for (const v of this.all) v.public.ready = false
          break
        }
        case 'start':
          if (this.mode !== 'hotel' && this.mode !== 'football') {
            if (this.players.size < 2 || this.all.some((v) => !v.socket || (!v.public.ready && v !== p)))
              return error('Il faut au moins deux joueurs et tous les invités prêts.')
            const people = this.all.map((v) => v.public)
            this.activity =
              this.mode === 'sketch'
                ? new Sketch(people, this.settings)
                : this.mode === 'bac'
                  ? new Bac(people, this.settings)
                  : new Golf(people, this.settings)
            this.phase = 'play'
            this.round = 1
            this.sync()
            return {}
          }
          if (this.mode === 'football') {
            if (
              this.all.some((v) => !v.socket || (!v.public.ready && v !== p)) ||
              new Set(this.all.map((v) => v.public.side)).size !== 2
            )
              return error('Il faut deux équipes et tous les invités prêts.')
            this.match = new Football(
              this.all.map((v) => ({ id: v.public.id, side: v.public.side })),
              this.size,
            )
            this.phase = 'intro'
            this.round = 1
            this.until = Date.now() + 3800
            this.sync()
            return {}
          }
          if (this.players.size < 3 || this.all.some((v) => !v.socket || (!v.public.ready && v !== p)))
            return error('Il faut au moins 3 joueurs connectés et tous les invités prêts.')
          this.begin()
          return {}
        default:
          return error('Commande inconnue.')
      }
    }
    this.sync()
    return {}
  }
  begin() {
    this.phase = 'intro'
    this.round++
    this.result = undefined
    this.until = Date.now() + 6500
    const spots = shuffled(spawns)
    const order = shuffled(this.all)
    const n = this.settings.shadows
    order.forEach((p, i) => {
      const role: Role = i < n ? 'shadow' : i === n ? 'sleuth' : 'guest'
      const { x, z } = spots[i]
      p.actor = { ...avatar(p.public.id), x, z, yaw: Math.atan2(x, z) }
      p.secret = {
        role,
        tool: role === 'shadow' ? 'orb' : role === 'sleuth' ? 'wand' : '',
        clues: 0,
        cooldown: 0,
      }
      p.bonus = 0
      p.queue = []
    })
    this.items = this.settings.clues
      ? shuffled(gems)
          .slice(0, Math.min(18, order.length * 2 + 2))
          .map((g) => ({ ...g, id: this.nextId++, kind: 'clue' }))
      : []
    this.sync()
  }
  lobby() {
    this.match = undefined
    this.activity = undefined
    this.phase = 'lobby'
    this.round = 0
    this.result = undefined
    this.until = 0
    for (const p of this.all) p.public.ready = false
    this.sync()
  }
  input(p: Player, i: Input) {
    if (
      this.activity ||
      this.match ||
      this.phase !== 'play' ||
      !p.actor.alive ||
      p.queue.length >= 5 ||
      !i
    )
      return
    if (
      !Number.isSafeInteger(i.seq) ||
      i.seq <= (p.queue.at(-1)?.seq ?? p.actor.seq) ||
      !Number.isInteger(i.keys) ||
      i.keys < 0 ||
      i.keys > 127 ||
      !Number.isFinite(i.yaw) ||
      Math.abs(i.yaw) > 1e5 ||
      !Number.isFinite(i.pitch) ||
      Math.abs(i.pitch) > 1.5
    )
      return
    p.queue.push({ seq: i.seq, keys: i.keys, yaw: i.yaw, pitch: i.pitch })
  }
  effect(p: Player, type: Effect['type']) {
    const { x, z, id } = p.actor
    this.send('effect', { x, z, id, type })
  }
  out(p: Player) {
    this.itemsChanged = true
    p.actor.alive = false
    p.actor.held = ''
    p.queue = []
    if (p.secret.tool === 'wand')
      this.items.push({ id: this.nextId++, x: p.actor.x, z: p.actor.z, kind: 'wand' })
    p.secret.tool = ''
    this.effect(p, 'out')
    this.privateUpdate(p)
  }
  action(p: Player, act: unknown) {
    if (
      this.activity ||
      this.match ||
      this.phase !== 'play' ||
      !p.actor.alive ||
      Date.now() >= this.until
    )
      return
    const a = p.actor,
      s = p.secret
    if (typeof act === 'object' && act) {
      const aim = act as Input & { act: string }
      if (
        aim.act !== 'use' ||
        !Number.isFinite(aim.yaw) ||
        !Number.isFinite(aim.pitch) ||
        Math.abs(aim.yaw) > 1e5 ||
        Math.abs(aim.pitch) > 1.5
      )
        return
      a.yaw = aim.yaw
      a.pitch = aim.pitch
      act = 'use'
    }
    if (act === 'toggle' && s.tool) {
      a.held = a.held ? '' : s.tool
      return
    }
    if (act === 'pick' && !s.tool) {
      const item = this.items
        .filter((g) => distance(g, a) < 1.9 && clear(a, g, viewpoint(a), 0.78))
        .sort((u, v) => distance(u, a) - distance(v, a))[0]
      if (!item) return
      this.items.splice(this.items.indexOf(item), 1)
      this.itemsChanged = true
      if (item.kind === 'wand' || ++s.clues >= 3) s.tool = 'wand'
      if (item.kind === 'clue') p.bonus += 2
      this.effect(p, 'pickup')
      this.privateUpdate(p)
      return
    }
    if (act !== 'use' || !a.held || s.cooldown > Date.now()) return
    const near = a.held === 'orb'
    s.cooldown = Date.now() + (near ? 1650 : 2400)
    this.effect(p, a.held)
    this.privateUpdate(p)
    let victim: Player | undefined,
      best = near ? 2.15 : 26
    for (const v of this.all) {
      if (p === v || !v.actor.alive) continue
      const b = v.actor,
        dist = distance(a, b)
      if (dist > best) continue
      const dx = b.x - a.x,
        dz = b.z - a.z
      const forward = -Math.sin(a.yaw) * dx - Math.cos(a.yaw) * dz
      const side = Math.abs(Math.cos(a.yaw) * dx - Math.sin(a.yaw) * dz)
      const height = viewpoint(a) + Math.tan(a.pitch) * forward
      if (
        dist > 0.45 &&
        (forward < 0 ||
          side > (near ? 0.52 + dist * 0.32 : 0.49) ||
          height < b.y + 0.12 ||
          height > b.y + (b.crouch ? 1.05 : 1.97))
      )
        continue
      if (clear(a, b, viewpoint(a), Math.min(b.y + 1.92, Math.max(b.y + 0.25, height)))) {
        victim = v
        best = dist
      }
    }
    if (!victim) return
    if (near && victim.secret.role === 'shadow') {
      p.socket?.emit('notice', 'Un autre meurtrier !')
      return
    }
    if (!near && victim.secret.role !== 'shadow') {
      p.socket?.emit('notice', 'Erreur ! Ton sort se retourne contre toi.')
      this.out(p)
    } else {
      this.out(victim)
      p.bonus += near ? 5 : 12
    }
    this.check()
  }
  check() {
    if (!this.active) return
    const living = this.all.filter((v) => v.actor.alive)
    const bad = living.filter((p) => p.secret.role === 'shadow').length
    if (!bad) this.finish('guests', 'La menace a disparu.')
    else if (bad === living.length) this.finish('shadow', 'Plus aucun témoin dans l’hôtel.')
    else if (this.phase === 'play' && !this.remaining)
      this.finish('guests', 'Le jour se lève sur l’hôtel.')
  }
  finish(winner: Result['winner'], reason: string) {
    this.phase = 'results'
    this.until = Date.now() + 14000
    const rows = this.all.map((p) => {
      const v = p.public,
        role = p.secret.role
      const won = (role === 'shadow') === (winner === 'shadow')
      const earned = p.bonus + (won ? 30 : 0) + (p.actor.alive ? 5 : 0)
      v.points += earned
      v.games++
      if (won) v.wins++
      return { name: v.name, color: v.color, hat: v.hat, id: v.id, role, won, earned }
    })
    this.result = { winner, reason, rows }
    this.sync()
  }
  stream(full: boolean) {
    for (const p of this.all) {
      if (!p.socket) continue
      const frame = this.activity?.frame(p.public.id, full)
      if (frame !== undefined) p.socket.emit('activity', frame)
    }
  }
  endActivity(end: Outcome) {
    const rows = this.all.map((p) => {
      const v = p.public,
        award = end.awards.find((a) => a.id === v.id)!
      v.points += award.earned
      v.games++
      if (award.won) v.wins++
      return { ...award, name: v.name, color: v.color, hat: v.hat, role: 'guest' as const }
    })
    this.result = { winner: this.mode, reason: end.reason, rows }
    this.phase = 'results'
    this.until = Date.now() + 14000
    this.sync()
  }
  checkFootball() {
    const match = this.match!
    const alone = new Set(match.runners.map((r) => r.side)).size < 2
    if (!alone && this.remaining) return
    const [a, b] = match.score
    const side = alone ? match.runners[0]?.side : a === b ? undefined : a > b ? 0 : 1
    const rows = this.all.map((p) => {
      const v = p.public,
        goals = match.runners.find((r) => r.id === v.id)?.goals || 0,
        won = v.side === side
      const earned = (won ? 30 : side === undefined ? 15 : 5) + goals * 3
      v.points += earned
      v.games++
      if (won) v.wins++
      return {
        id: v.id,
        name: v.name,
        color: v.color,
        hat: v.hat,
        role: 'guest' as const,
        label: teams[v.side] + ' · ' + goals + ' but' + (goals > 1 ? 's' : ''),
        won,
        earned,
      }
    })
    this.result = {
      winner: 'football',
      reason:
        (side === undefined ? 'Match nul' : teams[side] + ' gagne') +
        (alone ? ' par forfait' : '') +
        ' · ' +
        a +
        ' – ' +
        b,
      rows,
    }
    this.phase = 'results'
    this.until = Date.now() + 14000
    this.sync()
  }
  step() {
    const now = Date.now()
    for (const p of this.all) if (!p.socket && p.expires <= now) this.remove(p)
    if (!this.players.size || this.phase === 'lobby') return
    if (this.phase === 'results') {
      if (!this.remaining) {
        if (
          this.mode === 'hotel' &&
          this.settings.rounds > this.round &&
          this.players.size >= 3 &&
          this.all.every((p) => p.socket)
        )
          this.begin()
        else this.lobby()
      }
      return
    }
    if (this.activity) {
      const end = this.activity.step(now)
      if (end) this.endActivity(end)
      else this.stream(false)
      return
    }
    if (this.phase === 'intro') {
      if (this.remaining) return
      this.phase = 'play'
      this.until = now + this.settings.minutes * 60000
      this.sync()
    }
    if (this.match) {
      this.match.step(now)
      this.checkFootball()
      if (this.phase === 'play') this.send('football', this.match.frame(this.remaining))
      return
    }
    this.check()
    if (this.phase !== 'play') return
    for (const p of this.all) {
      const i = p.queue.shift()
      if (i) move(p.actor, i, this.settings.speed)
      else if (p.actor.y > 0) move(p.actor, { ...p.actor, keys: 0 }, this.settings.speed)
    }
    if (this.itemsChanged) {
      this.itemsChanged = false
      this.send('frame', this.frame())
    } else if (++this.snapshots % 2 === 0) {
      const packet = pack(
        this.all.map((p) => p.actor),
        this.remaining,
      )
      for (const v of this.players.values()) v.socket?.volatile.emit('motion', packet)
    }
  }
}
