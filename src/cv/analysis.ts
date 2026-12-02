import { headPose, type HeadPose } from './metrics'
import type { Pt } from './oneEuroFilter'

// wearer-right / wearer-left landmark pairs used for the symmetry score
const PAIRS: [number, number][] = [
  [33, 263], [133, 362], [70, 300], [105, 334], [61, 291], [129, 358], [172, 397], [93, 323],
]
// subset of landmarks used to estimate tracking jitter
const JITTER_IDX = [1, 4, 33, 263, 61, 291, 152, 10, 105, 334, 129, 358]

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export interface Analysis {
  pose: HeadPose
  confidence: number
  symmetry: number
}

/**
 * Per-frame quality metrics.
 * - symmetry: rotation-invariant (3D distance to the brow→chin axis) left/right ratio, 0–100.
 * - confidence: MediaPipe does not expose a per-face score, so this is a derived proxy:
 *   70 % landmark stability (raw vs. smoothed jitter relative to face width) + 30 % pose
 *   penalty for extreme yaw. Treat it as "tracking quality", not a model probability.
 */
export function analyse(smoothed: Pt[], raw: Pt[], matrix: number[] | null, w: number, h: number): Analysis {
  const P = (l: Pt[], i: number) => ({ x: l[i].x * w, y: l[i].y * h, z: l[i].z * w })
  const a = P(smoothed, 168), c = P(smoothed, 152)
  const d = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }
  const dl = Math.hypot(d.x, d.y, d.z) || 1
  const axis = { x: d.x / dl, y: d.y / dl, z: d.z / dl }
  const toAxis = (i: number) => {
    const p = P(smoothed, i)
    const v = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z }
    return Math.hypot(v.y * axis.z - v.z * axis.y, v.z * axis.x - v.x * axis.z, v.x * axis.y - v.y * axis.x)
  }
  let sym = 0
  for (const [r, l] of PAIRS) {
    const dr = toAxis(r), dL = toAxis(l)
    sym += Math.min(dr, dL) / (Math.max(dr, dL) || 1)
  }
  const symmetry = (sym / PAIRS.length) * 100

  const W = Math.hypot((smoothed[454].x - smoothed[234].x) * w, (smoothed[454].y - smoothed[234].y) * h) || 1
  let jitter = 0
  for (const i of JITTER_IDX) jitter += Math.hypot((raw[i].x - smoothed[i].x) * w, (raw[i].y - smoothed[i].y) * h)
  jitter /= JITTER_IDX.length * W
  const stability = clamp01(1 - jitter / 0.03)

  const pose = matrix ? headPose(matrix) : { pitch: 0, yaw: 0, roll: 0 }
  const poseFactor = clamp01(1 - (Math.abs(pose.yaw) - 30) / 50)
  return { pose, symmetry, confidence: (0.7 * stability + 0.3 * poseFactor) * 100 }
}
