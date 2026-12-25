import { useMemo, type CSSProperties } from 'react'
import { BALL_STYLES, formatBall, letterFor } from '../lib/bingo'
import { Ball } from './Ball'
import { Star } from './Decorations'

export type TombolaPhase = 'idle' | 'spinning' | 'reveal'

type Props = {
  phase: TombolaPhase
  current: number | null
  remaining: number[]
}

// Posiciones fijas (pseudoaleatorias) para las bolitas dentro del globo.
function layout(count: number) {
  const out: { x: number; y: number; j: number[] }[] = []
  let seed = 7
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
  for (let i = 0; i < count; i++) {
    // Se acomodan en la mitad de abajo, como bolas en reposo.
    const angle = Math.PI * (0.08 + 0.84 * rnd())
    const radius = 22 + 52 * Math.sqrt(rnd())
    const x = 50 + Math.cos(angle) * radius * 0.92
    const y = 52 + Math.sin(angle) * radius * 0.62 + (i % 3) * 2
    out.push({ x, y, j: [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()].map((v) => (v - 0.5) * 120) })
  }
  return out
}

export function Tombola({ phase, current, remaining }: Props) {
  const shown = useMemo(() => remaining.slice(0, 20), [remaining])
  const spots = useMemo(() => layout(20), [])
  const spinning = phase === 'spinning'

  return (
    <div className="flex w-full flex-col items-center">
      {/* Globo */}
      <div className="relative" style={{ width: 'min(78vw, 300px)', aspectRatio: '1 / 1.12' }}>
        {/* Soporte */}
        <div className="absolute bottom-0 left-1/2 h-[14%] w-[62%] -translate-x-1/2 rounded-t-[40%] rounded-b-2xl bg-gradient-to-b from-gold-300 to-gold-500 shadow-gold" />
        <div className="absolute bottom-[12%] left-1/2 h-[12%] w-[10%] -translate-x-1/2 bg-gradient-to-b from-gold-400 to-gold-500" />

        {/* Manivela: rueda que gira sobre su propio eje */}
        <div className="absolute right-[-3%] top-[36%] h-[15%] w-[15%]">
          <div className="absolute left-[-30%] top-1/2 h-1.5 w-[60%] -translate-y-1/2 rounded-full bg-gold-500" />
          <div
            className="absolute inset-0 rounded-full border-4 border-gold-400 bg-cream shadow"
            style={{ animation: spinning ? 'tombola-spin 0.6s linear infinite' : undefined }}
          >
            <div className="absolute left-1/2 top-1/2 h-[70%] w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400" />
            <div className="absolute left-1/2 top-[8%] h-3 w-3 -translate-x-1/2 rounded-full bg-rose-400" />
          </div>
        </div>

        {/* Esfera de vidrio */}
        <div
          className="absolute left-0 right-0 top-0 mx-auto aspect-square w-[88%] overflow-hidden rounded-full"
          style={{
            background: 'radial-gradient(circle at 35% 28%, rgb(255 255 255 / 0.95), rgb(253 234 238 / 0.55) 45%, rgb(207 230 242 / 0.45) 100%)',
            boxShadow: 'inset 0 0 0 6px #e6cf9a, inset 0 0 0 9px #fff, 0 18px 40px -18px rgb(176 111 124 / 0.6), inset 0 -20px 40px rgb(207 230 242 / 0.6)',
            animation: spinning ? 'tombola-wobble 0.35s ease-in-out infinite' : undefined,
          }}
        >
          {/* Barras de la jaula */}
          <div className="absolute inset-0" style={{ animation: spinning ? 'tombola-spin 0.9s linear infinite' : undefined }}>
            {[0, 45, 90, 135].map((deg) => (
              <div key={deg} className="absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 bg-gold-300/45" style={{ transform: `rotate(${deg}deg)` }} />
            ))}
            {/* Bolitas */}
            {shown.map((n, i) => {
              const s = BALL_STYLES[letterFor(n)]
              const sp = spots[i]
              const style = {
                left: `${sp.x}%`,
                top: `${sp.y}%`,
                background: `radial-gradient(circle at 35% 30%, #fff, ${s.bg} 55%, ${s.ring})`,
                '--jx1': `${sp.j[0]}%`,
                '--jy1': `${sp.j[1]}%`,
                '--jx2': `${sp.j[2]}%`,
                '--jy2': `${sp.j[3]}%`,
                '--jx3': `${sp.j[4]}%`,
                '--jy3': `${sp.j[5]}%`,
                animation: spinning
                  ? `ball-jumble ${0.5 + (i % 5) * 0.08}s ease-in-out ${-(i % 4) * 0.1}s infinite`
                  : `ball-idle ${2.4 + (i % 4) * 0.3}s ease-in-out ${-(i % 6) * 0.4}s infinite`,
              } as CSSProperties
              return <div key={n} className="absolute h-[11%] w-[11%] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-sm" style={style} />
            })}
          </div>
          {/* Brillo del vidrio */}
          <div className="pointer-events-none absolute left-[16%] top-[10%] h-[26%] w-[18%] rotate-[-30deg] rounded-full bg-white/60 blur-[2px]" />
          {remaining.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-8 text-center font-display text-lg font-bold text-rose-500">
              ¡Ya no quedan bolas!
            </div>
          )}
        </div>

        {/* Salida */}
        <div className="absolute left-1/2 top-[84%] h-[6%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-b-full bg-gold-400/80" />
      </div>

      {/* Bola revelada */}
      <div className="relative mb-4 mt-2 flex min-h-[290px] flex-col items-center justify-start" aria-live="assertive">
        {phase === 'reveal' && current != null ? (
          <div key={current} className="flex flex-col items-center">
            <div className="relative" style={{ animation: 'ball-reveal 0.9s cubic-bezier(0.22, 1, 0.36, 1) both' }}>
              <Ball n={current} size={168} />
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="absolute"
                  style={{
                    left: ['-10%', '96%', '-6%', '92%'][i],
                    top: ['6%', '2%', '78%', '74%'][i],
                    animation: `sparkle 1.2s ease-out ${0.5 + i * 0.12}s both`,
                  }}
                >
                  <Star size={22} />
                </span>
              ))}
            </div>
            <p className="mt-3 animate-fade-up font-display text-5xl font-bold tracking-wide text-cocoa" style={{ animationDelay: '0.45s' }}>
              {formatBall(current)}
            </p>
          </div>
        ) : phase === 'spinning' ? (
          <p className="mt-16 animate-pulse-soft font-display text-2xl font-semibold text-rose-500">Mezclando las bolas…</p>
        ) : (
          <p className="mt-16 text-center font-semibold text-cocoa-soft">Presiona «Sacar número» para girar la tómbola</p>
        )}
      </div>
    </div>
  )
}
