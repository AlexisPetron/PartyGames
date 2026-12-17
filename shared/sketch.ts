export const inks = [
  '#201834',
  '#e53965',
  '#ff892e',
  '#ffd132',
  '#53b96c',
  '#17b9ab',
  '#2488ee',
  '#914ae5',
  '#ec7ec2',
  '#93522d',
  '#ffffff',
]
export const thickness = [4, 9, 16, 30]
export type Stroke = { points: number[]; ink: number; width: number; begin: boolean }
export type SketchFrame = {
  stage: 'choose' | 'paint' | 'recap'
  turn: number
  round: number
  drawer: string
  remaining: number
  choices?: string[]
  word?: string
  hint: string
  guesses: { id: string; text: string }[]
  scores: { id: string; total: number; found: boolean }[]
  reset: boolean
  strokes: Stroke[]
}
