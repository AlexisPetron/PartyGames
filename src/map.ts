import { fixtures, location } from '../shared/hotel'
import type { Point } from '../shared/hotel'
import { el } from './ui'
// Aucun emplacement de joueur distant ni d’objet secret sur le plan.
export function plan() {
  const labels = []
  for (const x of [-11, 0, 11])
    for (const z of [-8.7, 0, 8.7]) {
      labels.push(`<text x="${x * 20}" y="${z * 20 + 5}">${location({ x, z })}</text>`)
    }
  return `<div id="floorplan" class="middle" hidden><div class="row"><strong>Plan de l’hôtel</strong><small>Fermer avec M</small></div>
 <svg viewBox="-338 -278 676 556" role="img" aria-label="Plan de l’hôtel">
 <rect x="-325" y="-265" width="650" height="530" fill="#211935" rx="8"/>
 ${fixtures.map((f) => `<rect x="${(f.x - f.w / 2) * 20}" y="${(f.z - f.d / 2) * 20}" width="${f.w * 20}" height="${f.d * 20}" fill="${f.kind === 'wall' ? '#9981c2' : '#4d395d'}" rx="2"/>`).join('')}
 <g font-size="17" font-weight="800" text-anchor="middle" fill="#f3edff" stroke="#271538" stroke-width="4" paint-order="stroke">${labels.join('')}</g>
 <g id="pin"><circle r="17" fill="#65ffcf35"/><path d="M0 -16L11 11 0 7 -11 11Z" fill="#65ffcf" stroke="#143634" stroke-width="2"/></g></svg></div>`
}
export function updatePlan(p: Point, yaw: number) {
  if (!el('floorplan').hidden)
    el('pin').setAttribute(
      'transform',
      `translate(${p.x * 20} ${p.z * 20}) rotate(${(-yaw * 180) / Math.PI})`,
    )
}
