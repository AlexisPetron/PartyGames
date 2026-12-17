import { colors, hats } from '../shared/types'
import type { Profile } from '../shared/types'
function stored(key: string) {
  try {
    return JSON.parse(localStorage.getItem('club-' + key) || '{}') || {}
  } catch {
    return {}
  }
}
export const profile: Profile = { name: '', color: 0, hat: 2, ...stored('profile') }
export const prefs = { volume: 45, mute: false, sensitivity: 50, quality: 1, ...stored('prefs') }
if (typeof profile.name !== 'string') profile.name = ''
if (!Number.isInteger(profile.hat) || !hats[profile.hat]) profile.hat = 2
if (!Number.isInteger(profile.color) || !colors[profile.color]) profile.color = 0
for (const k of ['volume', 'sensitivity', 'quality'] as const) {
  if (!Number.isInteger(prefs[k]) || prefs[k] < 0 || prefs[k] > (k === 'quality' ? 2 : 100))
    prefs[k] = k === 'quality' ? 1 : 50
}
export function save() {
  try {
    localStorage.setItem('club-profile', JSON.stringify(profile))
    localStorage.setItem('club-prefs', JSON.stringify(prefs))
  } catch {
    /* Le stockage peut être désactivé en navigation privée. */
  }
}
let audio: AudioContext | undefined
export function tone(hz = 480, length = 0.08, end = 620, volume = 1) {
  if (prefs.mute || !prefs.volume || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
  const a = audio,
    o = a.createOscillator(),
    g = a.createGain(),
    now = a.currentTime
  o.type = 'sine'
  o.frequency.setValueAtTime(hz, now)
  o.frequency.exponentialRampToValueAtTime(end, now + length)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(0.002 * volume * prefs.volume, now + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, now + length)
  o.connect(g)
  g.connect(a.destination)
  o.start()
  o.stop(now + length)
}
