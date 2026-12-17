import type { Actor, Frame, Tool } from './types.ts'
// Un état complet fixe l'ordre des participants. Les mises à jour suivantes
// n'envoient ni les identifiants ni la liste des objets immobiles.
export type Motion = {
  remaining: number
  poses: [number, number, number, number, number, number, number, boolean, Tool, boolean][]
}
export function pack(actors: Actor[], remaining: number): Motion {
  return {
    remaining,
    poses: actors.map((a) => [
      Math.round(a.x * 1000),
      Math.round(a.y * 1000),
      Math.round(a.z * 1000),
      Math.round(a.vy * 1000),
      Math.round(a.yaw * 1e4),
      Math.round(a.pitch * 1e4),
      a.seq,
      a.alive,
      a.held,
      !!a.crouch,
    ]),
  }
}
export function expand(previous: Frame, packet: Motion): Frame {
  if (previous.actors.length !== packet.poses.length) return previous
  return {
    remaining: packet.remaining,
    items: previous.items,
    actors: packet.poses.map(([x, y, z, vy, yaw, pitch, seq, alive, held, crouch], i) => ({
      id: previous.actors[i].id,
      x: x / 1000,
      y: y / 1000,
      z: z / 1000,
      vy: vy / 1000,
      yaw: yaw / 1e4,
      pitch: pitch / 1e4,
      seq,
      alive,
      held,
      crouch,
    })),
  }
}
