import '@fontsource/lilita-one/latin.css'
import '@fontsource-variable/nunito'
import './style.css'
import { io } from 'socket.io-client'
import { colors } from '../shared/types'
import type { State, Reply, Session, Private, Frame, Effect } from '../shared/types'
import { el, sky, icon, button, toast, avatar } from './ui'
import { library, home, lobby, results, help, settings, rules, customize, ranking } from './views'
import { prefs, profile, save, tone } from './preferences'
import { expand } from '../shared/transport'
import { Stadium } from './football'
import type { Mode } from '../shared/types'
import { modes } from '../shared/types'
import { GolfView } from './golf'
import { SketchView } from './sketch'
import { BacView } from './bac'
import { footRules, golfRules, bacRules, sketchRules } from './views'
import type { Game } from './game'

const socket = io(import.meta.env.VITE_SERVER_URL || undefined, {
  autoConnect: false,
  timeout: 14000,
  reconnectionDelayMax: 5000,
})
const modal = el<HTMLDialogElement>('modal')
const app = el('app')
const url = new URL(location.href)
let invite = (url.searchParams.get('salon') || '').slice(0, 6).toUpperCase()
let session: Session | undefined
try {
  session = JSON.parse(sessionStorage.getItem('club') || 'null') || undefined
} catch {}
function remember(s?: Session) {
  session = s
  try {
    if (s) sessionStorage.setItem('club', JSON.stringify(s))
    else sessionStorage.removeItem('club')
  } catch {}
}
if (invite && session?.code !== invite) session = undefined
let state: State | undefined,
  game: Game | undefined,
  secret: Private | undefined,
  frame: Frame | undefined
let activity: SketchView | GolfView | BacView | undefined
let mode: Mode = modes.find((m) => m === url.searchParams.get('jeu')) || 'hotel',
  stadium: Stadium | undefined
let deadline = 0,
  dialog = '',
  busy = false,
  target = ''
sky()
el('library').innerHTML = icon('Gamepad2', 22) + '<span>Les jeux</span>'
const allRules = {
  hotel: rules,
  football: footRules,
  golf: golfRules,
  bac: bacRules,
  sketch: sketchRules,
}
el('bottom').innerHTML = icon('LockKeyhole', 16) + ' Salons privés · Sans compte'
el('help').innerHTML = icon('CircleHelp', 17) + ' Comment jouer ?'
el('settings').innerHTML = icon('Settings', 22)
function sound() {
  el('sound').innerHTML = icon(prefs.mute || !prefs.volume ? 'VolumeX' : 'Volume2', 22)
  el('sound').title = prefs.mute ? 'Activer le son' : 'Couper le son'
}
sound()
function show(name: string, content: string) {
  if (document.pointerLockElement) document.exitPointerLock()
  dialog = name
  modal.innerHTML = button('close', 'X', 'Fermer', 'close') + content
  if (!modal.open) modal.showModal()
}
modal.addEventListener('click', (e) => {
  if (
    e.target === modal &&
    ((e as MouseEvent).offsetX < 0 ||
      (e as MouseEvent).offsetY < 0 ||
      (e as MouseEvent).offsetX > modal.offsetWidth ||
      (e as MouseEvent).offsetY > modal.offsetHeight)
  )
    modal.close()
})
function reset() {
  remember()
  state = undefined
  url.searchParams.delete('jeu')
  url.searchParams.delete('salon')
  history.replaceState(null, '', url)
  invite = ''
  render()
}
function render() {
  const s = state,
    id = session?.id
  el('library').hidden = !!s && s.phase !== 'lobby'
  if (s && id && ['intro', 'play'].includes(s.phase)) {
    modal.close()
    el('shell').hidden = true
    el('game').hidden = false
    if (s.mode !== 'hotel' && s.mode !== 'football') {
      const View = s.mode === 'sketch' ? SketchView : s.mode === 'bac' ? BacView : GolfView
      if (activity) activity.state = s
      else
        activity = new View(s, id, (data) => {
          if (socket.connected) socket.emit('activity', data)
        })
      return
    }
    if (s.mode === 'football') {
      if (stadium) stadium.state = s
      else
        stadium = new Stadium(s, id, (name, data) => {
          if (socket.connected) socket.emit(name, data)
        })
      return
    }
    if (game) {
      game.update(s)
      return
    }
    app.innerHTML = ''
    void import('./game')
      .then(({ Game }) => {
        if (
          !state ||
          state.mode !== 'hotel' ||
          session?.id !== id ||
          !['intro', 'play'].includes(state.phase) ||
          game
        )
          return
        game = new Game(state, id, (name, data) => {
          if (socket.connected) socket.emit(name, data)
        })
        if (secret) game.privateUpdate(secret)
        if (frame) game.frame(frame)
      })
      .catch((e) => {
        console.error(e)
        el('game').innerHTML =
          '<div class="panel">La vue 3D nécessite WebGL 2. Vérifie ton accélération graphique. <button data-do="leave" class="cta">Quitter</button></div>'
      })
    return
  }
  activity?.dispose()
  activity = undefined
  stadium?.dispose()
  stadium = undefined
  game?.dispose()
  game = undefined
  frame = undefined
  secret = undefined
  el('shell').hidden = false
  el('game').hidden = true
  if (s && id) {
    const scroll = app.querySelector('.people')?.scrollTop || 0
    app.innerHTML = s.phase === 'lobby' ? lobby(s, id) : results(s, id)
    const people = app.querySelector('.people')
    if (people) people.scrollTop = scroll
    if (dialog === 'ranking' && modal.open) show('ranking', ranking(s, id))
    countdown()
  } else {
    modal.close()
    app.innerHTML = home(invite, mode)
  }
}
function countdown() {
  if (el('count'))
    el('count').textContent = String(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
}
setInterval(countdown, 200)
async function command(cmd: string, data?: unknown) {
  if (!socket.connected) {
    toast('Connexion au serveur en cours…')
    return
  }
  if (busy) return
  busy = true
  try {
    const reply: Reply = await socket.timeout(7000).emitWithAck('command', { cmd, data })
    if (reply.error) {
      if (cmd === 'resume') reset()
      if (cmd === 'settings') render()
      toast(reply.error)
      return
    }
    if (reply.session) {
      remember(reply.session)
      invite = ''
      url.searchParams.delete('jeu')
      url.searchParams.delete('salon')
      history.replaceState(null, '', url)
      if (state) render()
    }
    if (cmd === 'leave') reset()
  } catch {
    toast('Connexion interrompue. Nouvelle tentative…')
    if (socket.connected) socket.disconnect().connect()
  } finally {
    busy = false
  }
}
function connection(online: boolean) {
  el('status').classList.toggle('online', online)
  el('status').textContent = online ? 'En ligne' : 'Connexion…'
  document.body.classList.toggle('offline', !online && !!session)
}
socket.on('connect', () => {
  connection(true)
  if (session) {
    busy = false
    void command('resume', session)
  }
})
socket.on('disconnect', () => connection(false))
socket.on('connect_error', () => {
  connection(false)
  if (!session) el('status').textContent = 'Réveil du serveur…'
})
socket.on('state', (s: State) => {
  if (state?.phase !== s.phase) {
    modal.close()
    tone(s.phase === 'results' ? 700 : 380, 0.2, 710)
  }
  state = s
  mode = s.mode
  deadline = Date.now() + s.remaining
  render()
})
socket.on('private', (p: Private) => {
  secret = p
  game?.privateUpdate(p)
})
socket.on('activity', (f) => activity?.frame(f))
socket.on('football', (f) => stadium?.frame(f))
socket.on('frame', (f: Frame) => {
  frame = f
  game?.frame(f)
})
socket.on('motion', (packet) => {
  if (frame) {
    frame = expand(frame, packet)
    game?.frame(frame)
  }
})
socket.on('effect', (e: Effect) => game?.effect(e))
socket.on('notice', toast)
socket.on('kicked', () => {
  reset()
  toast('L’hôte t’a exclu du salon.')
})
render()
socket.connect()

function updateAvatar() {
  save()
  el('avatar').innerHTML = avatar(profile, 112)
  if (modal.open) show('avatar', customize())
}
function confirmAction(cmd: string, message: string) {
  show(
    'confirm',
    `<h2>Confirmation</h2><p>${message}</p><div class="row"><button class="rules" data-do="close">Annuler</button><button class="cta" data-do="ok-${cmd}">Confirmer</button></div>`,
  )
}
async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast('Copié dans le presse-papiers !')
  } catch {
    show('copy', '<h2>Copie ce texte</h2><input readonly id="manual">')
    const input = el<HTMLInputElement>('manual')
    input.value = value
    input.select()
  }
}
document.addEventListener('click', async (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  const { do: act, color, hat } = b.dataset
  tone()
  if (color !== undefined) {
    profile.color = Number(color)
    updateAvatar()
    return
  }
  if (hat !== undefined) {
    profile.hat = Number(hat)
    updateAvatar()
    return
  }
  if (b.dataset.game) {
    const selected = modes.find((m) => m === b.dataset.game)!
    if (state && state.host !== session?.id) {
      show('rules', allRules[selected])
      return
    }
    modal.close()
    if (state) {
      if (selected !== state.mode) void command('mode', selected)
    } else {
      invite = el<HTMLInputElement>('code').value
      mode = selected
      render()
    }
    return
  }
  if (!act) return
  if (act.startsWith('ok-')) {
    modal.close()
    return void command(act.slice(3), target)
  }
  switch (act) {
    case 'close':
      modal.close()
      break
    case 'sound':
      prefs.mute = !!prefs.volume && !prefs.mute
      if (!prefs.mute && !prefs.volume) prefs.volume = 45
      sound()
      save()
      if (!prefs.mute) tone()
      break
    case 'full':
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        show('settings', settings())
      } catch {
        modal.close()
        toast('Plein écran indisponible sur ce navigateur.')
      }
      break
    case 'help':
      show(act, help)
      break
    case 'library':
      show(act, library(mode, !state || state.host === session?.id))
      break
    case 'rules':
      show(act, allRules[mode])
      break
    case 'previousGame':
    case 'nextGame': {
      const selected =
        modes[(modes.indexOf(mode) + modes.length + (act === 'nextGame' ? 1 : -1)) % modes.length]
      if (state) void command('mode', selected)
      else {
        invite = el<HTMLInputElement>('code').value
        mode = selected
        render()
      }
      break
    }
    case 'side0':
    case 'side1':
      void command('side', Number(act.at(-1)))
      break
    case 'shuffle':
      void command(act)
      break
    case 'settings':
      show(act, settings())
      break
    case 'prev':
    case 'next':
      profile.color = (profile.color + colors.length + (act === 'prev' ? -1 : 1)) % colors.length
      updateAvatar()
      break
    case 'avatar':
      show(act, customize())
      break
    case 'dice': {
      const choose = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)]
      profile.name =
        choose([
          'Boo',
          'Lune',
          'Sushi',
          'Pépito',
          'Nox',
          'Plume',
          'Kiwi',
          'Cookie',
          'Zig',
          'Nova',
          'Mocha',
          'Brume',
        ]) +
        choose([
          'Cosmique',
          'Disco',
          'Malin',
          'Magique',
          'Turbo',
          'Lunaire',
          'Givré',
          'Minuit',
          'Funky',
          'Pistache',
        ])
      el<HTMLInputElement>('name').value = profile.name
      save()
      break
    }
    case 'create':
    case 'join': {
      const name = el<HTMLInputElement>('name'),
        code = el<HTMLInputElement>('code')
      profile.name = name.value.trim()
      save()
      if (!profile.name) {
        name.focus()
        toast('Choisis un pseudo pour jouer.')
        return
      }
      if (act === 'join' && code.value.length !== 6) {
        code.focus()
        toast('Entre les 6 caractères du code.')
        return
      }
      void command(act, { ...profile, mode, code: code.value.toUpperCase() })
      break
    }
    case 'copy':
      if (state) void copy(state.code)
      break
    case 'invite':
      if (state) {
        const link = new URL(location.href)
        link.searchParams.set('salon', state.code)
        link.searchParams.set('jeu', state.mode)
        void copy(link.href)
      }
      break
    case 'ranking':
      if (state && session) show(act, ranking(state, session.id))
      break
    case 'leave':
      confirmAction(act, 'Quitter ce salon et perdre ton classement ?')
      break
    case 'reset':
      confirmAction(act, 'Remettre tous les scores du salon à zéro ?')
      break
    case 'transfer':
    case 'kick': {
      target = b.parentElement!.dataset.target!
      const person = state?.people.find((p) => p.id === target)
      confirmAction(
        act,
        act === 'kick'
          ? 'Exclure ' + person?.name + ' du salon ?'
          : 'Donner le rôle d’hôte à ' + person?.name + ' ?',
      )
      break
    }
    case 'start':
    case 'ready':
    case 'return':
      void command(act)
      break
  }
})
document.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement
  if (t.id === 'code') t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (t.id === 'name') {
    profile.name = t.value
    save()
  }
  if (t.id === 'audio') prefs.mute = !t.checked
  if (t.id === 'volume' || t.id === 'sensitivity' || t.id === 'quality') prefs[t.id] = Number(t.value)
  if (modal.open) {
    sound()
    save()
    game?.resize()
  }
})
document.addEventListener('change', (e) => {
  const t = e.target as HTMLSelectElement
  if (t.hasAttribute('data-size') && state) void command('size', Number(t.value))
  if (t.dataset.option && state)
    void command('settings', { ...state.settings, [t.dataset.option]: Number(t.value) })
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !state && !modal.open && (e.target as HTMLElement).matches('input'))
    el<HTMLInputElement>('code').value || el('code') === e.target
      ? void commandClick('join')
      : void commandClick('create')
})
function commandClick(name: string) {
  document.querySelector<HTMLButtonElement>('[data-do="' + name + '"]')?.click()
}
