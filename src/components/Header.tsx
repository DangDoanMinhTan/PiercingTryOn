import { Menu } from 'lucide-react'
import Monogram from './Monogram'

export default function Header({ compact, onMenu }: { compact?: boolean; onMenu: () => void }) {
  return (
    <header className="relative z-20 flex justify-center px-4 pt-5 sm:pt-7">
      <div className="flex flex-col items-center text-center">
        <Monogram size={compact ? 56 : 108} />
        <h1 className={`font-serif font-medium uppercase leading-none tracking-[0.12em] text-white ${compact ? 'mt-1 text-2xl' : 'mt-2 text-4xl sm:text-[44px]'}`}>
          Aurelia Atelier
        </h1>
        <p className={`font-sans uppercase tracking-[0.5em] text-rose ${compact ? 'mt-1 text-[8px]' : 'mt-2 text-[10px]'}`}>Virtual Piercing Studio</p>
      </div>
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open navigation"
        className="absolute right-4 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink transition hover:bg-rose-hi focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-hi sm:right-8 sm:top-7"
      >
        <Menu size={16} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </header>
  )
}
