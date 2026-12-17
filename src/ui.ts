import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CirclePlus,
  Clock3,
  Copy,
  Crown,
  Dices,
  DoorOpen,
  Eye,
  Gamepad2,
  Gem,
  Ghost,
  KeyRound,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  Play,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  UsersRound,
  Volume2,
  VolumeX,
  WandSparkles,
  X,
  Zap,
  MapPin,
  HatGlasses,
  ShieldCheck,
  Keyboard,
  ScrollText,
  UserRoundMinus,
  RotateCcw,
  LockKeyhole,
} from 'lucide'
import { colors, hats } from '../shared/types'
import type { Profile } from '../shared/types'
const icons = {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CirclePlus,
  Clock3,
  Copy,
  Crown,
  Dices,
  DoorOpen,
  Eye,
  Gamepad2,
  Gem,
  Ghost,
  KeyRound,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  Play,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  UsersRound,
  Volume2,
  VolumeX,
  WandSparkles,
  X,
  Zap,
  MapPin,
  HatGlasses,
  ShieldCheck,
  Keyboard,
  ScrollText,
  UserRoundMinus,
  RotateCcw,
  LockKeyhole,
}
export type Icon = keyof typeof icons
export const icon = (name: Icon, n = 20) =>
  '<svg width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[name]
    .map(
      ([tag, props]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(props)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('') +
  '</svg>'
export const button = (act: string, i: Icon, label: string, extra = '') =>
  `<button type="button" class="icon ${extra}" title="${label}" aria-label="${label}" data-do="${act}">${icon(i)}</button>`
export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const escapeText = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function avatar(p: Pick<Profile, 'hat' | 'color'>, size = 54) {
  const gear = [
    '',
    '<g transform="rotate(10 62 25)"><path fill="#292045" d="M42 25 39 5Q58 0 78 5L76 25Z"/><path fill="#c384ff" d="M42 18H76V24H42Z"/><rect x="33" y="23" width="52" height="7" rx="4" fill="#534573"/></g>',
    '<g transform="rotate(12 60 20)" fill="#ffcc47"><path d="M40 11 51 18 60 5 69 18 81 10 76 32H45Z"/><path stroke="#fff1a7" d="M48 26H73"/><path fill="#ff6786" d="M60 16l4 4-4 4-4-4Z"/></g>',
    '<path d="M28 44 26 12Q26 8 31 11L52 26M68 26 89 11Q94 8 94 13L92 44" fill="currentColor"/><path stroke="none" fill="#ff98b3" d="M32 32V18L44 26M76 26 88 18 87 32"/>',
    '<ellipse cx="60" cy="12" rx="26" ry="7" fill="none" stroke="#ffe589" stroke-width="6"/>',
    '<g fill="#e65577" transform="rotate(-13 55 18)"><path d="M58 14V6H63V14"/><ellipse cx="60" cy="22" rx="31" ry="12"/><path fill="#a83363" d="M36 28H84V34H36Z"/></g>',
  ]
  return `<svg class="avatar" width="${size}" height="${size}" style="color:${colors[p.color]}" viewBox="0 0 120 120" aria-label="${hats[p.hat]}"><g stroke="#19112f" stroke-linejoin="round" stroke-width="3.6"><path fill="currentColor" d="M20 92V62a40 40 0 0 1 80 0v16q0 12 9 16c-2 9-12 15-21 10l-9-5-11 8q-8 5-16-1l-10-8-12 7q-14 5-10-13"/><path stroke="none" fill="#381c7733" d="M24 97Q92 94 96 53L99 80Q100 91 106 94Q101 108 79 96L61 107 42 95Z"/><path stroke="#ffffff85" stroke-width="6" stroke-linecap="round" fill="none" d="M32 46Q39 34 51 32"/><g fill="#1d1434" stroke="none"><rect x="37" y="53" width="10" height="19" rx="5"/><rect x="71" y="53" width="10" height="19" rx="5"/><path d="M50 74h18a9 9 0 0 1-18 0"/></g><path stroke="none" fill="#ff779b" d="M53 80q6-6 12 0-5 6-12 0"/><g fill="#ff84a9" stroke="none"><ellipse cx="33" cy="73" rx="6" ry="3"/><ellipse cx="85" cy="73" rx="6" ry="3"/></g>${gear[p.hat]}</g></svg>`
}
export function sky() {
  let seed = 127
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let stars = ''
  for (let i = 0; i < 155; i++) {
    const r = rand()
    stars += `<i class="${i % 7 === 0 ? 'twinkle' : ''}" style="left:${rand() * 100}%;top:${rand() * 96}%;width:${i % 7 === 0 ? 6 + r * 12 : 1 + r * 2.7}px;opacity:${0.15 + r * 0.54};animation-delay:-${rand() * 4}s"></i>`
  }
  const trees = (n: number) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<path transform="translate(${(i * 1660) / n - 25} 264) scale(${0.18 + rand() * 0.65 + Math.abs(i / n - 0.5) * 0.8})" d="M0 -155 -24 -94 -12 -98 -37 -55 -21 -62 -48 -11 -7 -20 -6 0 6 0 7 -20 48 -11 21 -62 37 -55 12 -98 24 -94Z"/>`,
    ).join('')
  el('sky').innerHTML =
    stars +
    `<svg viewBox="0 0 1600 260" preserveAspectRatio="none"><path fill="#281e4e" d="M0 49 221 159 340 78 590 184 990 166 1300 109 1400 124 1600 8V260H0Z"/><g fill="#211940">${trees(80)}</g><g fill="#130f2b" transform="translate(0 41)">${trees(55)}</g></svg>`
}
let timer = 0
export function toast(msg: string) {
  const t = el('toast')
  t.textContent = msg
  t.classList.add('show')
  clearTimeout(timer)
  timer = window.setTimeout(() => t.classList.remove('show'), 3700)
}
export const format = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
