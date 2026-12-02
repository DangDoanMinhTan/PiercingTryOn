import { useEffect, useRef } from 'react'
import { renderJewelry } from '../cv/render'
import type { Frame, Piercings } from '../types'
import type { SourceKind } from '../hooks/useMedia'

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>
  canvasRef: React.RefObject<HTMLCanvasElement>
  image: HTMLImageElement | null
  kind: SourceKind | null
  frameRef: React.MutableRefObject<Frame | null>
  piercings: Piercings
  guides: boolean
  mesh: boolean
}

/** Draws camera/photo + jewelry every animation frame. The selfie view is mirrored with CSS. */
export default function TryOnCanvas({ videoRef, canvasRef, image, kind, frameRef, piercings, guides, mesh }: Props) {
  const live = useRef({ kind, image, piercings, guides, mesh })
  live.current = { kind, image, piercings, guides, mesh }

  useEffect(() => {
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const c = canvasRef.current
      const { kind: k, image: img, piercings: p, guides: g, mesh: m } = live.current
      const v = videoRef.current
      let src: CanvasImageSource | null = null
      let w = 0, h = 0
      if (k === 'webcam' && v && v.readyState >= 2 && v.videoWidth) { src = v; w = v.videoWidth; h = v.videoHeight }
      else if (k === 'image' && img) { src = img; w = img.naturalWidth; h = img.naturalHeight }
      if (!c || !src) return
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      const ctx = c.getContext('2d')!
      ctx.drawImage(src, 0, 0, w, h)
      const f = frameRef.current
      const fresh = k === 'image' || (f && performance.now() / 1000 - f.t < 0.5)
      if (f && fresh && f.w === w && f.h === h) renderJewelry(ctx, f, p, { mirror: k === 'webcam', guides: g, mesh: m })
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [videoRef, canvasRef, frameRef])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Try-on preview"
      className="absolute inset-0 h-full w-full"
      style={{ transform: kind === 'webcam' ? 'scaleX(-1)' : undefined }}
    />
  )
}
