import { useState } from 'react'
import { Camera, Crosshair, ScanFace, Download, ImagePlus, RotateCcw, Trash2 } from 'lucide-react'
import JewelryPreview from './JewelryPreview'
import { METALS, STYLES } from '../cv/jewelry'
import { ZONE, ZONES } from '../cv/zones'
import type { MetalId, Piercing, Piercings, StyleId, ZoneId } from '../types'

type Tab = 'place' | 'style' | 'finish' | 'tune'
const TABS: { id: Tab; label: string }[] = [
  { id: 'place', label: 'Placement' },
  { id: 'style', label: 'Style' },
  { id: 'finish', label: 'Finish' },
  { id: 'tune', label: 'Fine-tune' },
]

const swatch = (m: (typeof METALS)[number]) =>
  `conic-gradient(from 200deg, ${m.base}, ${m.hi}, ${m.base}, ${m.lo}, ${m.base}, ${m.spec}, ${m.hi}, ${m.lo}, ${m.base})`

interface Props {
  piercings: Piercings
  selected: ZoneId | null
  hasSource: boolean
  guides: boolean
  mesh: boolean
  onToggleZone: (z: ZoneId) => void
  onStyle: (s: StyleId) => void
  onMetal: (m: MetalId) => void
  onPatch: (patch: Partial<Piercing>) => void
  onRemove: () => void
  onGuides: () => void
  onMesh: () => void
  onCamera: () => void
  onUpload: () => void
  onCapture: () => void
}

function Slider({ label, value, min, max, step, unit, onChange, disabled }: {
  label: string; value: number; min: number; max: number; step: number; unit: string; disabled: boolean; onChange: (v: number) => void
}) {
  return (
    <label className="block">
      <span className="flex justify-between">
        <span className="eyebrow !text-[9px]">{label}</span>
        <span className="font-sans text-[10px] tabular-nums text-rose-hi">{value.toFixed(step < 1 ? 1 : 0)}{unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </label>
  )
}

export default function Dock(p: Props) {
  const [tab, setTab] = useState<Tab>('place')
  const sel = p.selected ? p.piercings[p.selected] : undefined
  const def = p.selected ? ZONE[p.selected] : undefined
  const none = <p className="py-6 text-center font-sans text-xs text-silver">Choose a placement first, then customise it here.</p>

  return (
    <div className="glass fixed inset-x-3 bottom-3 z-30 mx-auto max-w-[980px] rounded-2xl p-3 sm:bottom-5 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Customise" className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1.5 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi ${tab === t.id ? 'bg-white text-ink' : 'text-silver hover:text-white'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {def && <span className="eyebrow !text-rose-hi">Editing · {def.label}</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={p.onCamera}><Camera size={13} aria-hidden="true" /> Camera</button>
          <button type="button" className="btn-ghost" onClick={p.onUpload}><ImagePlus size={13} aria-hidden="true" /> Upload</button>
          <button type="button" className="btn-ghost" aria-pressed={p.mesh} onClick={p.onMesh} title="Overlay the tracked face mesh"><ScanFace size={13} aria-hidden="true" /> Mesh{p.mesh ? ' on' : ''}</button>
          <button type="button" className="btn-ghost" aria-pressed={p.guides} onClick={p.onGuides} title="Show anchor points for every placement"><Crosshair size={13} aria-hidden="true" /> Anchors{p.guides ? ' on' : ''}</button>
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-ink transition hover:bg-rose-hi disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi" disabled={!p.hasSource} onClick={p.onCapture}>
            <Download size={13} aria-hidden="true" /> Capture look
          </button>
        </div>
      </div>

      <div className="mt-3 flex gap-4">
      <figure className="hairline hidden w-28 shrink-0 flex-col items-center justify-center bg-black/40 p-2 sm:flex" aria-label="Selected piece">
        {sel ? <JewelryPreview style={sel.style} metal={sel.metal} size={96} spin /> : <div className="h-24 w-24" />}
        <figcaption className="eyebrow mt-1 text-center !text-[8px]">{sel ? `${STYLES.find((s) => s.id === sel.style)?.label} · ${METALS.find((m) => m.id === sel.metal)?.label}` : 'No piece selected'}</figcaption>
      </figure>
      <div role="tabpanel" className="max-h-[26vh] min-w-0 flex-1 overflow-y-auto pr-1">
        {tab === 'place' && (
          <div className="space-y-3">
            {(['ear', 'face'] as const).map((g) => (
              <div key={g} className="flex flex-wrap items-center gap-1.5">
                <span className="eyebrow w-12 !text-[9px] !text-rose">{g === 'ear' ? 'Ears' : 'Face'}</span>
                {ZONES.filter((z) => z.group === g).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    className="chip"
                    aria-pressed={!!p.piercings[z.id]}
                    data-selected={p.selected === z.id}
                    onClick={() => p.onToggleZone(z.id)}
                    title={p.selected === z.id ? 'Click again to remove' : z.label}
                  >
                    {z.short}
                  </button>
                ))}
              </div>
            ))}
            <p className="font-sans text-[10px] text-silver/80">Click to add · click the outlined chip again to remove. With one selected, click the camera view on the exact spot (e.g. your ear lobe) to pin it there.</p>
          </div>
        )}

        {tab === 'style' && (def ? (
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => {
              const ok = def.styles.includes(s.id)
              return (
                <button key={s.id} type="button" disabled={!ok} aria-pressed={sel?.style === s.id} onClick={() => p.onStyle(s.id)}
                  className="chip flex items-center gap-2 !rounded-xl !px-3 !py-1">
                  <JewelryPreview style={s.id} metal={sel?.metal ?? 'rose'} size={36} />
                  {s.id === 'curved' && def.bar ? 'Curved Bar' : s.id === 'curved' && !def.bar ? 'Curved Barbell' : s.label}
                </button>
              )
            })}
          </div>
        ) : none)}

        {tab === 'finish' && (
          <div className="flex flex-wrap gap-3">
            {METALS.map((m) => (
              <button key={m.id} type="button" onClick={() => p.onMetal(m.id)} aria-pressed={sel?.metal === m.id}
                className="chip flex items-center gap-2.5 !rounded-xl !px-3 !py-2">
                <span className="h-6 w-6 rounded-full border border-white/20" style={{ background: swatch(m) }} aria-hidden="true" />
                {m.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'tune' && (sel ? (
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">
            <Slider label="Scale" value={sel.scale} min={0.5} max={2.5} step={0.05} unit="×" disabled={false} onChange={(v) => p.onPatch({ scale: v })} />
            <Slider label="Shift X" value={sel.dx} min={-40} max={40} step={0.5} unit="" disabled={false} onChange={(v) => p.onPatch({ dx: v })} />
            <Slider label="Shift Y" value={sel.dy} min={-40} max={40} step={0.5} unit="" disabled={false} onChange={(v) => p.onPatch({ dy: v })} />
            <Slider label="Tilt" value={sel.tilt} min={-90} max={90} step={1} unit="°" disabled={false} onChange={(v) => p.onPatch({ tilt: v })} />
            <div className="flex gap-2 pt-2 sm:col-span-2 lg:col-span-4">
              <button type="button" className="btn-ghost" onClick={() => p.onPatch({ scale: 1, dx: 0, dy: 0, tilt: 0 })}><RotateCcw size={12} aria-hidden="true" /> Reset</button>
              <button type="button" className="btn-ghost" onClick={p.onRemove}><Trash2 size={12} aria-hidden="true" /> Remove piercing</button>
            </div>
          </div>
        ) : none)}
      </div>
      </div>
    </div>
  )
}
