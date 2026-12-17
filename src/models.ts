import * as T from 'three'
import { colors } from '../shared/types'
import type { Profile, Tool } from '../shared/types'
import { glowTexture, paint } from './scenery'
function shape(
  parent: T.Object3D,
  g: T.BufferGeometry,
  col: string,
  x: number,
  y: number,
  z: number,
  lit = false,
) {
  const mat = lit
    ? new T.MeshBasicMaterial({ color: col })
    : new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.22 })
  const obj = new T.Mesh(g, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
const ball = (p: T.Object3D, r: number, col: string, x: number, y: number, z: number) =>
  shape(p, new T.SphereGeometry(r, 16, 12), col, x, y, z)
function ring(p: T.Object3D, r: number, d: number, col: string, y: number) {
  const obj = shape(p, new T.TorusGeometry(r, d, 6, 24), col, 0, y, 0, true)
  obj.rotation.x = Math.PI / 2
  return obj
}
export function sparkle(p: T.Object3D, col: string, size: number) {
  const obj = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTexture(),
      color: col,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  obj.scale.set(size, size, 1)
  p.add(obj)
  return obj
}
export function relic(kind: Tool | 'clue') {
  const group = new T.Group()
  const color = kind === 'orb' ? '#ff365a' : kind === 'wand' ? '#ffcc42' : '#55ffdf'
  if (kind === 'wand') {
    shape(group, new T.CylinderGeometry(0.045, 0.054, 0.64, 10), '#602483', 0, -0.42, 0)
    for (const y of [-0.71, -0.56, -0.27, -0.16]) ring(group, 0.055, 0.014, '#ffb957', y)
    const halo = ring(group, 0.193, 0.026, '#ffce67', 0)
    halo.rotation.x = 0
  }
  const crystal = shape(group, new T.OctahedronGeometry(kind === 'clue' ? 0.215 : 0.132), color, 0, 0, 0)
  crystal.scale.y = 1.48
  if (kind === 'orb') {
    const r = ring(group, 0.19, 0.018, '#ff6587', 0)
    r.rotation.x = 0.54
    ring(group, 0.185, 0.021, '#a347ff', 0).rotation.z = 0.76
  }
  sparkle(group, color, kind === 'clue' ? 1.1 : 0.51)
  return group
}
export function character(p: Profile) {
  const root = new T.Group(),
    body = new T.Group()
  root.add(body)
  const col = colors[p.color],
    ink = '#201433',
    yellow = '#ffcd4c'
  const cloth = new T.SphereGeometry(0.48, 24, 16)
  const v = cloth.attributes.position
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i),
      x = v.getX(i),
      z = v.getZ(i)
    if (y < 0) {
      const t = -y / 0.48
      const a = Math.atan2(z, x)
      const r = (0.48 + t * 0.12) * Math.min(1, Math.hypot(x, z) * 4.5)
      v.setXYZ(i, Math.cos(a) * r, y * 2.15 + 0.09 * Math.sin(7 * a) * t, Math.sin(a) * r)
    }
  }
  cloth.computeVertexNormals()
  shape(body, cloth, col, 0, 1.43, 0)
  for (const s of [-1, 1]) {
    ball(body, 0.078, ink, s * 0.162, 1.41, -0.446).scale.set(0.82, 1.61, 0.64)
    ball(body, 0.03, '#fff', s * 0.165, 1.47, -0.485)
    ball(body, 0.079, '#ff91b6', s * 0.3, 1.27, -0.386).scale.set(1, 0.5, 0.5)
    ball(body, 0.145, col, s * 0.51, 1.04, -0.23).scale.set(1, 1.12, 1.38)
  }
  const smile = shape(body, new T.TorusGeometry(0.074, 0.022, 6, 12, Math.PI), ink, 0, 1.26, -0.493)
  smile.rotation.z = Math.PI
  const hat = new T.Group()
  hat.position.y = 1.86
  body.add(hat)
  switch (p.hat) {
    case 1:
      shape(hat, new T.CylinderGeometry(0.29, 0.26, 0.38, 16), ink, 0, 0.2, 0)
      shape(hat, new T.CylinderGeometry(0.41, 0.42, 0.045, 20), ink, 0, 0.01, 0)
      shape(hat, new T.CylinderGeometry(0.28, 0.28, 0.08, 16), '#a556ef', 0, 0.08, 0)
      break
    case 2:
      shape(hat, new T.CylinderGeometry(0.29, 0.26, 0.17, 12), yellow, 0, 0.04, 0)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3
        shape(
          hat,
          new T.ConeGeometry(0.137, 0.23, 5),
          yellow,
          0.24 * Math.sin(a),
          0.2,
          0.24 * Math.cos(a),
        )
      }
      ball(hat, 0.07, '#ff3e73', 0, 0.085, -0.282)
      break
    case 3:
      for (const s of [-1, 1])
        shape(hat, new T.ConeGeometry(0.204, 0.46, 4), col, 0.29 * s, 0.055, 0).rotation.z = -s * 0.32
      break
    case 4:
      ring(hat, 0.36, 0.038, yellow, 0.18)
      break
    case 5:
      ball(hat, 0.39, '#bb2752', 0, 0.04, 0).scale.y = 0.38
      ball(hat, 0.055, ink, 0, 0.2, 0)
  }
  hat.rotation.z = -0.12
  const tag = new T.Sprite(
    new T.SpriteMaterial({
      map: paint(512, 96, (c) => {
        c.fillStyle = '#160c2ac9'
        c.beginPath()
        c.roundRect(0, 0, 512, 96, 44)
        c.fill()
        c.textAlign = 'center'
        c.font = 'bold 56px Arial'
        c.fillStyle = '#fff'
        c.fillText(p.name, 256, 68, 470)
      }),
      depthWrite: false,
    }),
  )
  tag.position.y = 2.58
  tag.scale.set(1.86, 0.35, 1)
  root.add(tag)
  const shadow = shape(root, new T.CircleGeometry(0.51, 16), '#210f33', 0, 0.032, 0, true)
  shadow.rotation.x = -Math.PI / 2
  shadow.material.transparent = true
  shadow.material.opacity = 0.52
  const held = { orb: relic('orb'), wand: relic('wand') }
  for (const tool of Object.values(held)) {
    body.add(tool)
    tool.position.set(0.58, 1.38, -0.55)
  }
  return { root, held, shadow, body, tag }
}
export function dispose(root: T.Object3D) {
  const materials = new Set<T.Material>()
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Sprite) {
      if (obj instanceof T.Mesh) obj.geometry.dispose()
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat)
    }
  })
  for (const mat of materials) {
    if ('map' in mat && mat.map instanceof T.Texture) mat.map.dispose()
    mat.dispose()
  }
  root.removeFromParent()
}
