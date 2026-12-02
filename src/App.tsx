import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Camera, ChevronDown, ChevronUp, ImagePlus } from 'lucide-react'
import Header from './components/Header'
import Drawer, { type NavId } from './components/Drawer'
import Dock from './components/Dock'
import StatsPanel from './components/StatsPanel'
import Catalog from './components/Catalog'
import TryOnCanvas from './components/TryOnCanvas'
import { useMedia } from './hooks/useMedia'
import { useFaceTracking } from './hooks/useFaceTracking'
import { makeBasis, placeZone, ZONE } from './cv/zones'
import type { MetalId, Piercing, Piercings, SessionStats, StyleId, ZoneId } from './types'

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [drawer, setDrawer] = useState(false)
  const [catalog, setCatalog] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [hud, setHud] = useState(true)
  const [guides, setGuides] = useState(false)
  const [mesh, setMesh] = useState(false)
  const [piercings, setPiercings] = useState<Piercings>({})
  const [selected, setSelected] = useState<ZoneId | null>(null)
  const [metal, setMetal] = useState<MetalId>('rose') // finish for the next piercing
  const [stats, setStats] = useState<SessionStats>({ zones: {}, metals: {}, captures: 0 })
  const [notice, setNotice] = useState<string | null>(null)

  const media = useMedia(videoRef)
  const { status, delegate, error, snap, frameRef } = useFaceTracking({ videoRef, kind: media.kind, image: media.image })

  useEffect(() => {
    document.title = 'Aurelia Atelier — Virtual Piercing Studio'
    void media.startWebcam()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(t)
  }, [notice])

  const tally = (zone: ZoneId | null, m: MetalId | null) =>
    setStats((s) => ({
      ...s,
      zones: zone ? { ...s.zones, [zone]: (s.zones[zone] ?? 0) + 1 } : s.zones,
      metals: m ? { ...s.metals, [m]: (s.metals[m] ?? 0) + 1 } : s.metals,
    }))

  const patch = useCallback((zone: ZoneId, p: Partial<Piercing>) => {
    setPiercings((all) => (all[zone] ? { ...all, [zone]: { ...all[zone]!, ...p } } : all))
  }, [])

  const toggleZone = (z: ZoneId) => {
    if (!piercings[z]) {
      setPiercings((all) => ({ ...all, [z]: { zone: z, style: ZONE[z].defStyle, metal, scale: 1, dx: 0, dy: 0, tilt: 0 } }))
      setSelected(z)
      tally(z, metal)
    } else if (selected !== z) {
      setSelected(z)
    } else {
      setPiercings(({ [z]: _gone, ...rest }) => rest)
      setSelected(null)
    }
  }

  const applyStyle = (s: StyleId) => selected && ZONE[selected].styles.includes(s) && patch(selected, { style: s })
  const applyMetal = (m: MetalId) => {
    setMetal(m)
    tally(null, m)
    if (selected) patch(selected, { metal: m })
  }

  const hasSource = media.kind !== null

  /** Click-to-calibrate: puts the selected piercing under the click by solving dx/dy in the head's own axes. */
  const placeAt = (e: React.MouseEvent) => {
    const c = canvasRef.current
    const f = frameRef.current
    const p = selected && piercings[selected]
    if (e.target !== c || !c || !f || !p) return
    const r = c.getBoundingClientRect()
    const mirror = media.kind === 'webcam'
    const px = ((e.clientX - r.left) / r.width) * c.width
    const x = mirror ? c.width - px : px
    const y = ((e.clientY - r.top) / r.height) * c.height
    const b = makeBasis(f.pts, f.w, f.h)
    const at = placeZone(ZONE[p.zone], b, { ...p, dx: 0, dy: 0 }, mirror)
    const [mx, dxp, dyp] = [mirror ? -1 : 1, x - at.x, y - at.y]
    const k = 0.01 * b.W
    const det = b.ex.x * b.ey.y - b.ey.x * b.ex.y // solve dxp,dyp = a·ex + b·ey in screen xy
    if (Math.abs(det) < 0.05) return
    patch(p.zone, {
      dx: (dxp * b.ey.y - b.ey.x * dyp) / det / (k * mx),
      dy: -(b.ex.x * dyp - b.ex.y * dxp) / det / k,
    })
  }
  const pickFile = () => fileRef.current?.click()

  const capture = () => {
    const c = canvasRef.current
    if (!c || !hasSource) return
    const out = document.createElement('canvas')
    out.width = c.width
    out.height = c.height
    const ctx = out.getContext('2d')!
    if (media.kind === 'webcam') { ctx.translate(out.width, 0); ctx.scale(-1, 1) } // match the mirrored selfie view
    ctx.drawImage(c, 0, 0)
    out.toBlob((b) => {
      if (!b) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b)
      a.download = `aurelia-look-${Date.now()}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      setStats((s) => ({ ...s, captures: s.captures + 1 }))
      setNotice('Look captured')
    }, 'image/png')
  }

  const nav = (id: NavId) => {
    setDrawer(false)
    if (id === 'catalog') return setCatalog(true)
    if (id === 'stats') setStatsOpen(true)
    if (id === 'upload') pickFile()
  }

  const pickCatalog = (s: StyleId, m: MetalId) => {
    setMetal(m)
    setCatalog(false)
    if (!selected) return setNotice('Pick a placement to apply this piece')
    if (!ZONE[selected].styles.includes(s)) return setNotice(`${ZONE[selected].label} doesn't support that style`)
    patch(selected, { style: s, metal: m })
    tally(null, m)
  }

  const ar = media.size ? media.size.w / media.size.h : 4 / 3
  const noFace = hasSource && !snap.frame
  const live = media.kind === 'webcam'

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-ink">
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Upload a portrait photo"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void media.loadImage(f)
        }}
      />

      <Header compact onMenu={() => setDrawer(true)} />

      <main className={`flex flex-col items-center px-4 pb-72 pt-5 transition-[padding] duration-500 sm:pb-64 ${statsOpen ? 'lg:pr-[356px]' : ''}`}>
        <div className="border border-rose/40 p-1.5" style={{ width: `min(100%, calc((100vh - 360px) * ${ar} + 14px))`, minWidth: 'min(100%, 320px)' }}>
          <div className={`relative overflow-hidden bg-[#0a0a0a] ${selected && hasSource ? 'cursor-crosshair' : ''}`} style={{ aspectRatio: String(ar) }} onClick={placeAt}>
            <TryOnCanvas videoRef={videoRef} canvasRef={canvasRef} image={media.image} kind={media.kind} frameRef={frameRef} piercings={piercings} guides={guides} mesh={mesh} />

            {!hasSource && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="font-serif text-3xl text-white sm:text-4xl">Begin your fitting</p>
                <p className="max-w-xs font-sans text-xs leading-relaxed text-silver">Allow camera access for a live try-on, or upload a portrait. Everything runs on your device.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" className="btn-white !px-6 !py-3 !text-xs" onClick={() => void media.startWebcam()}><Camera size={14} aria-hidden="true" /> Start camera</button>
                  <button type="button" className="btn-ghost !px-5 !py-3" onClick={pickFile}><ImagePlus size={14} aria-hidden="true" /> Upload photo</button>
                </div>
              </div>
            )}
            {status === 'loading' && hasSource && <p className="absolute inset-x-0 top-1/2 text-center font-sans text-[10px] uppercase tracking-[0.3em] text-silver">Loading face model…</p>}
            {noFace && status === 'ready' && (
              <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 font-sans text-[10px] uppercase tracking-[0.2em] text-rose-hi">
                No face detected — face the camera in good light
              </p>
            )}

            {/* collapsible HUD */}
            <div className="absolute left-3 top-3 text-[10px]">
              <button type="button" onClick={() => setHud((h) => !h)} aria-expanded={hud} className="glass flex items-center gap-2 rounded-full px-3 py-1.5 font-sans font-semibold uppercase tracking-[0.18em] text-rose-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi">
                <Activity size={12} aria-hidden="true" /> HUD {hud ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}
              </button>
              {hud && (
                <dl className="glass mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 rounded-xl px-3 py-2 font-sans uppercase tracking-[0.14em] text-silver">
                  <dt>FPS</dt><dd className="text-right tabular-nums text-white">{live ? snap.fps.toFixed(0) : '—'}</dd>
                  <dt>Conf</dt><dd className="text-right tabular-nums text-white">{snap.frame ? `${snap.frame.confidence.toFixed(0)}%` : '—'}</dd>
                  <dt>Yaw</dt><dd className="text-right tabular-nums text-white">{snap.frame ? `${snap.frame.pose.yaw.toFixed(0)}°` : '—'}</dd>
                  <dt>Sym</dt><dd className="text-right tabular-nums text-white">{snap.frame ? `${snap.frame.symmetry.toFixed(0)}%` : '—'}</dd>
                </dl>
              )}
            </div>
            <button type="button" onClick={() => setStatsOpen((o) => !o)} aria-expanded={statsOpen} className="glass absolute right-3 top-3 rounded-full px-3 py-1.5 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi">
              {statsOpen ? 'Hide stats' : 'Stats'}
            </button>
          </div>
        </div>

        {(media.error || error) && (
          <p role="alert" className="mt-4 max-w-xl text-center font-sans text-xs text-rose-hi">
            {media.error ?? `Face model failed to load: ${error}`}
          </p>
        )}
        <p className="mt-3 font-sans text-[9px] uppercase tracking-[0.25em] text-silver/60">
          {delegate ? `${delegate} tracking` : 'Starting tracker'} · ear positions are estimated from the face contour
        </p>
      </main>

      <Dock
        piercings={piercings}
        selected={selected}
        hasSource={hasSource}
        guides={guides}
        mesh={mesh}
        onToggleZone={toggleZone}
        onStyle={applyStyle}
        onMetal={applyMetal}
        onPatch={(p) => selected && patch(selected, p)}
        onRemove={() => selected && toggleZone(selected)}
        onGuides={() => setGuides((g) => !g)}
        onMesh={() => setMesh((m) => !m)}
        onCamera={() => void media.startWebcam()}
        onUpload={pickFile}
        onCapture={capture}
        />

      <StatsPanel open={statsOpen} snap={snap} piercings={piercings} stats={stats} live={live} onClose={() => setStatsOpen(false)} />
      <Catalog open={catalog} onClose={() => setCatalog(false)} onPick={pickCatalog} />
      <Drawer open={drawer} active="studio" activeCount={Object.keys(piercings).length} captures={stats.captures} onClose={() => setDrawer(false)} onNav={nav} />

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-24 z-[60] flex justify-center">
        {notice && <span className="glass rounded-full px-5 py-2 font-sans text-[10px] uppercase tracking-[0.2em] text-rose-hi">{notice}</span>}
      </div>
    </div>
  )
}
