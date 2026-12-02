import { useEffect } from 'react'
import { X } from 'lucide-react'
import JewelryPreview from './JewelryPreview'
import { METALS, STYLES } from '../cv/jewelry'
import type { MetalId, StyleId } from '../types'

interface Props {
  open: boolean
  onClose: () => void
  onPick: (style: StyleId, metal: MetalId) => void
}

export default function Catalog({ open, onClose, onPick }: Props) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Jewelry catalog" className="panel relative max-h-[90vh] w-full max-w-[860px] overflow-y-auto p-6 sm:p-10" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close catalog" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink transition hover:bg-rose-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi">
          <X size={16} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <p className="eyebrow !text-rose">Jewelry Catalog</p>
        <h2 className="mt-1 font-serif text-4xl">Styles &amp; finishes</h2>
        <p className="mt-2 max-w-md font-sans text-xs leading-relaxed text-silver">Choose a piece to apply it to your selected placement. Some placements only support certain styles.</p>
        <div className="mt-8 space-y-8">
          {STYLES.map((s) => (
            <section key={s.id}>
              <h3 className="font-serif text-2xl text-rose-hi">{s.label}</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {METALS.map((m) => (
                  <button key={m.id} type="button" onClick={() => onPick(s.id, m.id)} className="hairline group flex flex-col items-center gap-1 bg-black/40 p-3 transition hover:border-rose focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-hi">
                    <JewelryPreview style={s.id} metal={m.id} size={84} />
                    <span className="eyebrow !text-[9px] group-hover:text-white">{m.label}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
