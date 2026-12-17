export type Point = { x: number; z: number }
export type Body = Point & {
  y: number
  vy: number
  crouch?: boolean
  yaw: number
  pitch: number
  seq: number
}
export type Input = { seq: number; keys: number; yaw: number; pitch: number }
export type Fixture = Point & {
  w: number
  d: number
  h: number
  kind: 'wall' | 'shelf' | 'sofa' | 'desk' | 'plant' | 'clock' | 'column'
}
export const fixtures: Fixture[] = []
function add(kind: Fixture['kind'], x: number, z: number, w: number, d: number, h = 4.5) {
  fixtures.push({ kind, x, z, w, d, h })
}
export const spawns: Point[] = []
export const gems: Point[] = []
for (const side of [-1, 1]) {
  add('wall', 0, side * 13.25, 33, 0.5)
  add('wall', side * 16.25, 0, 0.5, 26)
  // Deux ailes reliées à la galerie centrale par six portes.
  for (const [z, d] of [
    [-11.3, 3.4],
    [-4.25, 5.9],
    [4.25, 5.9],
    [11.3, 3.4],
  ]) {
    add('wall', side * 6, z, 0.35, d)
  }
  for (const end of [-1, 1]) {
    add('wall', side * 8.15, end * 4.4, 4.3, 0.35)
    add('wall', side * 14.35, end * 4.4, 3.3, 0.35)
    add('wall', side * 4.25, end * 5, 3.5, 0.35)
    add('shelf', side * 9.15, end * 9.5, 1, 4, 2.7)
    add('desk', side * 13.9, end * 8.5, 2.4, 1.3, 1.22)
    add('plant', side * 15.25, end * 12.2, 1.05, 1.05, 2.4)
    add('sofa', side * 4.9, end * 11.4, 1.2, 2.7, 1.23)
    add('column', side * 3.6, end * 2.7, 1, 1)
    spawns.push({ x: side * 12, z: end * 11.7 }, { x: side * 3, z: end * 7 })
    gems.push(
      { x: side * 7.6, z: end * 10.8 },
      { x: side * 14.5, z: end * 6.2 },
      { x: side * 3, z: end * 11.8 },
    )
  }
  add('sofa', side * 9.6, 0, 1.1, 3.9, 1.23)
  add('clock', side * 15.3, 0, 1, 1.35, 3.4)
  add('shelf', side * 14.3, -3.6, 2.6, 0.85, 2.7)
  add('plant', side * 5.2, -3.95, 0.85, 0.85, 2.3)
  add('desk', 0, side * 9.6, 3.8, 1.15, 1.25)
  spawns.push({ x: side * 13, z: 1.9 }, { x: side * 4, z: 0 })
  gems.push({ x: side * 12, z: 0 }, { x: side * 4.8, z: 3.85 }, { x: side * 1.6, z: side * 3.5 })
}
add('clock', 0, 0, 2.1, 2.1, 3.6)
export const radius = 0.39,
  tick = 1000 / 30,
  eye = 1.48
export const viewpoint = (p: Body) => p.y + (p.crouch ? 0.79 : eye)
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function blocked(x: number, z: number, r = radius) {
  return fixtures.some((b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)
}
export function move(p: Body, i: Input, speed: number) {
  p.yaw = i.yaw
  p.pitch = i.pitch
  p.seq = i.seq
  const k = i.keys
  p.crouch = !!(k & 64) && p.y === 0
  const f = (k & 1) - ((k >> 1) & 1),
    s = ((k >> 3) & 1) - ((k >> 2) & 1)
  const v = (speed * (p.crouch ? 0.5 : k & 16 ? 1.52 : 1)) / 30 / (Math.hypot(f, s) || 1)
  const x = p.x + (Math.cos(i.yaw) * s - Math.sin(i.yaw) * f) * v
  const z = p.z - (Math.cos(i.yaw) * f + Math.sin(i.yaw) * s) * v
  if (!blocked(x, p.z)) p.x = x
  if (!blocked(p.x, z)) p.z = z
  if (k & 32 && p.y === 0 && !p.crouch) p.vy = 5
  p.vy -= 0.53
  p.y = Math.max(0, p.y + p.vy / 30)
  if (!p.y) p.vy = 0
}
// Intersection du segment de visée avec les volumes opaques du décor.
export function clear(a: Point, b: Point, from = eye, to = eye) {
  for (const f of fixtures) {
    let min = 0,
      max = 1
    for (const [p, d, c, r] of [
      [a.x, b.x - a.x, f.x, f.w / 2],
      [a.z, b.z - a.z, f.z, f.d / 2],
      [from, to - from, f.h / 2, f.h / 2],
    ]) {
      if (Math.abs(d) < 1e-7) {
        if (Math.abs(p - c) > r) {
          max = -1
          break
        }
        continue
      }
      const u = (c - r - p) / d,
        v = (c + r - p) / d
      min = Math.max(min, Math.min(u, v))
      max = Math.min(max, Math.max(u, v))
    }
    if (max >= min) return false
  }
  return true
}
export function location(p: Point) {
  return (
    p.x < -6
      ? ['Archives', 'Salon bleu', 'Bibliothèque']
      : p.x > 6
        ? ['Cabinet', 'Salon rouge', 'Bureau']
        : ['Réception', 'Grand hall', 'Café']
  )[p.z < -(Math.abs(p.x) > 6 ? 4.4 : 5) ? 0 : p.z > (Math.abs(p.x) > 6 ? 4.4 : 5) ? 2 : 1]
}
