import type { Participant } from '../shared/types.ts'
export type Award = { id: string; earned: number; won: boolean; label: string }
export type Outcome = { reason: string; awards: Award[] }
export interface Activity {
  input(id: string, data: unknown): void
  step(now: number): Outcome | undefined
  frame(id: string, full: boolean): unknown
  remove(id: string): void
}
export function awards(people: Participant[], value: (id: string) => number, low = false) {
  const result = people.map((p) => ({ id: p.id, value: value(p.id) }))
  const numbers = result.map((r) => r.value)
  const best = low ? Math.min(...numbers) : Math.max(...numbers)
  return result.map(({ id, value }) => ({
    id,
    won: value === best,
    earned: value === best ? 30 : 5,
    label: String(value),
  }))
}
