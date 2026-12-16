import { randomInt } from 'node:crypto'
import { normalize, categories } from '../shared/words.ts'
import type { BacFrame } from '../shared/words.ts'
import type { Activity, Outcome } from './activity.ts'
import { awards } from './activity.ts'
import type { Participant, Settings } from '../shared/types.ts'
type Entry = {
  id: string
  answers: string[]
  points: number[]
  total: number
  votes: Map<string, number[]>
  done: boolean
}
export class Bac implements Activity {
  people: Participant[]
  settings: Settings
  rows: Entry[]
  stage: BacFrame['stage'] = 'write'
  round = 0
  until = 0
  letter = ''
  pool = Array.from('ABCDEFGHILMNOPRSTV')
  stamp = new Map<string, number>()
  constructor(people: Participant[], settings: Settings) {
    this.people = people
    this.settings = settings
    this.rows = people.map(({ id }) => ({
      id,
      answers: [],
      points: [],
      total: 0,
      votes: new Map(),
      done: false,
    }))
    this.start()
  }
  start() {
    this.round++
    this.letter = this.pool.splice(randomInt(this.pool.length), 1)[0]
    this.stage = 'write'
    this.until = Date.now() + this.settings.seconds * 1000
    for (const row of this.rows) {
      row.answers = categories.map(() => '')
      row.points = []
      row.votes.clear()
      row.done = false
    }
  }
  remove(id: string) {
    this.people = this.people.filter((v) => v.id !== id)
    this.rows = this.rows.filter((v) => v.id !== id)
    for (const row of this.rows) row.votes.delete(id)
  }
  input(id: string, data: any) {
    const row = this.rows.find((v) => v.id === id)
    if (
      !row ||
      row.done ||
      Date.now() >= this.until ||
      data?.stage !== this.stage ||
      data?.round !== this.round
    )
      return
    if (this.stage === 'write') {
      if (
        !Array.isArray(data.answers) ||
        data.answers.length !== categories.length ||
        !data.answers.every((v: unknown) => typeof v === 'string' && v.length <= 48)
      )
        return
      row.answers = data.answers.slice()
    } else if (this.stage === 'vote') {
      const target = this.rows.find((v) => v.id === data.target && v !== row)
      if (
        target &&
        Number.isInteger(data.category) &&
        categories[data.category] &&
        [-1, 0, 1].includes(data.value)
      ) {
        const votes = target.votes.get(id) || categories.map(() => 0)
        votes[data.category] = data.value
        target.votes.set(id, votes)
      }
    }
    if (data.done === true) row.done = true
    this.stamp.clear()
  }
  step(now: number): Outcome | undefined {
    if (now < this.until && !this.rows.every((r) => r.done)) return
    if (this.stage === 'write') {
      this.stage = 'vote'
      this.until = now + Math.max(45, this.rows.length * 9) * 1000
      for (const r of this.rows) r.done = false
    } else if (this.stage === 'vote') {
      this.stage = 'score'
      this.until = now + 12000
      const accepted = this.rows.map((r) =>
        r.answers.map((a, i) => {
          const text = normalize(a)
          const total = [...r.votes.values()].reduce((sum, v) => sum + v[i], 0)
          return text.startsWith(this.letter) && total >= 0 ? text : ''
        }),
      )
      this.rows.forEach((r, j) => {
        r.done = false
        r.points = accepted[j].map((v, i) =>
          !v ? 0 : accepted.some((other, k) => k !== j && other[i] === v) ? 5 : 10,
        )
        r.total += r.points.reduce((sum, n) => sum + n, 0)
      })
    } else if (this.round === this.settings.rounds) {
      const result = awards(this.people, (id) => this.rows.find((r) => r.id === id)!.total)
      for (const a of result) {
        a.earned = Number(a.label)
        a.label += ' pts'
      }
      return { awards: result, reason: 'Le meilleur total des manches remporte le Petit Bac.' }
    } else this.start()
    this.stamp.clear()
  }
  frame(id: string, full: boolean): BacFrame | undefined {
    const now = Date.now()
    if (!full && now - (this.stamp.get(id) || 0) < 500) return
    this.stamp.set(id, now)
    const rows = this.rows.map((r) => ({
      id: r.id,
      total: r.total,
      done: r.done,
      answers: r.id === id || this.stage !== 'write' ? r.answers : undefined,
      points: this.stage === 'score' ? r.points : undefined,
      votes: this.stage === 'vote' ? r.votes.get(id) : undefined,
    }))
    return {
      stage: this.stage,
      round: this.round,
      letter: this.letter,
      remaining: Math.max(0, this.until - now),
      rows,
    }
  }
}
