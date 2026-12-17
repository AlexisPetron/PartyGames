import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { fixtures, location } from '../shared/hotel'
import type { Fixture } from '../shared/hotel'

type Ctx = CanvasRenderingContext2D
export function paint(w: number, h: number, fn: (c: Ctx) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  fn(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}
function line(c: Ctx, pts: number[], color: string, width = 2) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.stroke()
}
function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string, stroke = '', width = 2) {
  c.fillStyle = fill
  c.fillRect(x, y, w, h)
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.strokeRect(x, y, w, h)
  }
}
function gradient(c: Ctx, h: number, a: string, b: string) {
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  c.fillStyle = g
  c.fillRect(0, 0, c.canvas.width, h)
}
function wallpaper(c: Ctx, color: string) {
  gradient(c, 512, '#241730', color)
  rect(c, 0, 70, 256, 300, color + '70')
  for (let x = -32; x <= 288; x += 64) {
    for (let y = 10; y <= 370; y += 90) {
      line(c, [x, y - 45, x + 32, y, x, y + 45, x - 32, y, x, y - 45], '#ffc19844', 2)
      line(c, [x, y - 19, x + 8, y + 1, x, y + 13, x - 8, y + 1, x, y - 19], '#ffd5a855', 3)
      line(c, [x - 14, y - 3, x, y + 19, x + 14, y - 3], '#ffc69866', 2)
    }
  }
  rect(c, 0, 0, 256, 35, '#382034')
  rect(c, 0, 27, 256, 4, '#ffca7b')
  rect(c, 0, 41, 256, 2, '#d79868')
  rect(c, 0, 356, 256, 156, '#422338')
  for (let i = 0; i < 2; i++) {
    rect(c, 8 + i * 128, 378, 112, 107, '#2d1c30', '#855047', 5)
    rect(c, 16 + i * 128, 386, 96, 91, '#542d36', '#a96d53')
  }
  rect(c, 0, 354, 256, 10, '#915643')
  rect(c, 0, 352, 256, 4, '#ffc079')
  rect(c, 0, 493, 256, 19, '#21152b')
  rect(c, 0, 493, 256, 4, '#9b6156')
}
function rug(c: Ctx, color: string) {
  rect(c, 0, 0, 512, 512, color)
  for (let i = 0; i <= 512; i += 64)
    for (let j = 0; j <= 512; j += 64) {
      line(c, [i, j - 30, i + 30, j, i, j + 30, i - 30, j, i, j - 30], '#ffda8855')
      line(c, [i, j - 8, i + 6, j, i, j + 8, i - 6, j, i, j - 8], '#ffd29a65', 4)
    }
  for (const i of [4, 12, 24, 28, 47])
    rect(
      c,
      i,
      i,
      512 - 2 * i,
      512 - 2 * i,
      'transparent',
      i === 12 ? '#38203d' : '#efaf68',
      i === 12 ? 10 : 3,
    )
  line(c, [256, 70, 442, 256, 256, 442, 70, 256, 256, 70], '#edbc7c', 6)
  line(
    c,
    [256, 142, 286, 226, 370, 256, 286, 286, 256, 370, 226, 286, 142, 256, 226, 226, 256, 142],
    '#ffc979',
    4,
  )
}
function night(c: Ctx, window: boolean) {
  gradient(c, 512, '#100d34', '#af69ff')
  c.fillStyle = '#ffefb6'
  c.beginPath()
  c.arc(168, 129, 46, 0, Math.PI * 2)
  c.fill()
  for (let n = 0; n < 45; n++) rect(c, (n * 117) % 256, (n * n * 41) % 250, 3, 3, '#fff')
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(0, 512)
    for (let x = 0; x <= 256; x += 4) c.lineTo(x, 264 + Math.sin(x * 0.022 + i * 4) * 55 + i * 48)
    c.lineTo(256, 512)
    c.fillStyle = ['#5f4baf', '#413785', '#261954'][i]
    c.fill()
  }
  for (let x = 0; x < 270; x += 26) {
    const y = 300 + Math.sin(x) * 60
    c.fillStyle = '#1a1135'
    for (let j = 0; j < 5; j++) {
      c.beginPath()
      c.moveTo(x, y + j * 27)
      c.lineTo(x - 16 - j * 3, y + 65 + j * 27)
      c.lineTo(x + 16 + j * 3, y + 65 + j * 27)
      c.fill()
    }
  }
  if (window) {
    for (const x of [0, 122, 244]) rect(c, x, 0, 12, 512, '#231530')
    for (const y of [0, 104, 342, 500]) rect(c, 0, y, 256, 12, '#231530')
    for (const x of [0, 227]) rect(c, x, 0, 29, 512, '#711939', '#d78c59', 4)
  }
  rect(c, 4, 4, 248, 504, 'transparent', '#f9b86e', 8)
}
export function glowTexture() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.38, '#ffffff6b')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
function dial(c: Ctx) {
  c.fillStyle = '#ffdc8d'
  c.beginPath()
  c.arc(128, 128, 128, 0, Math.PI * 2)
  c.fill()
  c.translate(128, 128)
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6)
    rect(c, -4, -112, 8, 21, '#442343')
  }
  line(c, [0, -85, 0, 0, -55, -28], '#3e213c', 10)
}
const wood = 0x663346,
  trim = 0xc37b48,
  gold = 0xffc36e,
  dark = 0x301c38
// Fusion par matériau. Les centaines de petits détails sont statiques.
export function hotel() {
  const group = new T.Group()
  const pile = new Map<T.Material, T.BufferGeometry[]>()
  const matte = new T.MeshLambertMaterial({ vertexColors: true })
  const glow = new T.MeshBasicMaterial({ vertexColors: true })
  const shade = new T.MeshBasicMaterial({
    map: glowTexture(),
    color: 0x100a20,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  })
  const halo = new T.MeshBasicMaterial({
    map: shade.map,
    transparent: true,
    opacity: 0.34,
    color: 0xffb452,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  function pattern(map: T.Texture, lit = true) {
    return lit ? new T.MeshBasicMaterial({ map }) : new T.MeshLambertMaterial({ map })
  }
  const paper = ['#355789', '#81436b', '#7c354b'].map((c) =>
    pattern(paint(256, 512, (ctx) => wallpaper(ctx, c))),
  )
  const aura = new T.MeshBasicMaterial({
    map: shade.map,
    transparent: true,
    opacity: 0.66,
    color: 0xffae51,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const windowGlow = new T.MeshBasicMaterial({
    map: shade.map,
    transparent: true,
    opacity: 0.37,
    color: 0x9b85ff,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const windows = pattern(paint(256, 512, (c) => night(c, true))),
    art = pattern(paint(256, 512, (c) => night(c, false)))
  const clock = pattern(paint(256, 256, dial))
  const carpets = ['#2f507e', '#912e50', '#7e3057'].map((col) =>
    pattern(paint(512, 512, (c) => rug(c, col))),
  )
  const floor = pattern(
    paint(512, 512, (c) => {
      for (let j = 0; j < 12; j++)
        for (let i = -1; i < 3; i++) {
          const x = (i + 0.5 * (j % 2)) * 256,
            y = (j * 512) / 12
          rect(
            c,
            x,
            y,
            256,
            43,
            ['#7d4946', '#985953', '#85504a', '#774345'][(i * 7 + j * 3 + 100) % 4],
            '#432739',
            3,
          )
          for (let k = 0; k < 6; k++)
            rect(c, x + ((j * k * 7) % 180), y + 5 + k * 6, 28 + k * 8, 1, '#fbd29535')
        }
    }),
    false,
  )
  const ceiling = pattern(
    paint(256, 256, (c) => {
      rect(c, 0, 0, 256, 256, '#251935', '#60354b', 12)
      rect(c, 16, 16, 224, 224, '#33213f', '#774852', 4)
    }),
  )
  const signs = new Map<string, T.Material>()
  function sign(name: string) {
    if (!signs.has(name))
      signs.set(
        name,
        pattern(
          paint(512, 104, (c) => {
            rect(c, 4, 4, 504, 96, '#2a1832', '#ffc170', 8)
            c.font = 'bold 54px Georgia'
            c.fillStyle = '#ffe39c'
            c.textAlign = 'center'
            c.fillText(name, 256, 69)
          }),
        ),
      )
    return signs.get(name)!
  }
  function put(g: T.BufferGeometry, x: number, y: number, z: number, mat: T.Material, color?: number) {
    if (color !== undefined) {
      const n = g.getAttribute('position').count,
        a = new T.Color(color),
        attr = new T.BufferAttribute(new Float32Array(3 * n), 3)
      for (let i = 0; i < n; i++) attr.setXYZ(i, a.r, a.g, a.b)
      g.setAttribute('color', attr)
    }
    g.translate(x, y, z)
    if (!pile.has(mat)) pile.set(mat, [])
    pile.get(mat)!.push(g.index ? g.toNonIndexed() : g)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    bright = false,
  ) {
    put(new T.BoxGeometry(w, h, d), x, y, z, bright ? glow : matte, col)
  }
  function cyl(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    col: number,
    r2 = r,
    bright = false,
  ) {
    put(new T.CylinderGeometry(r, r2, h, 12), x, y, z, bright ? glow : matte, col)
  }
  function plane(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle = 0,
    u = 1,
    v = 1,
    flat = 0,
  ) {
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v)
    g.rotateX(flat)
    g.rotateY(angle)
    put(g, x, y, z, mat)
  }
  const ground = (m: T.Material, x: number, y: number, z: number, w: number, d: number, rep = 1) =>
    plane(m, x, y, z, w, d, 0, rep, rep, -Math.PI / 2)
  ground(floor, 0, 0, 0, 32, 26, 6)
  plane(ceiling, 0, 4.5, 0, 32, 26, 0, 10, 8, Math.PI / 2)
  function sconce(x: number, z: number, angle: number) {
    const dx = Math.sin(angle),
      dz = Math.cos(angle)
    plane(aura, x + dx * 0.02, 2.38, z + dz * 0.02, 2.8, 3.8, angle)
    cyl(x + dx * 0.12, 2.17, z + dz * 0.12, 0.063, 0.76, gold)
    cyl(x + dx * 0.13, 2.54, z + dz * 0.13, 0.084, 0.33, 0xffe6a3, 0.17, true)
    cyl(x + dx * 0.13, 2.37, z + dz * 0.13, 0.18, 0.04, trim)
    plane(aura, x + dx * 0.31, 2.54, z + dz * 0.31, 1.55, 1.52, angle)
    ground(halo, x + dx * 0.55, 0.018, z + dz * 0.55, 3.4, 3.4)
  }
  function furnish(f: Fixture) {
    const { x, z, w, d, h, kind } = f
    const long = w > d,
      l = Math.max(w, d),
      b = Math.min(w, d)
    function part(
      a: number,
      y: number,
      k: number,
      width: number,
      height: number,
      depth: number,
      color: number,
    ) {
      box(
        x + (long ? a : k),
        y,
        z + (long ? k : a),
        long ? width : depth,
        height,
        long ? depth : width,
        color,
      )
    }
    if (kind === 'wall') {
      box(x, h / 2, z, w, h, d, dark)
      for (const dir of [-1, 1]) {
        const xx = x + (long ? 0 : dir * (w / 2 + 0.006)),
          zz = z + (long ? dir * (d / 2 + 0.006) : 0)
        const skin = paper[xx < -6 ? 0 : xx > 6 ? 2 : 1]
        plane(
          skin,
          xx,
          h / 2,
          zz,
          l,
          h,
          long ? (dir < 0 ? Math.PI : 0) : (dir * Math.PI) / 2,
          Math.max(1, Math.round(l / 2.2)),
        )
      }
      return
    }
    ground(shade, x, 0.022, z, w + 1.9, d + 1.9)
    if (kind === 'shelf') {
      part(0, h / 2, 0, l, h, b * 0.44, dark)
      for (let row = 0; row < 5; row++) {
        const y = 0.18 + row * 0.5
        part(0, y, 0, l, 0.09, b, wood)
        part(0, y + 0.045, 0, l, 0.02, b + 0.01, trim)
        for (let j = 0; j < Math.floor((l - 0.23) / 0.17); j++) {
          const height = 0.24 + ((row + j * 7) % 5) * 0.043
          const a = -l / 2 + 0.21 + j * 0.17
          part(
            a,
            y + 0.05 + height / 2,
            0,
            0.15,
            height,
            b * 0.84,
            [0x9b363b, 0x354763, 0x344c50, 0x895154, 0x99422d][(j + row * 2) % 5],
          )
          part(a, y + 0.11, 0, 0.154, 0.024, b * 0.86, gold)
        }
      }
      for (const dir of [-1, 1]) part(dir * (l / 2 - 0.06), h / 2, 0, 0.12, h, b, wood)
      part(0, h - 0.08, 0, l + 0.14, 0.16, b + 0.06, trim)
    } else if (kind === 'desk') {
      part(0, 0.61, 0, l - 0.16, 1.15, b - 0.2, wood)
      part(0, 1.16, 0, l, 0.15, b, trim)
      part(0, 1.235, 0, l, 0.04, b, 0xf5c999)
      for (let i = 0; i < 3; i++) {
        part((i - 1) * l * 0.3, 0.55, 0, l * 0.265, 0.72, b - 0.18, trim)
        part((i - 1) * l * 0.3, 0.55, 0, l * 0.24, 0.64, b - 0.16, dark)
      }
      part(0, 0.1, 0, l, 0.2, b, wood)
    } else if (kind === 'sofa') {
      const col = x < 0 ? 0x42639b : 0xaf365d,
        back = Math.sign(x)
      part(0, 0.32, 0, l, 0.4, b, wood)
      part(0, 0.84, back * (b / 2 - 0.15), l, 0.75, 0.32, col)
      for (const dir of [-1, 1]) {
        part(dir * (l / 2 - 0.15), 0.62, 0, 0.3, 0.66, b, col)
        part((dir * (l - 0.6)) / 4, 0.6, 0, (l - 0.68) / 2, 0.23, b * 0.91, x < 0 ? 0x668ac3 : 0xdc5472)
        part((dir * (l - 0.6)) / 4, 0.96, back * 0.2, 0.12, 0.12, 0.11, gold)
      }
      part(0, 0.39, 0, l, 0.05, b + 0.01, gold)
    } else if (kind === 'plant') {
      cyl(x, 0.4, z, 0.45, 0.8, 0x8e4845, 0.3)
      cyl(x, 0.76, z, 0.48, 0.12, gold)
      for (let i = 0; i < 10; i++) {
        const a = i * 2.39
        const g = new T.SphereGeometry(1, 6, 5)
          .scale(0.17, 0.8, 0.18)
          .rotateZ(0.2 + (i % 4) * 0.26)
          .rotateY(a)
        put(
          g,
          x - 0.31 * Math.cos(a),
          1.43,
          z + 0.31 * Math.sin(a),
          matte,
          [0x399878, 0x28645b, 0x62ba83][i % 3],
        )
      }
    } else if (kind === 'column') {
      cyl(x, 2.25, z, 0.45, 4.5, 0x643445)
      for (const y of [0.24, 1.24, 3.8, 4.28]) cyl(x, y, z, 0.54, 0.12, gold)
      for (const y of [0.1, 4.4]) box(x, y, z, 1.1, 0.2, 1.1, wood)
    } else {
      const center = x === 0,
        r = center ? 0.87 : 0.5
      box(x, h / 2, z, r * 1.94, h, r * 1.94, wood)
      for (const y of [0.15, 0.38, 1.78, h - 0.2, h]) box(x, y, z, r * 2.2, 0.12, r * 2.2, gold)
      for (let j = 0; j < 4; j++) {
        const angle = (Math.PI * j) / 2,
          dx = Math.sin(angle),
          dz = Math.cos(angle)
        const g = new T.CircleGeometry(r * 0.88, 32).rotateY(angle)
        put(g, x + dx * r, 2.61, z + dz * r, clock)
        plane(sign('MINUIT'), x + dx * r, 1.43, z + dz * r, r * 1.75, r * 0.37, angle)
      }
    }
  }
  fixtures.forEach(furnish)
  for (const x of [-11, 0, 11])
    for (const z of [-8.7, 0, 8.7]) {
      const wing = x < 0 ? 0 : x > 0 ? 2 : 1
      ground(carpets[wing], x, 0.009, z, x === 0 ? 8 : 6.8, z === 0 ? 6.6 : 6)
      ground(halo, x, 0.016, z, 9, 8)
      // Lustres à six globes, cœur et anneaux de laiton.
      cyl(x, 4.17, z, 0.035, 0.68, trim)
      cyl(x, 3.9, z, 0.32, 0.24, gold, 0.19)
      cyl(x, 3.64, z, 0.46, 0.39, 0xffdc8c, 0.24, true)
      cyl(x, 3.4, z, 0.19, 0.12, trim)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        put(new T.BoxGeometry(1.7, 0.055, 0.055).rotateY(a), x, 3.7, z, matte, trim)
        cyl(x + 0.82 * Math.cos(a), 3.8, z + 0.82 * Math.sin(a), 0.105, 0.28, 0xffdf91, 0.135, true)
      }
      if (x) {
        const dir = Math.sign(x)
        ground(windowGlow, dir * 14.9, 0.015, z, 5.5, 8)
        for (const pos of [-2.4, 2.4]) {
          plane(windows, dir * 15.97, 2.55, z + pos, 1.6, 3, (-dir * Math.PI) / 2)
          box(dir * 15.9, 1.04, z + pos, 0.19, 0.1, 1.85, gold)
        }
        plane(sign(location({ x, z })), dir * 15.95, 3.8, z, 2.8, 0.58, (-dir * Math.PI) / 2)
      }
      if (z) {
        ground(windowGlow, x, 0.015, Math.sign(z) * 12.6, 7, 5)
        for (const offset of [-2.6, 0, 2.6]) {
          plane(
            offset === 0 ? windows : art,
            x + offset,
            2.57,
            Math.sign(z) * 12.97,
            1.75,
            2.5,
            z < 0 ? 0 : Math.PI,
          )
        }
      }
    }
  for (const dir of [-1, 1]) {
    for (const z of [-8.4, 0, 8.4]) {
      for (const side of [-1, 1]) {
        sconce(dir * 5.79, z + side * 2.13, (-dir * Math.PI) / 2)
        sconce(dir * 6.21, z + side * 2.13, (dir * Math.PI) / 2)
      }
      box(6 * dir, 3.91, z, 0.42, 1.18, 2.65, wood)
      box(6 * dir, 3.34, z, 0.46, 0.085, 2.65, gold)
      for (const side of [-1, 1]) {
        box(6 * dir, 1.68, z + side * 1.22, 0.44, 3.35, 0.105, trim)
        plane(
          sign(location({ x: dir * 6 - side, z })),
          dir * 6 + side * 0.24,
          3.88,
          z,
          2.5,
          0.51,
          (side * Math.PI) / 2,
        )
      }
    }
    box(0, 4, dir * 5, 5, 1, 0.41, wood)
    box(0, 3.5, dir * 5, 5, 0.075, 0.46, gold)
    plane(sign(dir < 0 ? 'Réception' : 'Café'), 0, 3.98, dir * 4.77, 3.1, 0.63, dir < 0 ? 0 : Math.PI)
    for (const side of [-1, 1]) {
      const x = dir * 11.5,
        z = side * 4.4
      box(x, 3.96, z, 2.45, 1.08, 0.44, wood)
      box(x, 3.41, z, 2.45, 0.07, 0.45, gold)
      for (const j of [-1, 1]) box(x + 1.21 * j, 1.71, z, 0.12, 3.42, 0.45, trim)
    }
  }
  for (const [mat, parts] of pile) {
    const geo = mergeGeometries(parts)
    const mesh = new T.Mesh(geo, mat)
    if (mat === halo || mat === aura || mat === windowGlow) mesh.renderOrder = 1
    group.add(mesh)
    for (const g of parts) g.dispose()
  }
  return group
}
