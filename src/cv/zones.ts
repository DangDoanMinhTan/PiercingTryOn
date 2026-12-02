import type { Piercing, StyleId, ZoneId } from '../types'
import type { Pt } from './oneEuroFilter'

/**
 * Piercing zones. FaceLandmarker's 478-point mesh stops at the cheek edge, so ear zones are
 * *estimated*: offsets from the cheek-edge landmark (234 / 454) in face-width units, expressed in a
 * head-aligned 3D basis so they follow roll and yaw. Tune the numbers below if an ear looks off.
 * "L"/"R" are the wearer's sides (landmark 234 / 129 / 105 side = wearer's right).
 */
type Kind = 'lobe' | 'upper' | 'helix' | 'ind' | 'trag' | 'septum' | 'nostril' | 'brow' | 'labret'

export interface ZoneDef {
  id: ZoneId
  kind: Kind
  side: 'L' | 'R' | null
  group: 'ear' | 'face'
  label: string
  short: string
  styles: StyleId[]
  defStyle: StyleId
  size: number // jewelry size multiplier relative to face width
  hang: { x: number; y: number }
  fade: [number, number] // far-side occlusion: out-vector z where jewelry starts / finishes hiding
  bar: boolean
}

const RING: StyleId[] = ['hoop', 'captive', 'clicker', 'stud', 'gem']
const mk = (
  kind: Kind, side: 'L' | 'R' | null, label: string, short: string, o: Partial<ZoneDef> & Pick<ZoneDef, 'styles' | 'defStyle' | 'size' | 'hang' | 'fade'>,
): ZoneDef => ({
  id: `${kind}${side ?? ''}` as ZoneId,
  kind, side, label, short,
  group: ['septum', 'nostril', 'brow', 'labret'].includes(kind) ? 'face' : 'ear',
  bar: kind === 'ind' || kind === 'brow',
  ...o,
})

const EAR_FADE: [number, number] = [0.3, 0.55]
const both = (kind: Kind, name: string, o: Parameters<typeof mk>[4]) => [
  mk(kind, 'L', `Left ${name}`, `${name} L`, o),
  mk(kind, 'R', `Right ${name}`, `${name} R`, o),
]

export const ZONES: ZoneDef[] = [
  ...both('lobe', 'Earlobe', { styles: RING, defStyle: 'hoop', size: 1.1, hang: { x: 0, y: 0.95 }, fade: EAR_FADE }),
  ...both('upper', 'Upper Lobe', { styles: RING, defStyle: 'gem', size: 0.8, hang: { x: 0, y: 0.95 }, fade: EAR_FADE }),
  ...both('helix', 'Helix', { styles: [...RING, 'curved'], defStyle: 'clicker', size: 0.8, hang: { x: 0, y: 0.55 }, fade: EAR_FADE }),
  ...both('ind', 'Industrial', { styles: ['curved', 'gem'], defStyle: 'curved', size: 0.8, hang: { x: 0, y: 0 }, fade: EAR_FADE }),
  ...both('trag', 'Tragus', { styles: ['stud', 'gem', 'hoop', 'captive', 'clicker'], defStyle: 'stud', size: 0.65, hang: { x: 0, y: 0.85 }, fade: EAR_FADE }),
  mk('septum', null, 'Septum', 'Septum', { styles: ['hoop', 'captive', 'clicker', 'curved'], defStyle: 'curved', size: 0.8, hang: { x: 0, y: 0.95 }, fade: [0.85, 0.98] }),
  ...both('nostril', 'Nostril', { styles: ['stud', 'gem', 'hoop', 'captive'], defStyle: 'gem', size: 0.5, hang: { x: 0.25, y: 0.75 }, fade: [0.5, 0.8] }),
  ...both('brow', 'Eyebrow', { styles: ['curved', 'stud', 'gem'], defStyle: 'curved', size: 0.6, hang: { x: 0, y: 0 }, fade: [0.75, 0.95] }),
  mk('labret', null, 'Lip · Labret', 'Labret', { styles: ['stud', 'gem', 'hoop', 'captive'], defStyle: 'stud', size: 0.65, hang: { x: 0, y: 0.95 }, fade: [0.85, 0.98] }),
]
export const ZONE = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<ZoneId, ZoneDef>

// ───────────── 3D helpers (px-scaled landmark space: x·w, y·h, z·w) ─────────────
export interface V3 { x: number; y: number; z: number }
const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const mul = (a: V3, k: number): V3 => ({ x: a.x * k, y: a.y * k, z: a.z * k })
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
const len = (a: V3) => Math.hypot(a.x, a.y, a.z)
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1))
const mid = (a: V3, b: V3): V3 => mul(add(a, b), 0.5)
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface Basis {
  W: number // face width px (234 ↔ 454)
  ex: V3 // toward the wearer's left
  ey: V3 // toward the top of the head
  P: (i: number) => V3
}

export function makeBasis(pts: Pt[], w: number, h: number): Basis {
  const P = (i: number): V3 => ({ x: pts[i].x * w, y: pts[i].y * h, z: pts[i].z * w })
  const lat = sub(P(454), P(234))
  const ex = unit(lat)
  const up = sub(P(10), P(152))
  const ey = unit(sub(up, mul(ex, dot(up, ex))))
  return { W: len(lat), ex, ey, P }
}

export interface Placement {
  x: number
  y: number
  z: number // landmark depth, px (+ = away from camera)
  rot: number // radians, clockwise
  sx: number // horizontal foreshortening from yaw
  alpha: number // 0 = fully occluded
  outSign: 1 | -1
  U: number
  bar?: { len: number; curve: number; dir: V3 }
}

// [outward, up, back] from the cheek-edge landmark, in face widths (face width ≈ 14 cm).
// "back" matters once the head turns: the ear sits 1–3 cm behind the cheek contour, so without it
// jewelry slides onto the cheek in a three-quarter view.
const EAR: Record<string, [number, number, number]> = {
  lobe: [0.065, -0.135, 0.1],
  upper: [0.08, -0.105, 0.11],
  helix: [0.135, 0.145, 0.17],
  trag: [0.012, 0, 0.06],
}

export function placeZone(def: ZoneDef, b: Basis, p: Piercing, mirror: boolean): Placement {
  const { W, ex, ey, P } = b
  const side = def.side
  const outSign: 1 | -1 = side === 'R' ? -1 : 1
  const out = mul(ex, outSign)
  const oz = side ? out.z : Math.abs(ex.z) // > 0 = pointing away from the camera
  const alpha = 1 - smooth(def.fade[0], def.fade[1], oz)
  const sx = side ? Math.max(0.5, 1 - 0.5 * Math.max(0, oz)) : Math.max(0.55, Math.sqrt(Math.max(0, 1 - ex.z * ex.z)))

  const tragus = P(side === 'R' ? 234 : 454)
  const back = unit(cross(ey, ex)) // into the head, away from the camera when frontal
  const ear = (o: number, u: number, k: number) => add(add(add(tragus, mul(out, o * W)), mul(ey, u * W)), mul(back, k * W))

  let anchor: V3
  let barVec: V3 | null = null
  let barCurve = 0
  switch (def.kind) {
    case 'ind': {
      const a = ear(0.075, 0.205, 0.12), c = ear(0.165, 0.115, 0.2)
      anchor = mid(a, c); barVec = sub(c, a); barCurve = 0.06
      break
    }
    case 'brow': {
      const top = P(side === 'R' ? 105 : 334), bot = P(side === 'R' ? 52 : 282)
      anchor = mid(top, bot); barVec = mul(sub(bot, top), 1.15); barCurve = 0.35
      break
    }
    case 'septum': anchor = add(P(2), mul(ey, -0.025 * W)); break
    case 'nostril': anchor = P(side === 'R' ? 129 : 358); break
    case 'labret': anchor = add(P(18), mul(ey, -0.012 * W)); break
    default: anchor = ear(...EAR[def.kind])
  }

  const m = mirror ? -1 : 1 // canvas is flipped by CSS for the selfie view
  anchor = add(add(anchor, mul(ex, p.dx * 0.01 * W * m)), mul(ey, -p.dy * 0.01 * W))

  const base = barVec ? Math.atan2(barVec.y, barVec.x) : Math.atan2(ey.x, -ey.y)
  return {
    x: anchor.x,
    y: anchor.y,
    z: anchor.z,
    rot: base + (p.tilt * Math.PI * m) / 180,
    sx: barVec ? 1 : sx,
    alpha,
    outSign,
    U: W * p.scale * def.size,
    bar: barVec ? { len: len(barVec) * p.scale, curve: barCurve, dir: unit(barVec) } : undefined,
  }
}
