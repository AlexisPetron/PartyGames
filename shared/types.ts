import type { Body, Point } from './hotel.ts'
export const modes = ['hotel', 'football', 'golf', 'bac', 'sketch'] as const
export type Mode = (typeof modes)[number]
export function isMode(v: unknown): v is Mode {
  return modes.some((m) => m === v)
}
export const colors = [
  '#68f3cf',
  '#b998ff',
  '#ff8eb6',
  '#ffce62',
  '#7fcaff',
  '#ff8566',
  '#eae8ff',
  '#bced71',
]
export const hats = ['Aucun', 'Haut-de-forme', 'Couronne', 'Oreilles', 'Auréole', 'Béret']
export const capacity = 12
export const roles = { shadow: 'Meurtrier', sleuth: 'Détective', guest: 'Innocent' }
export type Role = keyof typeof roles
export type Phase = 'lobby' | 'intro' | 'play' | 'results'
export type Profile = { name: string; color: number; hat: number }
export type Participant = Profile & {
  id: string
  side: 0 | 1
  ready: boolean
  online: boolean
  points: number
  wins: number
  games: number
}
export type Tool = 'orb' | 'wand' | ''
export type Actor = Body & { id: string; alive: boolean; held: Tool }
export type Item = Point & { kind: 'clue' | 'wand'; id: number }
export type Frame = { actors: Actor[]; items: Item[]; remaining: number }
export const options = {
  minutes: [3, 4, 5, 6],
  rounds: [1, 2, 3, 4, 5],
  shadows: [1, 2],
  clues: [1, 0],
  speed: [4, 5],
  limit: [5, 8, 12],
  contacts: [1, 0],
  seconds: [60, 90, 120],
}
export type Settings = Record<keyof typeof options, number>
export type Result = {
  winner: 'shadow' | 'guests' | Mode
  reason: string
  rows: (Profile & { id: string; role: Role; label?: string; earned: number; won: boolean })[]
}
export type State = {
  mode: Mode
  size: number
  code: string
  host: string
  people: Participant[]
  phase: Phase
  round: number
  settings: Settings
  result?: Result
  remaining: number
}
export type Private = { role: Role; tool: Tool; clues: number; cooldown: number }
export type Effect = Point & { type: 'orb' | 'wand' | 'pickup' | 'out'; id: string }
export type Session = { code: string; token: string; id: string }
export type Reply = { error?: string; session?: Session }
