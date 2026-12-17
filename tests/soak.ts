import { once } from 'node:events'
import assert from 'node:assert/strict'
import { io } from 'socket.io-client'
import { createGameServer } from '../server/network.ts'
import type { State, Reply, Private } from '../shared/types.ts'
import { blocked, tick } from '../shared/hotel.ts'
import type { Motion } from '../shared/transport.ts'

// Une manche sans accélération. Aucun changement de l'état du serveur.
const { server, rooms, io: backend } = createGameServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const addr = server.address()
assert.ok(addr && typeof addr === 'object')
const url = 'http://127.0.0.1:' + addr.port
const connections = Array.from({ length: 12 }, (_, i) => {
  const socket = io(url, { forceNew: true, reconnection: false, transports: ['websocket'] })
  let seq = 0,
    state: State,
    role = '',
    bytes = 0,
    messages = 0
  socket.on('state', (s) => (state = s))
  socket.on('private', (p: Private) => (role = p.role))
  socket.on('motion', (p: Motion) => {
    bytes += JSON.stringify(p).length
    messages++
  })
  const send = async (cmd: string, data?: unknown) => {
    const r: Reply = await socket.timeout(3000).emitWithAck('command', { cmd, data })
    assert.ok(!r.error, r.error)
    return r.session
  }
  return {
    get state() {
      return state
    },
    get role() {
      return role
    },
    get stats() {
      return { bytes, messages }
    },
    socket,
    send,
    input() {
      if (state?.phase !== 'play') return
      socket.emit('input', {
        seq: ++seq,
        keys: seq % 120 < 15 ? 65 : seq % 55 === 0 ? 49 : 17,
        yaw: Math.sin(seq * 0.018 + i) * 2.9,
        pitch: 0,
      })
    },
  }
})
const host = connections[0]
let next = performance.now()
const timer = setInterval(() => {
  while (next < performance.now()) {
    for (const c of connections) c.input()
    next += tick
  }
}, tick / 3)
try {
  await Promise.all(
    connections.map((c) => new Promise<void>((resolve) => c.socket.once('connect', resolve))),
  )
  let code = ''
  for (const [i, p] of connections.entries()) {
    const session = await p.send(i ? 'join' : 'create', {
      code,
      name: 'Essai ' + i,
      color: i % 8,
      hat: i % 6,
    })
    code = session!.code
  }
  const room = rooms.get(code)!
  await host.send('settings', { ...room.settings, minutes: 3, shadows: 2 })
  for (const p of connections.slice(1)) await p.send('ready')
  const start = Date.now()
  await host.send('start')
  let wasPlaying = false,
    won = false
  for (let i = 0; i < 235; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    assert.ok(connections.every((c) => c.socket.connected))
    if (room.phase === 'play') {
      wasPlaying = true
      assert.equal(connections.filter((p) => p.role === 'shadow').length, 2)
      for (const p of room.all) assert.ok(!blocked(p.actor.x, p.actor.z))
    }
    if (room.phase === 'results') {
      won = true
      assert.equal(room.result?.winner, 'guests')
      assert.ok(
        room.all.every(
          (p) => p.public.games === 1 && p.public.points === (p.secret.role === 'shadow' ? 5 : 35),
        ),
      )
    }
    if (i % 30 === 0) console.log(i + 1, room.phase, host.stats)
    if (room.phase === 'lobby' && connections.every((p) => p.state.phase === 'lobby')) break
  }
  assert.ok(wasPlaying && won && room.phase === 'lobby')
  assert.ok(connections.every((p) => p.stats.messages > 2500 && p.state.people.length === 12))
  const seconds = Math.round((Date.now() - start) / 1000)
  console.log(
    'Manche réelle terminée',
    seconds,
    'secondes ·',
    host.stats.messages,
    'instantanés ·',
    Math.round(host.stats.bytes / 180),
    'octets/s par client hors protocole',
  )
} finally {
  clearInterval(timer)
  for (const c of connections) c.socket.disconnect()
  await backend.close()
}
