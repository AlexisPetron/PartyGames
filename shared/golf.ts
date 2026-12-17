import type { Disk } from './football'
export const green = { w: 960, h: 510, r: 11 }
export const courses = [
  {
    name: 'La porte',
    x: 832,
    y: 255,
    walls: [
      [425, 0, 66, 183],
      [425, 327, 66, 183],
      [655, 204, 52, 102],
    ],
  },
  {
    name: 'Les chicanes',
    x: 830,
    y: 105,
    walls: [
      [272, 154, 53, 356],
      [492, 0, 53, 310],
      [706, 219, 50, 182],
    ],
  },
  {
    name: 'Le château',
    x: 787,
    y: 259,
    walls: [
      [270, 153, 87, 206],
      [468, 0, 53, 136],
      [468, 374, 53, 136],
      [620, 122, 54, 267],
      [670, 122, 174, 46],
      [670, 343, 174, 46],
    ],
  },
]
export type GolfBall = Disk & {
  id: string
  shots: number
  total: number
  done: boolean
  sunk: boolean
  index: number
}
export type GolfFrame = { hole: number; balls: GolfBall[]; remaining: number; pause: boolean }
