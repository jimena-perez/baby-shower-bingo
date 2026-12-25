import type { Connection } from '../hooks/useLiveGame'
import { STATUS_LABEL } from '../lib/bingo'

export function ConnectionBadge({ connection }: { connection: Connection }) {
  const map = {
    online: { dot: 'bg-emerald-400', text: 'En vivo', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    connecting: { dot: 'bg-gold-400 animate-pulse-soft', text: 'Conectando…', cls: 'text-gold-600 bg-gold-200/40 border-gold-300' },
    offline: { dot: 'bg-rose-500 animate-pulse-soft', text: 'Sin conexión', cls: 'text-rose-600 bg-blush-100 border-rose-300' },
  }[connection]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${map.cls}`} role="status">
      <span className={`h-2 w-2 rounded-full ${map.dot}`} />
      {map.text}
    </span>
  )
}

export function OfflineBanner({ connection }: { connection: Connection }) {
  if (connection !== 'offline') return null
  return (
    <div className="animate-fade-up rounded-2xl border border-rose-300 bg-blush-100 px-4 py-3 text-center text-sm font-semibold text-rose-600" role="alert">
      Perdimos la conexión. Tus marcas están guardadas en este celular; en cuanto vuelva el internet
      se actualizan los números solos.
    </div>
  )
}

export function GameStatusPill({ status }: { status: string }) {
  const cls: Record<string, string> = {
    waiting: 'bg-sky-100 text-cocoa border-sky-300',
    in_progress: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    paused: 'bg-gold-200/50 text-gold-600 border-gold-300',
    finished: 'bg-blush-100 text-rose-600 border-rose-300',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold tracking-wide uppercase ${cls[status] ?? ''}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}

export function Spinner({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-cocoa-soft" role="status">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 rounded-full border-4 border-blush-200" />
        <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-gold-500" />
      </div>
      <p className="font-semibold">{label}</p>
    </div>
  )
}
