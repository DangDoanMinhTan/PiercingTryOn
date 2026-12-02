import { X } from 'lucide-react'
import { METAL, METALS } from '../cv/jewelry'
import { ZONE } from '../cv/zones'
import type { MetalId, Piercings, SessionStats, Snapshot, ZoneId } from '../types'

const R = 38
const C = 2 * Math.PI * R
const MARK = { rose: '#D4A08A', yellow: '#D6AE3E', silver: '#C4C9CF', obsidian: '#4A4A55' } as const

function Meter({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="flex justify-between">
        <span className="eyebrow !text-[9px]">{label}</span>
        <span className="font-sans text-xs tabular-nums text-white">{value === null ? '—' : `${value.toFixed(0)}%`}</span>
      </div>
      <div className="mt-1.5 h-px bg-rose/25" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? 0}>
        <div className="h-px bg-gradient-to-r from-rose to-rose-hi shadow-[0_0_8px_rgba(226,194,174,0.7)] transition-[width] duration-200" style={{ width: `${value ?? 0}%` }} />
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-rose/20 py-5">
      <h3 className="mb-4 font-serif text-xl text-rose-hi">{title}</h3>
      {children}
    </section>
  )
}

interface Props {
  open: boolean
  snap: Snapshot
  piercings: Piercings
  stats: SessionStats
  live: boolean
  onClose: () => void
}

export default function StatsPanel({ open, snap, piercings, stats, live, onClose }: Props) {
  const f = snap.frame
  const active = Object.keys(piercings).length
  const zones = (Object.entries(stats.zones) as [ZoneId, number][]).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const zMax = zones[0]?.[1] ?? 1
  const metals = METALS.map((m) => [m.id, stats.metals[m.id] ?? 0] as [MetalId, number])
  const mTotal = metals.reduce((s, [, n]) => s + n, 0)
  let off = 0

  return (
    <aside
      aria-label="Live statistics"
      {...(open ? {} : { inert: '' })}
      className={`fixed right-0 top-0 z-30 h-full w-[min(340px,92vw)] overflow-y-auto border-l border-rose/25 bg-card/95 px-6 pb-40 pt-6 backdrop-blur-md transition-transform duration-500 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow !text-rose">Live Statistics</p>
          <p className="mt-1 flex items-center gap-2 font-sans text-[10px] uppercase tracking-[0.2em] text-silver">
            <span className={`h-1.5 w-1.5 rounded-full ${f ? 'bg-rose-hi shadow-[0_0_8px_#E2C2AE]' : 'bg-silver/40'}`} />
            {f ? (live ? 'Tracking' : 'Photo analysed') : 'No face'}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close statistics" className="flex h-8 w-8 items-center justify-center rounded-full border border-rose/30 text-silver transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi">
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <Section title="Tracking & precision">
        <div className="mb-5 flex items-end gap-6">
          <div>
            <p className="font-serif text-5xl leading-none text-white tabular-nums">{live ? snap.fps.toFixed(0) : '—'}</p>
            <p className="eyebrow mt-1 !text-[9px]">FPS</p>
          </div>
          <div>
            <p className="font-serif text-2xl leading-none text-silver tabular-nums">{snap.latencyMs ? snap.latencyMs.toFixed(0) : '—'}<span className="text-sm"> ms</span></p>
            <p className="eyebrow mt-1 !text-[9px]">Latency</p>
          </div>
        </div>
        <div className="space-y-4">
          <Meter label="Landmark confidence" value={f ? f.confidence : null} />
          <Meter label="Symmetry alignment" value={f ? f.symmetry : null} />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {(['yaw', 'pitch', 'roll'] as const).map((k) => (
            <div key={k} className="hairline p-2.5 text-center">
              <p className="font-serif text-2xl leading-none tabular-nums">{f ? `${f.pose[k].toFixed(0)}°` : '—'}</p>
              <p className="eyebrow mt-1 !text-[9px]">{k}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Try-on session">
        <div className="grid grid-cols-2 gap-2">
          <div className="hairline p-3"><p className="font-serif text-4xl leading-none text-white">{active}</p><p className="eyebrow mt-1 !text-[9px]">Active piercings</p></div>
          <div className="hairline p-3"><p className="font-serif text-4xl leading-none text-white">{stats.captures}</p><p className="eyebrow mt-1 !text-[9px]">Looks captured</p></div>
        </div>
      </Section>

      <Section title="Most-tried zones">
        {zones.length === 0 ? (
          <p className="font-sans text-xs text-silver">Add a placement to start the chart.</p>
        ) : (
          <ul className="space-y-3">
            {zones.map(([z, n]) => (
              <li key={z}>
                <div className="flex justify-between font-sans text-[11px]"><span className="text-white">{ZONE[z].label}</span><span className="tabular-nums text-rose-hi">{n}</span></div>
                <div className="mt-1 h-1.5 bg-white/5"><div className="h-full bg-gradient-to-r from-rose to-rose-hi" style={{ width: `${(n / zMax) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Preferred finishes">
        <div className="flex items-center gap-5">
          <svg viewBox="0 0 100 100" width="104" height="104" role="img" aria-label="Finish share">
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(198,159,137,0.15)" strokeWidth="10" />
            {mTotal > 0 && metals.filter(([, n]) => n > 0).map(([id, n]) => {
              const len = (n / mTotal) * C
              const el = <circle key={id} cx="50" cy="50" r={R} fill="none" stroke={MARK[id]} strokeWidth="10" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />
              off += len
              return el
            })}
            <text x="50" y="55" textAnchor="middle" className="fill-white font-serif" fontSize="20">{mTotal}</text>
          </svg>
          <ul className="space-y-1.5">
            {metals.map(([id, n]) => (
              <li key={id} className="flex items-center gap-2 font-sans text-[11px] text-silver">
                <span className="h-2 w-2 rounded-full" style={{ background: MARK[id] }} />
                <span className="flex-1">{METAL[id].label}</span>
                <span className="tabular-nums text-white">{n}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </aside>
  )
}
