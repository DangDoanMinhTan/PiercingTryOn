import { FaceLandmarker } from '@mediapipe/tasks-vision'
import type { Frame, Piercings } from '../types'
import { makeBasis, placeZone, ZONES } from './zones'
import { draw3D } from './scene3d'

const DEFAULT = { scale: 1, dx: 0, dy: 0, tilt: 0 }

function stroke(ctx: CanvasRenderingContext2D, f: Frame, edges: { start: number; end: number }[], color: string, width: number) {
  ctx.beginPath()
  for (const { start, end } of edges) {
    const a = f.pts[start], b = f.pts[end]
    ctx.moveTo(a.x * f.w, a.y * f.h)
    ctx.lineTo(b.x * f.w, b.y * f.h)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

/** Draws every active piercing (3D) plus optional face mesh / anchor guides over an already-drawn camera frame. */
export function renderJewelry(
  ctx: CanvasRenderingContext2D, f: Frame, piercings: Piercings,
  o: { mirror: boolean; guides: boolean; mesh: boolean },
) {
  if (o.mesh) {
    ctx.save()
    stroke(ctx, f, FaceLandmarker.FACE_LANDMARKS_TESSELATION, 'rgba(255,255,255,0.28)', Math.max(0.5, f.w / 1400))
    stroke(ctx, f, FaceLandmarker.FACE_LANDMARKS_CONTOURS, 'rgba(226,194,174,0.9)', Math.max(1, f.w / 700))
    ctx.restore()
  }
  if (o.guides) {
    const basis = makeBasis(f.pts, f.w, f.h)
    for (const def of ZONES) {
      const g = placeZone(def, basis, { zone: def.id, style: def.defStyle, metal: 'rose', ...DEFAULT }, o.mirror)
      if (g.alpha <= 0.05) continue
      ctx.save()
      ctx.globalAlpha = 0.7 * g.alpha
      ctx.strokeStyle = '#E2C2AE'
      ctx.lineWidth = Math.max(1, f.w / 700)
      ctx.beginPath()
      ctx.arc(g.x, g.y, Math.max(3, f.w / 160), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }
  const gl = draw3D(f, piercings, o.mirror)
  if (gl) ctx.drawImage(gl, 0, 0)
}
