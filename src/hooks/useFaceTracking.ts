import { useEffect, useRef, useState } from 'react'
import type { FaceLandmarker, FaceLandmarkerResult } from '@mediapipe/tasks-vision'
import { initFaceLandmarker, type Delegate } from '../cv/faceLandmarker'
import { LandmarkFilter } from '../cv/oneEuroFilter'
import { analyse } from '../cv/analysis'
import { startTicker } from '../cv/ticker'
import type { Frame, Snapshot } from '../types'
import type { SourceKind } from './useMedia'

export type Status = 'loading' | 'ready' | 'error'
type Mode = 'VIDEO' | 'IMAGE'

interface Opts {
  videoRef: React.RefObject<HTMLVideoElement>
  kind: SourceKind | null
  image: HTMLImageElement | null
}

/** Webcam frames run in VIDEO mode (smoothed); uploaded portraits run once in IMAGE mode. */
export function useFaceTracking({ videoRef, kind, image }: Opts) {
  const [status, setStatus] = useState<Status>('loading')
  const [delegate, setDelegate] = useState<Delegate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [snap, setSnap] = useState<Snapshot>({ frame: null, fps: 0, latencyMs: 0 })

  const frameRef = useRef<Frame | null>(null)
  const lm = useRef<FaceLandmarker | null>(null)
  const mode = useRef<Mode>('VIDEO')
  const busy = useRef(false) // true while a mode switch / image detection is in flight
  const kindRef = useRef(kind)
  kindRef.current = kind
  const filter = useRef(new LandmarkFilter())
  const ema = useRef<{ conf: number; sym: number } | null>(null)

  const handle = (res: FaceLandmarkerResult, w: number, h: number, t: number, smooth: boolean): Frame | null => {
    const raw = res.faceLandmarks[0]
    if (!raw) {
      filter.current.reset()
      ema.current = null
      return null
    }
    const pts = raw.map((p) => ({ x: p.x, y: p.y, z: p.z }))
    const filt = smooth ? filter.current.filter(pts, t, { minCutoff: 1.5, beta: 0.1, dCutoff: 1 }) : pts
    const m = res.facialTransformationMatrixes?.[0]?.data
    const a = analyse(filt, pts, m ? Array.from(m) : null, w, h)
    const k = smooth ? 0.15 : 1
    const prev = ema.current ?? { conf: a.confidence, sym: a.symmetry }
    ema.current = { conf: prev.conf + (a.confidence - prev.conf) * k, sym: prev.sym + (a.symmetry - prev.sym) * k }
    return { t, w, h, pts: filt, pose: a.pose, confidence: ema.current.conf, symmetry: ema.current.sym }
  }

  const setMode = async (m: Mode) => {
    if (!lm.current || mode.current === m) return
    await lm.current.setOptions({ runningMode: m })
    mode.current = m
  }

  // model lifecycle + webcam detection loop
  useEffect(() => {
    let cancelled = false
    let stop: (() => void) | null = null
    let lastVideoTime = -1, lastTs = 0, lastProcessed = 0, fps = 0, latency = 0, lastSnap = 0

    const loop = () => {
      const v = videoRef.current
      const l = lm.current
      if (!l || !v || busy.current || kindRef.current !== 'webcam' || mode.current !== 'VIDEO') return
      if (v.readyState < 2 || v.videoWidth === 0 || v.currentTime === lastVideoTime) return
      lastVideoTime = v.currentTime
      const nowMs = performance.now()
      const ts = Math.max(nowMs, lastTs + 1)
      lastTs = ts
      const t0 = performance.now()
      const res = l.detectForVideo(v, ts)
      latency = latency ? latency * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0
      if (lastProcessed) fps = fps ? fps * 0.9 + (1000 / Math.max(1, nowMs - lastProcessed)) * 0.1 : 1000 / Math.max(1, nowMs - lastProcessed)
      lastProcessed = nowMs
      frameRef.current = handle(res, v.videoWidth, v.videoHeight, nowMs / 1000, true)
      if (nowMs - lastSnap > 66) {
        lastSnap = nowMs
        setSnap({ frame: frameRef.current, fps, latencyMs: latency })
      }
    }

    initFaceLandmarker()
      .then((tr) => {
        if (cancelled) return tr.landmarker.close()
        lm.current = tr.landmarker
        mode.current = 'VIDEO'
        setDelegate(tr.delegate)
        setStatus('ready')
        stop = startTicker(loop, 33)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      })

    return () => {
      cancelled = true
      stop?.()
      lm.current?.close()
      lm.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoRef])

  // source switches: webcam → VIDEO mode, portrait → IMAGE mode + a single detection
  useEffect(() => {
    if (status !== 'ready') return
    let cancelled = false
    frameRef.current = null
    filter.current.reset()
    ema.current = null
    setSnap({ frame: null, fps: 0, latencyMs: 0 })
    busy.current = true
    ;(async () => {
      try {
        if (kind === 'image' && image) {
          await setMode('IMAGE')
          if (cancelled || !lm.current) return
          const t0 = performance.now()
          const res = lm.current.detect(image)
          const latencyMs = performance.now() - t0
          frameRef.current = handle(res, image.naturalWidth, image.naturalHeight, 0, false)
          setSnap({ frame: frameRef.current, fps: 0, latencyMs })
        } else {
          await setMode('VIDEO')
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      } finally {
        busy.current = false
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, kind, image])

  return { status, delegate, error, snap, frameRef }
}
