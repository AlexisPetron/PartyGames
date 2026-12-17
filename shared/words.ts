export const categories = [
  'Prénom',
  'Pays ou ville',
  'Animal',
  'Métier',
  'Objet',
  'Film ou série',
  'Jeu vidéo',
  'Nourriture',
]
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toUpperCase()
    .replace(/[-’' ]+/g, ' ')
export type Sheet = {
  id: string
  total: number
  done: boolean
  answers?: string[]
  points?: number[]
  votes?: number[]
}
export type BacFrame = {
  stage: 'write' | 'vote' | 'score'
  letter: string
  round: number
  remaining: number
  rows: Sheet[]
}
