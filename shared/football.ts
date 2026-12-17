export type Side = 0 | 1
export const teams = ['Menthe', 'Framboise']
export const kits = ['#5affd4', '#ff789a']
export const sizes = ['Petit', 'Moyen', 'Grand']
export const field = (size: number) => ({
  w: [840, 1080, 1320][size],
  h: [490, 620, 740][size],
  goal: [168, 198, 235][size],
})
export const playerRadius = 23,
  ballRadius = 13
export type Vector = { x: number; y: number }
export type Disk = Vector & { vx: number; vy: number }
export type Runner = Disk & { id: string; side: Side; angle: number; goals: number }
export type FootballFrame = {
  runners: Runner[]
  ball: Disk
  score: number[]
  pause: number
  remaining: number
  scorer: string
}
