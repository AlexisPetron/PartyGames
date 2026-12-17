import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { build } from 'vite'
import { createGameServer } from '../server/network.ts'
import assert from 'node:assert/strict'

// Deux origines et un préfixe de dépôt, comme sur Pages + Render.
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const base = '/PartyGames/'
const dist = 'test-results/pages'
const assets = new Set<string>()
const site = createServer(async (req, res) => {
  const route = req.url!.split('?')[0]
  if (!route.startsWith(base)) {
    res.writeHead(404)
    res.end()
    return
  }
  const file = route.slice(base.length) || 'index.html'
  if (/^(assets\/)?[\w.-]+$/.test(file) && mime[extname(file)]) {
    try {
      const contents = await readFile(dist + '/' + file)
      assets.add(file)
      res.setHeader('Content-Type', mime[extname(file)])
      res.end(contents)
      return
    } catch {}
  }
  res.writeHead(404)
  res.end()
})
async function start(s: typeof site) {
  s.listen(0, '127.0.0.1')
  await once(s, 'listening')
  const addr = s.address()
  assert.ok(addr && typeof addr === 'object')
  return 'http://127.0.0.1:' + addr.port
}
const origin = await start(site)
const { io, server, rooms } = createGameServer([origin])
const api = await start(server)
process.env.VITE_SERVER_URL = api
await build({ logLevel: 'warn', build: { outDir: dist } })
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto(origin + base + '?salon=ABCDEF&jeu=golf')
  await page.locator('#status.online').waitFor()
  assert.equal(await page.locator('#code').inputValue(), 'ABCDEF')
  assert.match(await page.locator('h1').innerText(), /Golf/)
  await page.locator('#name').fill('Voyageur')
  for (const w of [320, 390, 768, 910, 1152, 1440]) {
    await page.setViewportSize({ width: w, height: w < 700 ? 844 : 900 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      'largeur ' + w,
    )
  }
  await page.locator('#library').click()
  await page.locator('[data-game=hotel]').click()
  await page.locator('[data-do=join]').click()
  await page.locator('#toast.show').waitFor()
  await page.locator('[data-do=create]').click()
  await page.locator('.roster').waitFor()
  const room = [...rooms.values()][0]
  assert.equal(room.mode, 'hotel')
  assert.equal(room.all[0].socket?.conn.transport.name, 'websocket')
  for (const w of [320, 390, 768, 910, 1152, 1440]) {
    await page.setViewportSize({ width: w, height: 850 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'salon ' + w,
    )
  }
  for (let i = 0; i < 5; i++) {
    await page.locator('[data-do=nextGame]').click()
    await page.waitForTimeout(140)
  }
  await page.locator('.thumbnail.hotel').waitFor()
  for (const name of ['hotel', 'golf', 'football', 'bac', 'sketch'])
    assert.ok(assets.has(name + '.png'), name)
  await page.locator('#settings').click()
  await page.locator('[data-do=full]').click()
  await page.waitForFunction(() => !!document.fullscreenElement)
  await page.locator('[data-do=full]').click()
  await page.waitForFunction(() => !document.fullscreenElement)
  await page.keyboard.press('Escape')
  await page.locator('#sound').click()
  assert.equal(await page.locator('#sound').getAttribute('title'), 'Activer le son')
  await page.context().setOffline(true)
  await page.locator('body.offline').waitFor({ timeout: 18000 })
  await page.context().setOffline(false)
  await page.locator('#status.online').waitFor()
  await page.locator('.roster').waitFor()
  assert.equal(room.all.length, 1)
  assert.equal(room.all[0].public.online, true)
  assert.deepEqual(errors, [])
  console.log(
    'Sous-dossier, ressources, 6 largeurs, CORS, WebSocket, plein écran, son, hors ligne et reconnexion OK',
  )
} finally {
  await browser.close()
  site.close()
  await io.close()
}
