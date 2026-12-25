import type { ReactNode } from 'react'
import { go } from '../lib/router'

/** Barra superior con un botón grande y claro para volver al inicio. */
export function BackBar({ right, label = 'Volver al inicio' }: { right?: ReactNode; label?: string }) {
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-3 flex items-center justify-between gap-3 bg-cream/85 px-4 py-2 backdrop-blur-md">
      <button
        onClick={() => go('home')}
        className="inline-flex items-center gap-2 rounded-full border-2 border-rose-300 bg-white px-4 py-2.5 text-base font-extrabold text-rose-600 shadow-sm transition hover:bg-blush-100 active:scale-95"
        aria-label={label}
      >
        <span aria-hidden className="text-xl leading-none">←</span>
        {label}
      </button>
      {right}
    </div>
  )
}
