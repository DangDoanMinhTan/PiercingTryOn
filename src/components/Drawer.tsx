import { useEffect } from 'react'
import { X } from 'lucide-react'
import Monogram from './Monogram'

export type NavId = 'studio' | 'stats' | 'catalog' | 'upload'
const ITEMS: { id: NavId; label: string; note: string }[] = [
  { id: 'studio', label: 'Studio', note: 'Live try-on' },
  { id: 'stats', label: 'Live Statistics', note: 'Tracking & session' },
  { id: 'catalog', label: 'Jewelry Catalog', note: 'Styles & finishes' },
  { id: 'upload', label: 'Upload Photo', note: 'Try on a portrait' },
]

interface Props {
  open: boolean
  active: NavId | null
  activeCount: number
  captures: number
  onClose: () => void
  onNav: (id: NavId) => void
}

export default function Drawer({ open, active, activeCount, captures, onClose, onNav }: Props) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        aria-hidden={!open}
        {...(open ? {} : { inert: '' })}
        className={`fixed right-0 top-0 z-50 flex h-full w-[min(380px,92vw)] flex-col border-l border-rose/25 bg-card px-8 py-8 transition-transform duration-500 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute right-4 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink transition hover:bg-rose-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi"
        >
          <X size={16} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <div className="mb-8 mt-2 flex flex-col items-start">
          <Monogram size={64} />
          <p className="mt-2 font-serif text-2xl uppercase tracking-[0.12em]">Aurelia Atelier</p>
        </div>
        <nav className="flex flex-col">
          {ITEMS.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => onNav(it.id)}
              aria-current={active === it.id ? 'page' : undefined}
              className="group border-b border-rose/20 py-5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi"
            >
              <span className={`block font-serif text-3xl leading-none transition group-hover:text-rose-hi ${active === it.id ? 'text-rose-hi' : 'text-white'}`}>{it.label}</span>
              <span className="eyebrow mt-2 block !text-[9px]">{it.note}</span>
            </button>
          ))}
        </nav>
        <div className="mt-auto grid grid-cols-2 gap-3 pt-8">
          <div className="hairline p-3">
            <p className="font-serif text-3xl text-rose-hi">{activeCount}</p>
            <p className="eyebrow !text-[9px]">Active piercings</p>
          </div>
          <div className="hairline p-3">
            <p className="font-serif text-3xl text-rose-hi">{captures}</p>
            <p className="eyebrow !text-[9px]">Looks captured</p>
          </div>
        </div>
      </aside>
    </>
  )
}
