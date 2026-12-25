import { BALL_STYLES, letterFor } from '../lib/bingo'

type Props = {
  n: number
  size?: number
  className?: string
  /** Muestra la letra arriba del número. */
  withLetter?: boolean
}

/** Bola de bingo con su letra, en el color pastel de su columna. */
export function Ball({ n, size = 56, className = '', withLetter = true }: Props) {
  const letter = letterFor(n)
  const s = BALL_STYLES[letter]
  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${s.bg} 42%, ${s.ring} 100%)`,
        boxShadow: `inset -${size * 0.06}px -${size * 0.08}px ${size * 0.18}px rgb(0 0 0 / 0.08), 0 ${size * 0.08}px ${size * 0.2}px -${size * 0.06}px rgb(91 65 72 / 0.35)`,
      }}
      aria-label={`${letter} ${n}`}
    >
      <div
        className="flex flex-col items-center justify-center rounded-full bg-white/95 leading-none"
        style={{ width: size * 0.66, height: size * 0.66, color: s.text, boxShadow: `inset 0 0 0 ${Math.max(1, size * 0.025)}px ${s.ring}55` }}
      >
        {withLetter && (
          <span className="font-display font-bold" style={{ fontSize: size * 0.17 }}>
            {letter}
          </span>
        )}
        <span className="font-sans font-extrabold tabular-nums" style={{ fontSize: withLetter ? size * 0.26 : size * 0.32 }}>
          {n}
        </span>
      </div>
    </div>
  )
}
