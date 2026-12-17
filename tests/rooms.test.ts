import { expand } from '../shared/transport.ts'
import type { Sketch } from '../server/sketch.ts'
import type { SketchFrame } from '../shared/sketch.ts'
import type { Bac } from '../server/bac.ts'
import { Golf } from '../server/golf.ts'
import { courses } from '../shared/golf.ts'
import { Football } from '../server/football.ts'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { io } from 'socket.io-client'
import { createGameServer } from '../server/network.ts'
import { blocked, clear, move, spawns, gems } from '../shared/hotel.ts'
import type { Reply, Session, State, Private, Frame } from '../shared/types.ts'
const pause = (ms = 90) => new Promise((resolve) => setTimeout(resolve, ms))
async function setup(t: TestContext) {
  const { server, rooms, io: backend } = createGameServer(['https://club.example'])
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (typeof address !== 'object' || !address) throw Error()
  const url = 'http://127.0.0.1:' + address.port
  t.after(() => backend.close())
  async function client() {
    const socket = io(url, { forceNew: true, reconnection: false, transports: ['websocket'] })
    t.after(() => {
      socket.disconnect()
    })
    let state: State, secret: Private | undefined, frame: Frame, session: Session
    const history: string[] = []
    socket.onAny((event, data) => {
      if (event !== 'private') history.push(JSON.stringify(data))
    })
    socket.on('motion', (packet) => (frame = expand(frame, packet)))
    socket.on('state', (s) => (state = s))
    socket.on('private', (s) => (secret = s))
    socket.on('frame', (f) => (frame = f))
    await new Promise<void>((resolve) => socket.once('connect', resolve))
    async function send(cmd: string, data?: unknown) {
      const r: Reply = await socket.timeout(1500).emitWithAck('command', { cmd, data })
      if (r.session) session = r.session
      return r.error
    }
    return {
      get state() {
        return state
      },
      get me() {
        return session
      },
      get frame() {
        return frame
      },
      get secret() {
        return secret
      },
      send,
      socket,
      history,
    }
  }
  const first = await client()
  const user = (n: number) => ({ name: 'Ami ' + n, color: n % 6, hat: 2 })
  assert.equal(await first.send('create', user(0)), undefined)
  const code = first.me.code
  const room = rooms.get(code)!
  const players = [first]
  async function invite(n: number) {
    const c = await client()
    assert.equal(await c.send('join', { code, ...user(n) }), undefined)
    players.push(c)
    return c
  }
  async function start() {
    for (const p of players.slice(1)) assert.ok(!(await p.send('ready')))
    assert.ok(!(await first.send('start')))
    await pause()
    room.until = 0
    await pause()
    assert.equal(first.state.phase, 'play')
  }
  return { players, client, room, code, first, invite, start, url, user }
}
test('12 clients, validation, droits, transfert, exclusion et reconnexion', async (t) => {
  const { room, code, client, first, invite, user, url } = await setup(t)
  const refused = io(url, { extraHeaders: { Origin: 'https://invalid.example' }, reconnection: false })
  await new Promise<void>((resolve) => refused.once('connect_error', () => resolve()))
  refused.close()
  const second = await client()
  for (const bad of ['ABC', '000000', 'AAAAAA'])
    assert.ok(await second.send('join', { ...user(1), code: bad === code ? 'BBBBBB' : bad }))
  assert.ok(await second.send('join', { ...user(0), code }))
  assert.ok(await second.send('join', { ...user(1), code, name: '<x>' }))
  const p = await invite(1)
  assert.ok(await p.send('start'))
  assert.ok(await first.send('start'))
  assert.ok(await first.send('settings', { ...room.settings, minutes: 0 }))
  assert.ok(await first.send('settings', { ...room.settings, shadows: 2 }))
  for (let n = 2; n < 12; n++) await invite(n)
  assert.match((await second.send('join', { code, ...user(15) }))!, /complet/)
  assert.ok(!(await first.send('transfer', p.me.id)))
  assert.ok(await first.send('reset'))
  assert.ok(!(await p.send('kick', first.me.id)))
  assert.ok(await first.send('resume', first.me))
  p.socket.disconnect()
  await pause()
  assert.notEqual(room.host, p.me.id)
  assert.ok(!(await second.send('resume', p.me)))
  assert.equal(second.me.id, p.me.id)
  assert.ok(await first.send('resume', p.me))
  assert.equal(room.players.size, 11)
})
test('rôles privés, mouvement réel, collisions, suppression des triches, score, revanche', async (t) => {
  const { room, players, invite, first, client, code, start, user } = await setup(t)
  await invite(1)
  await invite(2)
  assert.ok(!(await first.send('settings', { ...room.settings, rounds: 2, speed: 5 })))
  await start()
  assert.deepEqual(players.map((p) => p.secret?.role).sort(), ['guest', 'shadow', 'sleuth'])
  for (const p of players) {
    assert.doesNotMatch(p.history.join(''), /"(role|secret|token|tool)"/)
    assert.equal(p.state.settings.speed, 5)
  }
  const newcomer = await client()
  assert.ok(await newcomer.send('join', { code, ...user(6) }))
  const guest = players.find((p) => p.secret?.role === 'guest')!
  const detective = players.find((p) => p.secret?.role === 'sleuth')!
  const shadow = players.find((p) => p.secret?.role === 'shadow')!
  const get = (p: typeof first) => room.players.get(p.me.id)!
  const g = get(guest),
    d = get(detective),
    s = get(shadow)
  // Positions contrôlées seulement côté test. Les actions passent par la connexion.
  Object.assign(g.actor, { x: 2, z: 5.7, yaw: 0 })
  for (let i = 1; i <= 20; i++) guest.socket.emit('input', { seq: i, keys: 1, x: 999, yaw: 0, pitch: 0 })
  guest.socket.emit('input', { seq: 22, keys: 900, yaw: null, pitch: 0 })
  await pause(255)
  assert.ok(g.actor.seq <= 6 && g.actor.seq > 0)
  assert.equal(g.actor.x, 2)
  assert.ok(g.actor.z < 5.7)
  assert.ok(Math.abs(shadow.frame.actors.find((a) => a.id === guest.me.id)!.z - g.actor.z) < 0.001)
  Object.assign(s.actor, { x: 3, z: 5.8, yaw: 0 })
  Object.assign(d.actor, { x: 3, z: 4.15, yaw: Math.PI })
  shadow.socket.emit('action', 'toggle')
  shadow.socket.emit('action', 'use')
  await pause()
  assert.ok(d.actor.alive)
  assert.equal(s.actor.held, 'orb')
  Object.assign(s.actor, { x: 2, z: 3, yaw: 0 })
  Object.assign(d.actor, { x: 2, z: 1.55 })
  s.secret.cooldown = 0
  shadow.socket.emit('action', 'use')
  await pause()
  assert.ok(!d.actor.alive)
  assert.ok(room.items.some((i) => i.kind === 'wand'))
  detective.socket.emit('action', 'pick')
  Object.assign(g.actor, { x: 2, z: 1.4, yaw: Math.PI })
  guest.socket.emit('action', 'pick')
  await pause()
  assert.equal(guest.secret?.tool, 'wand')
  guest.socket.emit('action', 'toggle')
  guest.socket.emit('action', 'use')
  await pause()
  assert.equal(first.state.phase, 'results')
  assert.equal(first.state.result?.winner, 'guests')
  assert.equal(g.public.points, 47)
  assert.equal(d.public.points, 30)
  assert.equal(s.public.points, 5)
  room.until = 0
  await pause()
  assert.equal(first.state.round, 2)
  assert.equal(first.state.phase, 'intro')
  room.until = 0
  await pause()
  room.until = 0
  await pause()
  assert.equal(first.state.result?.winner, 'guests')
  assert.ok(first.state.people.every((p) => p.games === 2))
  assert.ok(!(await first.send('return')))
  await pause()
  assert.equal(first.state.phase, 'lobby')
  assert.ok(!(await first.send('reset')))
  await pause()
  assert.ok(first.state.people.every((p) => p.games === 0 && p.points === 0))
  await start()
  const killer = players.find((p) => p.secret?.role === 'shadow')!
  killer.socket.disconnect()
  await pause()
  assert.equal(room.phase, 'play')
  get(killer).expires = 0
  await pause()
  assert.equal(room.phase, 'results')
  assert.equal(room.result?.winner, 'guests')
})
test('deux meurtriers, indices, erreur du détective et départs', async (t) => {
  const { room, first, invite, start, players } = await setup(t)
  for (let i = 1; i < 7; i++) await invite(i)
  assert.ok(!(await first.send('settings', { ...room.settings, shadows: 2 })))
  await start()
  assert.equal(players.filter((p) => p.secret?.role === 'shadow').length, 2)
  const group = players.filter((p) => p.secret?.role === 'guest')
  const guest = group[0],
    g = room.players.get(guest.me.id)!
  for (let i = 0; i < 3; i++) {
    const { x, z } = room.items[0]
    Object.assign(g.actor, { x, z })
    guest.socket.emit('action', 'pick')
    await pause()
  }
  assert.equal(g.secret.tool, 'wand')
  assert.equal(g.bonus, 6)
  const sleuth = players.find((p) => p.secret?.role === 'sleuth')!
  const d = room.players.get(sleuth.me.id)!
  Object.assign(g.actor, { x: 2, z: 2 })
  Object.assign(d.actor, { x: 2, z: 3, yaw: 0 })
  sleuth.socket.emit('action', 'toggle')
  sleuth.socket.emit('action', 'use')
  await pause()
  assert.ok(!d.actor.alive && g.actor.alive)
  const old = room.host
  for (const player of group) await player.send('leave')
  await pause()
  assert.equal(room.result?.winner, 'shadow')
  if (group.includes(first)) assert.notEqual(room.host, old)
})
test('football à cinq, réglages, match nul, points conservés et forfait', async (t) => {
  const { room, first, players, invite, start } = await setup(t)
  for (let n = 1; n < 5; n++) await invite(n)
  assert.ok(await players[1].send('mode', 'football'))
  assert.ok(!(await first.send('mode', 'football')))
  assert.ok(!(await first.send('shuffle')))
  assert.equal(room.all.filter((p) => p.public.side === 0).length, 3)
  assert.ok(await first.send('size', 3))
  assert.ok(!(await first.send('size', 2)))
  for (const p of players) await p.send('side', 1)
  for (const p of players.slice(1)) await p.send('ready')
  assert.ok(await first.send('start'))
  for (const p of players.slice(1)) await p.send('ready')
  await first.send('side', 0)
  await start()
  assert.equal(room.match?.pitch.w, 1320)
  assert.equal(room.match?.runners.length, 5)
  assert.equal(first.secret, undefined)
  first.socket.emit('football', { keys: 8 })
  await pause()
  assert.ok(room.match!.runners[0].vx > 0)
  room.until = 0
  await pause()
  assert.ok(room.all.every((p) => p.public.points === 15))
  assert.ok(!(await first.send('return')))
  await start()
  await first.send('leave')
  await pause()
  assert.equal(room.phase, 'results')
  assert.ok(room.all.every((p) => p.public.points === 45 && p.public.games === 2))
})
test('physique, passe dirigée, rebond, but et remise au centre', () => {
  const match = new Football(
    [
      { id: 'a', side: 0 },
      { id: 'b', side: 1 },
      { id: 'c', side: 0 },
    ],
    0,
  )
  const p = match.runners[0]
  Object.assign(match.ball, { x: p.x, y: p.y + 45 })
  match.input('a', { keys: 0, kick: 2 })
  match.step(Date.now())
  assert.ok(match.ball.vy > 400 && match.ball.vx > 200 && Math.hypot(match.ball.vx, match.ball.vy) > 465)
  Object.assign(match.ball, { x: 500, y: 14, vy: -180 })
  match.step(Date.now())
  assert.ok(match.ball.vy > 0)
  Object.assign(p, { x: 750, y: 245 })
  Object.assign(match.ball, { x: 798, y: 245, vy: 0 })
  match.input('a', { keys: 0, kick: 1, angle: 0 })
  for (let i = 0; i < 5; i++) match.step(Date.now() + i * 33 + 500)
  assert.equal(match.score[0], 1)
  assert.equal(p.goals, 1)
  match.step(match.restart)
  assert.equal(match.ball.x, 420)
})
test('golf, collisions activées et désactivées, coups invalides, rebond et trou', async (t) => {
  const { room, first, invite } = await setup(t)
  const other = await invite(1)
  await first.send('mode', 'golf')
  assert.ok(await other.send('settings', { ...room.settings, limit: 5 }))
  assert.ok(await first.send('settings', { ...room.settings, limit: 1 }))
  await first.send('settings', { ...room.settings, limit: 5 })
  await other.send('ready')
  assert.ok(!(await first.send('start')))
  const golf = room.activity as Golf,
    [a, b] = golf.balls
  first.socket.emit('activity', { angle: 0, power: 4 })
  await pause()
  assert.equal(a.shots, 0)
  first.socket.emit('activity', { angle: 0, power: 0.73 })
  first.socket.emit('activity', { angle: 1, power: 1 })
  await pause()
  assert.equal(a.shots, 1)
  for (const contacts of [0, 1]) {
    golf.settings.contacts = contacts
    Object.assign(a, { x: 130, y: 190, vx: 460, vy: 0 })
    Object.assign(b, { x: 156, y: 190, vx: 0, vy: 0 })
    golf.step(Date.now())
    if (contacts) assert.ok(b.vx > 320 && b.x > 156)
    else assert.equal(b.vx, 0)
  }
  Object.assign(a, { x: 410, y: 90, vx: 300, vy: 0 })
  golf.step(Date.now())
  assert.ok(a.vx < 0)
  for (let n = 0; n < 3; n++) {
    const c = courses[n]
    Object.assign(a, { x: c.x - 22, y: c.y, vx: 220, vy: 0, shots: 2 })
    Object.assign(b, { x: 95, y: 90, vx: 0, vy: 0, shots: 5 })
    golf.step(Date.now())
    assert.ok(a.sunk && b.done && !b.sunk && golf.pause)
    golf.until = 0
    room.step()
  }
  assert.equal(room.phase, 'results')
  assert.deepEqual(
    room.result?.rows.map((r) => [r.label, r.earned]),
    [
      ['6 coups', 30],
      ['18 coups', 5],
    ],
  )
})
test('Petit Bac, réponses privées, doublons, vote sans auto-vote et cumul', async (t) => {
  const { room, first, invite } = await setup(t)
  const other = await invite(1)
  await first.send('mode', 'bac')
  await first.send('settings', { ...room.settings, rounds: 2 })
  await other.send('ready')
  assert.ok(!(await first.send('start')))
  const bac = room.activity as Bac
  const letter = bac.letter
  const send = (a: typeof first, obj: object) =>
    a.socket.emit('activity', { stage: bac.stage, round: bac.round, ...obj })
  send(first, {
    answers: [
      letter + 'nonyme',
      letter + 'secret',
      letter + 'doublon',
      '',
      letter + 'contesté',
      '99',
      '',
      '',
    ],
    done: true,
  })
  await pause()
  assert.doesNotMatch(other.history.join(''), /secret|nonyme|doublon/)
  send(other, { answers: ['', '', (letter + 'DOUBLON').toLowerCase(), '', '', '', '', ''], done: true })
  await pause()
  assert.equal(bac.stage, 'vote')
  assert.match(other.history.join(''), /secret/)
  send(first, { target: first.me.id, category: 4, value: 1 })
  send(other, { target: first.me.id, category: 4, value: -1, done: true })
  send(first, { done: true })
  await pause()
  assert.deepEqual(bac.rows[0].points, [10, 10, 5, 0, 0, 0, 0, 0])
  assert.equal(bac.rows[1].total, 5)
  bac.until = 0
  room.step()
  assert.notEqual(bac.letter, letter)
  for (let i = 0; i < 3; i++) {
    bac.until = 0
    room.step()
  }
  assert.equal(room.phase, 'results')
  assert.deepEqual(
    room.all.map((p) => p.public.points),
    [25, 5],
  )
})
test('dessin, secret par destinataire, limites, indices, points et rotation', async (t) => {
  const { room, first, invite } = await setup(t)
  const other = await invite(1),
    third = await invite(2)
  await first.send('mode', 'sketch')
  await other.send('ready')
  await third.send('ready')
  const frames: SketchFrame[] = []
  other.socket.on('activity', (f) => frames.push(f))
  assert.ok(!(await first.send('start')))
  await pause()
  const sketch = room.activity as Sketch
  assert.equal(sketch.choices.length, 3)
  assert.ok(sketch.pool.length >= 177)
  assert.ok(!frames[0].choices)
  const input = (p: typeof first, data: object) =>
    p.socket.emit('activity', { turn: sketch.turn, ...data })
  input(other, { choice: 1 })
  await pause()
  assert.equal(sketch.stage, 'choose')
  input(first, { choice: 2 })
  await pause()
  assert.equal(sketch.word, sketch.choices[2])
  const stroke = { ink: 1, width: 9, begin: true, points: [50, 21, 65, 112] }
  input(other, stroke)
  input(first, { ...stroke, points: [-1, 4] })
  await pause()
  assert.equal(sketch.strokes.length, 0)
  input(first, stroke)
  await pause()
  assert.equal(sketch.strokes.length, 1)
  assert.equal(frames.at(-1)?.strokes.length, 1)
  sketch.until = Date.now() + 15000
  assert.ok(sketch.frame(other.me.id, true)?.hint.includes(sketch.word[0]))
  input(other, { guess: sketch.word.toUpperCase() })
  await pause()
  assert.equal(sketch.scores[0].total, 5)
  assert.equal(sketch.scores[1].total, 12)
  assert.ok(frames.every((f) => !f.word && !f.choices))
  input(third, { guess: sketch.word })
  await pause()
  assert.equal(sketch.stage, 'recap')
  sketch.until = 0
  room.step()
  assert.equal(sketch.drawer, other.me.id)
  assert.equal(sketch.strokes.length, 0)
  input(first, { choice: 1 })
  await pause()
  assert.equal(sketch.stage, 'choose')
  await other.send('leave')
  await pause()
  assert.equal(sketch.drawer, third.me.id)
})
test('carte accessible, volumes solides et lignes de vue', () => {
  for (const p of [...spawns, ...gems]) assert.ok(!blocked(p.x, p.z))
  const seen = new Set<string>(),
    queue = [{ x: 2, z: 2 }]
  for (const p of queue) {
    const key = p.x + ',' + p.z
    if (seen.has(key) || blocked(p.x, p.z)) continue
    seen.add(key)
    for (const i of [-0.5, 0.5]) queue.push({ x: p.x + i, z: p.z }, { x: p.x, z: p.z + i })
  }
  for (const p of [...spawns, ...gems])
    assert.ok(seen.has(Math.round(p.x * 2) / 2 + ',' + Math.round(p.z * 2) / 2), JSON.stringify(p))
  const body = { x: 3, z: 7, y: 0, vy: 0, seq: 0, pitch: 0, yaw: 0 }
  for (let i = 1; i < 121; i++) move(body, { ...body, seq: i, keys: 49 }, 5)
  assert.ok(body.z > 5.5 && body.z < 5.85)
  assert.ok(!clear(body, { x: 3, z: 4 }))
  assert.ok(clear({ x: 1.5, z: 6 }, { x: 1.5, z: 3 }))
})
