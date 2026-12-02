import { useEffect, useRef } from 'react'
import { ready3d, drawPreview3D } from '../cv/scene3d'
import type { MetalId, StyleId } from '../types'

/** 3D render of a style in a metal, using the same Blender models as the live try-on. `spin` turns it slowly. */
export default function JewelryPreview({ style, metal, size = 48, spin = false }: { style: StyleId; metal: MetalId; size?: number; spin?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let dead = false
    let raf = 0
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const frame = (now: number) => {
      if (dead || !ref.current) return
      drawPreview3D(ref.current, style, metal, size, dpr, spin ? now / 1200 : 0.6)
      if (spin) raf = requestAnimationFrame(frame)
    }
    void ready3d().then((ok) => ok && frame(performance.now()))
    return () => { dead = true; cancelAnimationFrame(raf) }
  }, [style, metal, size, spin])
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />
}
