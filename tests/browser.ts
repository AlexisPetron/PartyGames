import type { Golf } from '../server/golf.ts'
import { chromium } from 'playwright'
import type { Page } from 'playwright'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createGameServer } from '../server/network.ts'
import { roles } from '../shared/types.ts'
import { distance } from '../shared/hotel.ts'

const { server, rooms, io } = createGameServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const addr = server.address()
assert.ok(addr && typeof addr === 'object')
const url = 'http://127.0.0.1:' + addr.port
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined),
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors: string[] = []
const press = (p: Page, cmd: string) =>
  p
    .locator('[data-do="' + cmd + '"]')
    .first()
    .click()
const shot = (p: Page, key: string) =>
  p.screenshot({ path: 'test-results/' + key + '.png', fullPage: true })
async function open(name: string, path = url) {
  const p = await browser.newPage({
    viewport: { width: 1100, height: 720 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.goto(path)
  await p.locator('#status.online').waitFor()
  await p.locator('#name').fill(name)
  return p
}
async function until(fn: () => boolean, description: string) {
  for (let i = 0; i < 160; i++) {
    if (fn()) return
    await new Promise((r) => setTimeout(r, 70))
  }
  throw Error(description)
}
try {
  const a = await open('Mila')
  await a.waitForTimeout(450)
  await shot(a, 'home')
  await press(a, 'library')
  await a.locator('[data-game=golf]').click()
  assert.match(await a.locator('h1').innerText(), /Golf/)
  await press(a, 'library')
  await a.locator('[data-game=hotel]').click()
  await a.locator('#name').fill('Mila')
  await press(a, 'avatar')
  await a.locator('[data-hat="3"]').click()
  await a.locator('[data-color="1"]').click()
  await a.getByText('Valider').click()
  await press(a, 'settings')
  await a.locator('#quality').selectOption('0')
  await a.getByText('Terminé').click()
  await press(a, 'create')
  await a.locator('.code').waitFor()
  const room = [...rooms.values()][0]
  assert.equal(room.all[0].public.hat, 3)
  await press(a, 'invite')
  const link = await a.evaluate(() => navigator.clipboard.readText())
  assert.equal(new URL(link).searchParams.get('salon'), room.code)
  const [b, c] = await Promise.all([open('Jules', link), open('Luna')])
  assert.equal(await b.locator('#code').inputValue(), room.code)
  await c.locator('#code').fill(room.code.toLowerCase())
  await Promise.all([press(b, 'join'), press(c, 'join')])
  await b.locator('.roster').waitFor()
  await c.locator('.roster').waitFor()
  await a.locator('[data-option="minutes"]').selectOption('3')
  await until(() => room.settings.minutes === 3, 'réglages')
  await b.reload()
  await b.locator('.roster').waitFor()
  assert.equal(room.all.length, 3)
  console.log('Salon et invitation, personnalisation, réglages et reconnexion OK')
  await Promise.all([press(b, 'ready'), press(c, 'ready')])
  await a.locator('[data-do=start]:enabled').waitFor()
  await shot(a, 'lobby')
  await press(a, 'start')
  const pages = [a, b, c],
    people = pages.map((_, i) => room.all.find((v) => v.public.name === ['Mila', 'Jules', 'Luna'][i])!)
  await Promise.all(
    pages.map(async (p, i) => {
      await p.locator('#role').waitFor()
      assert.ok((await p.locator('#role').textContent())!.includes(roles[people[i].secret.role]))
    }),
  )
  await b.waitForTimeout(500)
  await shot(b, 'intro')
  await b.locator('#intro').waitFor({ state: 'hidden' })
  await b.waitForTimeout(1200)
  await shot(b, 'scene')
  console.log('Vue 3D et rôles individuels OK')
  // Zone commune dégagée, positionnement déterministe limité au serveur de test.
  const shadow = people.findIndex((v) => v.secret.role === 'shadow'),
    sleuth = people.findIndex((v) => v.secret.role === 'sleuth'),
    guest = people.findIndex((v) => v.secret.role === 'guest')
  const det = pages[sleuth],
    inn = pages[guest]
  for (const [idx, x, z] of [
    [sleuth, 1.8, 4],
    [shadow, 1.8, 2.1],
    [guest, -1.8, 3],
  ])
    Object.assign(people[idx].actor, { x, z })
  await inn.waitForTimeout(600)
  const prev = { ...people[guest].actor }
  await inn.keyboard.down('w')
  await until(() => distance(prev, people[guest].actor) > 0.1, 'déplacement')
  await inn.keyboard.up('w')
  await inn.keyboard.press('m')
  await inn.locator('#floorplan').waitFor()
  await shot(inn, 'map')
  await inn.keyboard.press('m')
  await inn.keyboard.down('c')
  await until(() => !!people[guest].actor.crouch, 'accroupissement')
  await inn.keyboard.up('c')
  await until(() => !people[guest].actor.crouch, 'debout')
  await inn.keyboard.press('Space')
  await until(() => people[guest].actor.y > 0.1, 'saut')
  await until(() => people[guest].actor.y === 0, 'atterrissage')
  // Un témoin éliminé doit pouvoir suivre un vivant mais ne plus interagir.
  const killerPage = pages[shadow],
    killer = people[shadow]
  const victim = people[guest]
  Object.assign(killer.actor, { x: 2, z: 2 })
  Object.assign(victim.actor, {
    x: 2 - Math.sin(killer.actor.yaw) * 1.25,
    z: 2 - Math.cos(killer.actor.yaw) * 1.25,
  })
  Object.assign(people[sleuth].actor, { x: -2, z: 4 })
  await killerPage.keyboard.press('f')
  await until(() => killer.actor.held === 'orb', 'orbe')
  await killerPage.bringToFront()
  await killerPage.locator('#capture').click()
  await killerPage.waitForFunction(() => !!document.pointerLockElement)
  // Viser dans le sens initial, sans déplacer le pointeur verrouillé.
  await killerPage.mouse.down()
  await killerPage.mouse.up()
  await inn.locator('#spectate').waitFor({ timeout: 5000 })
  await killerPage.evaluate(() => document.exitPointerLock())
  const followed = await inn.locator('#spectate').innerText()
  await inn.keyboard.press('Space')
  await inn.waitForFunction((old) => document.querySelector('#spectate')?.textContent !== old, followed)
  const frozen = victim.actor.seq
  await inn.keyboard.press('e')
  await inn.keyboard.press('f')
  await inn.keyboard.press('w')
  await inn.waitForTimeout(140)
  assert.equal(victim.actor.seq, frozen)
  await shot(inn, 'spectator')
  Object.assign(killer.actor, { x: 1.8, z: 2.1 })
  Object.assign(people[sleuth].actor, { x: 1.8, z: 4 })
  await det.waitForTimeout(300)
  console.log('Plan, accroupissement, saut, orbe et spectateur OK')
  await det.keyboard.press('f')
  await until(() => people[sleuth].actor.held === 'wand', 'sceptre')
  await det.bringToFront()
  await det.locator('#capture').click()
  await det.waitForFunction(() => !!document.pointerLockElement)
  // Orienter le regard avec le mouvement de souris du navigateur.
  const before = people[sleuth].actor.yaw
  await det.mouse.move(550, 360)
  await det.waitForTimeout(250)
  const { yaw, pitch } = people[sleuth].actor
  await det.mouse.move(550 + Math.round(yaw / 0.0023), 360 + Math.round(pitch / 0.0023))
  await det.waitForTimeout(300)
  console.log('Rotation', before, people[sleuth].actor.yaw)
  await shot(det, 'detective')
  const body = people[sleuth].actor
  assert.ok(Math.abs(body.yaw) < 0.06 && Math.abs(body.pitch) < 0.06)
  await det.mouse.down()
  await det.mouse.up()
  await a.locator('.results').waitFor({ timeout: 8000 })
  await a.waitForTimeout(450)
  await shot(a, 'results')
  assert.equal(room.result?.winner, 'guests')
  assert.equal(people[sleuth].public.points, 47)
  await press(a, 'return')
  await a.locator('.roster').waitFor()
  await press(a, 'ranking')
  await a.locator('.scoreTable').waitFor()
  await press(a, 'reset')
  await press(a, 'ok-reset')
  await until(() => people[sleuth].public.points === 0, 'scores')
  await press(a, 'leave')
  await press(a, 'ok-leave')
  await a.locator('#name').waitFor()
  await until(() => room.host !== people[0].public.id, 'hôte')
  assert.equal(room.players.size, 2)
  assert.deepEqual(errors, [])
  console.log('Déplacement, action, résultat, scores, retour et départ de l’hôte OK')
  const host = room.host === people[1].public.id ? b : c,
    guestPage = host === b ? c : b
  await press(host, 'nextGame')
  await host.locator('.sides').waitFor()
  await press(host, 'side0')
  await press(guestPage, 'side1')
  await host.locator('[data-size]').selectOption('0')
  await until(() => room.size === 0, 'taille')
  await press(guestPage, 'ready')
  await press(host, 'start')
  await host.locator('.pitch').waitFor()
  await until(() => room.phase === 'play', 'match')
  const match = room.match!
  const shooter = match.runners.find((p) => p.side === 0)!
  await host.keyboard.down('d')
  await until(() => shooter.x > match.pitch.w * 0.31, 'course')
  await host.keyboard.up('d')
  await host.waitForTimeout(500)
  await shot(host, 'football')
  shooter.x = match.pitch.w - 120
  shooter.y = match.pitch.h / 2
  match.ball.x = shooter.x + 48
  match.ball.y = shooter.y
  await host.keyboard.press('Space')
  await until(() => match.score[0] === 1, 'but')
  await until(() => match.restart === 0, 'remise en jeu')
  room.until = 0
  await guestPage.locator('.results').waitFor()
  assert.equal(room.all.find((p) => p.public.side === 0)?.public.points, 33)
  assert.deepEqual(errors, [])
  console.log('Foot Fantôme, équipes, course, tir, but, remise en jeu et classement OK')
  await press(host, 'return')
  await press(host, 'nextGame')
  await host.locator('[data-option=contacts]').selectOption('1')
  await until(() => room.settings.contacts === 1, 'collisions')
  await press(guestPage, 'ready')
  await press(host, 'start')
  await host.locator('#golfHint').waitFor()
  const course = room.activity as Golf
  const cv = host.locator('.pitch canvas')
  const bounds = (await cv.boundingBox())!
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2
  await host.mouse.move(x, y)
  await host.mouse.down()
  await host.mouse.move(x + 110, y + 44, { steps: 5 })
  await host.waitForTimeout(100)
  await shot(host, 'golf')
  await host.mouse.up()
  await until(() => course.balls.some((b) => b.shots > 0 && b.vx > 0), 'tir golf')
  for (let n = 0; n < 3; n++) {
    for (const b of course.balls) {
      b.done = true
      b.sunk = true
      b.shots = 2
    }
    await until(() => course.pause, 'pause golf')
    course.until = 0
    await until(() => course.hole > n || room.phase === 'results', 'étape suivante')
  }
  await guestPage.locator('.results').waitFor()
  assert.equal(room.all.find((p) => p.public.side === 0)?.public.points, 63)
  console.log('Golf, réglages, geste de visée et enchaînement des parcours OK')
  await press(host, 'return')
  await press(host, 'nextGame')
  await guestPage.locator('[data-option=seconds]').waitFor()
  await press(guestPage, 'ready')
  await press(host, 'start')
  await host.locator('.answers input').first().waitFor()
  const letter = (await host.locator('#letter').innerText()).slice(-1)
  await host
    .locator('.answers input')
    .first()
    .fill(letter + 'ana')
  await host.locator('#done').click()
  await guestPage
    .locator('.answers input')
    .last()
    .fill(letter + 'oko')
  await guestPage.locator('#done').click()
  await host.locator('[data-v="1"]').first().click()
  await host.locator('.voted').waitFor()
  await shot(host, 'bac')
  for (let n = 0; n < 2; n++) {
    await Promise.all([host, guestPage].map((p) => p.locator('#done').click()))
  }
  await host.locator('.results').waitFor()
  assert.equal(room.result?.rows[0].earned, 10)
  console.log('Petit Bac, saisie, votes et résultats OK')
  await press(host, 'return')
  await press(host, 'nextGame')
  await guestPage.locator('.thumbnail.sketch').waitFor()
  await press(guestPage, 'ready')
  await press(host, 'start')
  for (let n = 0; n < 2; n++) {
    const artist = room.all[n].public.id === room.host ? host : guestPage
    const spectator = artist === host ? guestPage : host
    const choice = artist.locator('[data-choice]').first()
    await choice.waitFor()
    const word = (await choice.innerText()).trim()
    assert.equal(await spectator.locator('[data-choice]').count(), 0)
    await choice.click()
    await artist.locator('[data-ink="1"]').click()
    const box = (await artist.locator('canvas').boundingBox())!
    const drag = async () => {
      await artist.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4)
      await artist.mouse.down()
      await artist.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.4, { steps: 10 })
      await artist.mouse.up()
    }
    const pixel = () =>
      spectator
        .locator('canvas')
        .evaluate((canvas) =>
          Array.from((canvas as HTMLCanvasElement).getContext('2d')!.getImageData(350, 192, 1, 1).data),
        )
    await drag()
    await spectator.waitForTimeout(300)
    assert.equal((await pixel())[0], 229)
    await artist.locator('[data-ink="10"]').click()
    await drag()
    await spectator.waitForTimeout(300)
    assert.equal((await pixel())[0], 255)
    await artist.locator('[data-action=undo]').click()
    await spectator.waitForTimeout(300)
    assert.equal((await pixel())[0], 229)
    await shot(artist, 'sketch')
    await artist.locator('[data-action=clear]').click()
    await spectator.waitForTimeout(300)
    assert.equal((await pixel())[3], 0)
    await spectator.locator('#guess').fill(word)
    await spectator.locator('#guess').press('Enter')
    await artist.locator('#choices h2').filter({ hasText: 'Le mot était' }).waitFor()
  }
  await host.locator('.results').waitFor()
  assert.ok(room.result?.rows.every((r) => r.earned > 15))
  assert.deepEqual(errors, [])
  console.log('Dessin, palette, gomme, annulation, effacement, rotation et gains OK')
} finally {
  await browser.close()
  await io.close()
}
