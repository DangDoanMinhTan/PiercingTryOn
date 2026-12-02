import type { HeadPose } from './cv/metrics'
import type { Pt } from './cv/oneEuroFilter'

export type StyleId = 'hoop' | 'captive' | 'clicker' | 'stud' | 'gem' | 'curved'
export type MetalId = 'rose' | 'yellow' | 'silver' | 'obsidian'
export type ZoneId =
  | 'lobeL' | 'lobeR'
  | 'upperL' | 'upperR'
  | 'helixL' | 'helixR'
  | 'indL' | 'indR'
  | 'tragL' | 'tragR'
  | 'septum'
  | 'nostrilL' | 'nostrilR'
  | 'browL' | 'browR'
  | 'labret'

/** "L"/"R" always mean the wearer's left/right. */
export interface Piercing {
  zone: ZoneId
  style: StyleId
  metal: MetalId
  scale: number // 0.5 – 2.5
  dx: number // micro-offset, 0.01 × face width, + = screen right
  dy: number // micro-offset, 0.01 × face width, + = screen down
  tilt: number // degrees, + = clockwise on screen
}
export type Piercings = Partial<Record<ZoneId, Piercing>>

/** Latest processed frame; shared by reference with the canvas renderer (no React re-render). */
export interface Frame {
  t: number
  w: number
  h: number
  pts: Pt[] // smoothed, normalised landmarks
  pose: HeadPose
  confidence: number // 0–100
  symmetry: number // 0–100
}

export interface Snapshot {
  frame: Frame | null
  fps: number
  latencyMs: number
}

export interface SessionStats {
  zones: Partial<Record<ZoneId, number>>
  metals: Partial<Record<MetalId, number>>
  captures: number
}
