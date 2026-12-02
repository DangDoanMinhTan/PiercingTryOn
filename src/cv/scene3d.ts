import * as THREE from 'three'
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { METAL } from './jewelry'
import { makeBasis, placeZone, ZONES } from './zones'
import type { Frame, MetalId, Piercings, StyleId, ZoneId } from '../types'

/**
 * Real 3D jewelry. Meshes are authored in Blender (blender/build_jewelry.py → public/models/jewelry.glb,
 * unit = ring radius) and rendered with three.js into a shared offscreen WebGL canvas that callers
 * drawImage() onto their 2D canvas. World space = landmark px space (x right, y down, z away from the camera).
 */
const R_OF_U = 0.062 // ring radius / jewelry unit — same ratio the old 2D renderer used
const TUBE = 0.085 // wire radius in ring radii — matches the Blender models
const EAR_SPIN = (10 * Math.PI) / 180 // the hole runs side-to-side, so an ear hoop hangs face-on; a slight turn shows its depth

interface Gfx { renderer: THREE.WebGLRenderer; env: THREE.Texture }
let gfx: Gfx | null = null
let loading: Promise<boolean> | null = null
const parts: Record<string, THREE.Object3D> = {}

export const ready3d = () => (loading ??= init())

async function init() {
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(1)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/jewelry.glb`)
    gltf.scene.children.forEach((n) => (parts[n.name] = n))
    gfx = { renderer, env }
    return true
  } catch (e) {
    console.warn('3D jewelry unavailable', e)
    return false
  }
}

function makeScene(): THREE.Scene {
  const s = new THREE.Scene()
  s.environment = gfx!.env
  const key = new THREE.DirectionalLight(0xffffff, 2.2)
  key.position.set(-400, -800, -1000) // upper-left, in front of the subject
  s.add(key)
  return s
}

/** Orthographic camera over a w×h px area: pixel (0,0) top-left, looking toward +z. */
function makeCamera(w: number, h: number) {
  const c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 6000)
  c.up.set(0, -1, 0)
  c.position.set(w / 2, h / 2, -2500)
  c.lookAt(w / 2, h / 2, 0)
  return c
}

function mats(metal: MetalId) {
  const m = METAL[metal]
  const dark = metal === 'obsidian'
  return {
    mm: new THREE.MeshStandardMaterial({ color: dark ? m.hi : m.base, metalness: dark ? 0.8 : 1, roughness: dark ? 0.35 : 0.2, envMapIntensity: 1.3, transparent: true }),
    gm: new THREE.MeshPhysicalMaterial({ color: '#a9c4e8', metalness: 0.1, roughness: 0.06, clearcoat: 0.3, envMapIntensity: 1.6, flatShading: true, transparent: true }),
  }
}
type Mats = ReturnType<typeof mats>

/** Fresh copy of a Blender piece wearing our metal / gem materials (glTF material names: "metal", "gem"). */
function piece(name: string, { mm, gm }: Mats) {
  const o = parts[name].clone(true)
  o.position.set(0, 0, 0)
  o.scale.setScalar(1)
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (m.isMesh) m.material = (m.material as THREE.Material).name === 'gem' ? gm : mm
  })
  return o
}

const BODY: Record<StyleId, string> = { hoop: 'hoop', captive: 'captive', clicker: 'clicker', curved: 'curved', stud: 'stud', gem: 'gem' }

// ───────────── live try-on ─────────────
interface Slot { sig: string; group: THREE.Group; holder: THREE.Group; m: Mats; tube?: THREE.Mesh; lobe?: THREE.Mesh }

// Earlobe stand-in: a thin depth-only ellipsoid where the wire passes through the ear. The ear is not in the
// face mesh, so without it the whole ring draws on top of the lobe instead of looking threaded through it.
const LOBE_GEO = new THREE.SphereGeometry(1, 20, 14)
const MASK = new THREE.MeshBasicMaterial({ colorWrite: false })
const scene3 = { scene: null as THREE.Scene | null, occluder: null as THREE.Mesh | null, slots: new Map<ZoneId, Slot>() }

function buildSlot(sig: string, style: StyleId, metal: MetalId, bar: boolean, ear: boolean): Slot {
  const m = mats(metal)
  const group = new THREE.Group()
  group.matrixAutoUpdate = false
  const holder = new THREE.Group()
  group.add(holder)
  let tube: THREE.Mesh | undefined
  if (bar) {
    tube = new THREE.Mesh(new THREE.BufferGeometry(), m.mm)
    group.add(tube)
    const end = style === 'gem' ? 'gem_head' : 'bead'
    for (const sx of [-1, 1]) {
      const o = piece(end, m)
      o.userData.end = sx
      group.add(o)
    }
  } else {
    holder.add(piece(BODY[style], m))
  }
  let lobe: THREE.Mesh | undefined
  if (ear && !bar && style !== 'stud' && style !== 'gem') {
    lobe = new THREE.Mesh(LOBE_GEO, MASK)
    lobe.renderOrder = -1
    group.add(lobe)
  }
  scene3.scene!.add(group)
  return { sig, group, holder, m, tube, lobe }
}

function dropSlot(s: Slot) {
  scene3.scene!.remove(s.group)
  s.m.mm.dispose()
  s.m.gm.dispose()
  s.tube?.geometry.dispose()
}

const V = (a: { x: number; y: number; z: number }) => new THREE.Vector3(a.x, a.y, a.z)

/**
 * Depth-only face occluder built from the 478 landmarks. MediaPipe ships the mesh as edges, so triangles
 * are recovered as edge 3-cycles. It writes depth but no colour: jewelry behind the face (far ear, stud
 * posts, the half of a ring that passes through skin) is hidden by the real face surface.
 */
function makeOccluder() {
  const adj = new Map<number, Set<number>>()
  const link = (a: number, b: number) => (adj.get(a) ?? adj.set(a, new Set()).get(a)!).add(b)
  for (const { start, end } of FaceLandmarker.FACE_LANDMARKS_TESSELATION) { link(start, end); link(end, start) }
  const idx: number[] = []
  for (const [a, na] of adj) for (const b of na) if (b > a) for (const c of na) if (c > b && adj.get(b)!.has(c)) idx.push(a, b, c)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(478 * 3), 3))
  g.setIndex(idx)
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }))
  mesh.renderOrder = -1 // fill depth before the jewelry draws
  mesh.frustumCulled = false
  return mesh
}

function barGeometry(L: number, curve: number, r: number) {
  const half = L / 2
  let pts: THREE.Vector3[]
  if (curve > 0.01) {
    const s = curve * L
    const Ra = (half * half + s * s) / (2 * s), cy = Ra - s
    const a0 = Math.atan2(-cy, -half), a1 = Math.atan2(-cy, half)
    pts = Array.from({ length: 25 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / 24
      return new THREE.Vector3(Ra * Math.cos(a), cy + Ra * Math.sin(a), 0)
    })
  } else {
    pts = [new THREE.Vector3(-half, 0, 0), new THREE.Vector3(half, 0, 0)]
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, r, 10, false)
}

/** Renders the piercings in 3D; returns the shared GL canvas (or null) to draw over the camera frame. */
export function draw3D(f: Frame, piercings: Piercings, mirror: boolean): HTMLCanvasElement | null {
  if (!gfx) { void ready3d(); return null }
  const { renderer } = gfx
  scene3.scene ??= makeScene()
  const scene = scene3.scene
  const b = makeBasis(f.pts, f.w, f.h)
  const X = V(b.ex), Yd = V(b.ey).negate()
  let any = false

  if (!scene3.occluder) scene.add((scene3.occluder = makeOccluder()))
  const pos = scene3.occluder.geometry.attributes.position as THREE.BufferAttribute
  const sink = 0.012 * b.W // push the surface back a little so jewelry sitting on the skin isn't clipped
  f.pts.slice(0, 478).forEach((p, i) => pos.setXYZ(i, p.x * f.w, p.y * f.h, p.z * f.w + sink))
  pos.needsUpdate = true

  for (const def of ZONES) {
    const p = piercings[def.id]
    let slot = scene3.slots.get(def.id)
    const pl = p && placeZone(def, b, p, mirror)
    if (!p || !pl || pl.alpha < 0.02) {
      if (slot) slot.group.visible = false
      continue
    }
    any = true
    const sig = `${p.style}|${p.metal}|${pl.bar ? 'bar' : ''}`
    if (slot?.sig !== sig) {
      if (slot) dropSlot(slot)
      slot = buildSlot(sig, p.style, p.metal, !!pl.bar, def.group === 'ear')
      scene3.slots.set(def.id, slot)
    }
    slot.group.visible = true
    slot.m.mm.opacity = slot.m.gm.opacity = pl.alpha

    const R = R_OF_U * pl.U
    const spin = def.group === 'ear' ? pl.outSign * EAR_SPIN : def.kind === 'nostril' ? pl.outSign * 0.5 : 0
    const m = mirror ? -1 : 1
    const tilt = (p.tilt * Math.PI * m) / 180
    const anchor = new THREE.Vector3(pl.x, pl.y, pl.z)

    if (pl.bar && slot.tube) {
      const bx = V(pl.bar.dir)
      // bar frame: x along the bar, z = head depth axis made orthogonal (a vertical brow bar is parallel to Yd, so Yd can't seed it)
      const hz = new THREE.Vector3().crossVectors(X, Yd)
      const bz = hz.addScaledVector(bx, -hz.dot(bx)).normalize()
      slot.group.matrix.makeBasis(bx, new THREE.Vector3().crossVectors(bz, bx), bz).setPosition(anchor)
      slot.tube.geometry.dispose()
      slot.tube.geometry = barGeometry(pl.bar.len, p.style === 'stud' || p.style === 'gem' ? Math.min(pl.bar.curve, 0.08) : pl.bar.curve, TUBE * R)
      slot.group.children.forEach((o) => {
        if (o.userData.end) {
          o.position.set((o.userData.end * pl.bar!.len) / 2, 0, 0)
          o.rotation.set(Math.PI, 0, 0)
          o.scale.setScalar(R * (p.style === 'gem' ? 0.85 : 1))
        }
      })
    } else {
      const ringLike = p.style !== 'stud' && p.style !== 'gem'
      const centre = anchor.clone()
      if (ringLike) centre.addScaledVector(Yd, def.hang.y * R).addScaledVector(X, def.hang.x * R * pl.outSign)
      slot.group.matrix.makeBasis(X, Yd, new THREE.Vector3().crossVectors(X, Yd)).setPosition(centre)
      slot.holder.scale.setScalar(R)
      slot.holder.rotation.set(Math.PI, spin, tilt, 'ZYX')
      if (slot.lobe) {
        // centred just above the piercing point; thin across the ear (x), tall (y) and deep front-to-back (z)
        const k = def.kind === 'lobe' || def.kind === 'upper' ? 1 : 0.6 // helix rim / tragus are smaller than the lobe
        slot.lobe.position.set(-def.hang.x * R * pl.outSign, -def.hang.y * R - 0.025 * b.W * k, 0)
        slot.lobe.scale.set(0.012 * b.W, 0.06 * b.W * k, 0.055 * b.W * k)
      }
    }
    slot.group.matrixWorldNeedsUpdate = true
  }
  if (!any) return null
  renderer.setSize(f.w, f.h, false)
  renderer.render(scene, makeCamera(f.w, f.h))
  return renderer.domElement
}

// ───────────── static previews (dock, catalog) ─────────────
/** Draws one style/metal into `target` (size×size CSS px) as a lightly turned 3D render. */
export function drawPreview3D(target: HTMLCanvasElement, style: StyleId, metal: MetalId, size: number, dpr: number, yaw = 0.6) {
  if (!gfx) return
  const px = Math.round(size * dpr)
  const scene = makeScene()
  const m = mats(metal)
  const wrap = new THREE.Group()
  const holder = new THREE.Group()
  holder.add(piece(BODY[style], m))
  const ringLike = style !== 'stud' && style !== 'gem'
  holder.scale.setScalar(px * (ringLike ? 0.4 : 0.7))
  holder.rotation.set(Math.PI, yaw, 0, 'ZYX')
  wrap.rotation.x = 0.2
  wrap.position.set(px / 2, px / 2, 0)
  wrap.add(holder)
  scene.add(wrap)
  gfx.renderer.setSize(px, px, false)
  gfx.renderer.render(scene, makeCamera(px, px))
  target.width = target.height = px
  const c = target.getContext('2d')!
  c.clearRect(0, 0, px, px)
  c.drawImage(gfx.renderer.domElement, 0, 0)
  m.mm.dispose()
  m.gm.dispose()
}
