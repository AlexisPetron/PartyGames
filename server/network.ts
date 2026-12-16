import { createServer } from 'node:http'
import { randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { Server } from 'socket.io'
import { Room, profile } from './room.ts'
import { isMode } from '../shared/types.ts'
import { tick } from '../shared/hotel.ts'
import type { Reply } from '../shared/types.ts'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function generate(rooms: Map<string, Room>) {
  let code = ''
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
  } while (rooms.has(code))
  return code
}
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
}
export function createGameServer(origins: string[] = []) {
  const rooms = new Map<string, Room>()
  const server = createServer(async (req, res) => {
    const path = req.url?.split('?')[0] || '/'
    if (path === '/health') {
      res.end('ok')
      return
    }
    const file = path === '/' ? '/index.html' : path
    if (
      /^\/(assets\/)?[\w.-]+$/.test(file) &&
      mime[extname(file)] &&
      (extname(file) !== '.txt' || file === '/LICENCES.txt')
    ) {
      try {
        const contents = await readFile('dist' + file)
        res.setHeader('Content-Type', mime[extname(file)])
        res.end(contents)
        return
      } catch {}
    }
    res.writeHead(404)
    res.end('Introuvable')
  })
  const io = new Server(server, {
    cors: { origin: origins.length ? origins : true },
    allowRequest: (req, done) =>
      done(null, !origins.length || !req.headers.origin || origins.includes(req.headers.origin)),
    maxHttpBufferSize: 8192,
    pingInterval: 6000,
    pingTimeout: 6000,
  })
  io.on('connection', (socket) => {
    let room: Room | undefined,
      id = ''
    let credits = 120,
      last = Date.now()
    function spend(n: number) {
      const now = Date.now()
      credits = Math.min(120, credits + (now - last) * 0.072)
      last = now
      if (credits < n) return false
      credits -= n
      return true
    }
    function current() {
      const p = room?.players.get(id)
      return p?.socket === socket ? p : undefined
    }
    socket.on('command', (msg, ack) => {
      if (typeof ack !== 'function') return
      const reply = (result: Reply) => ack(result)
      if (!spend(6)) return reply({ error: 'Trop de requêtes. Patiente un instant.' })
      const cmd = msg?.cmd,
        data = msg?.data
      const p = current()
      if (!p) {
        if (!['create', 'join', 'resume'].includes(cmd))
          return reply({ error: 'Rejoins d’abord un salon.' })
        const info = profile(data)
        if (!info && cmd !== 'resume') return reply({ error: 'Choisis un pseudo de 1 à 16 caractères.' })
        if (cmd === 'resume' && (typeof data?.token !== 'string' || data.token.length !== 36))
          return reply({ error: 'Session invalide.' })
        const code = cmd === 'create' ? generate(rooms) : data?.code
        if (typeof code !== 'string' || !/^[A-Z2-9]{6}$/.test(code))
          return reply({ error: 'Le code doit contenir 6 lettres ou chiffres valides.' })
        if (cmd === 'create') {
          const fresh = new Room(code)
          if (isMode(data.mode)) fresh.mode = data.mode
          rooms.set(code, fresh)
        }
        const r = rooms.get(code)
        if (!r) return reply({ error: 'Salon introuvable ou fermé.' })
        const result = r.join(socket, info!, cmd === 'resume' ? data.token : undefined)
        if (result.session) {
          room = r
          id = result.session.id
        }
        reply(result)
        if (result.session) r.sync()
        return
      }
      if (cmd === 'leave') {
        room!.remove(p)
        id = ''
        room = undefined
        return reply({})
      }
      reply(room!.command(p, cmd, data))
    })
    socket.on('activity', (i) => {
      if (current() && spend(1) && room?.phase === 'play') room.activity?.input(id, i)
    })
    socket.on('football', (i) => {
      const p = current()
      if (p && spend(1) && room?.phase === 'play') room.match?.input(id, i)
    })
    socket.on('input', (i) => {
      const p = current()
      if (p && spend(1)) room!.input(p, i)
    })
    socket.on('action', (a) => {
      const p = current()
      if (p && spend(3)) room!.action(p, a)
    })
    socket.on('disconnect', () => {
      const p = current()
      if (p) room!.disconnect(p)
    })
  })
  // Sous Windows, un réveil à 33 ms peut arriver à 47 ms. On mesure le
  // temps effectif et applique des pas fixes, avec rattrapage borné.
  let last = performance.now(),
    accumulator = 0
  const interval = setInterval(() => {
    const now = performance.now()
    accumulator = Math.min(3 * tick, accumulator + now - last)
    last = now
    while (accumulator >= tick) {
      accumulator -= tick
      for (const room of rooms.values()) {
        room.step()
        if (!room.players.size) rooms.delete(room.code)
      }
    }
  }, tick / 3)
  server.once('close', () => clearInterval(interval))
  return { io, server, rooms }
}
