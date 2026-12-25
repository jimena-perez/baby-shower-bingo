import { BALL_STYLES, LETTERS, columnRange } from '../lib/bingo'

type Props = {
  drawn: Set<number>
  last?: number | null
  compact?: boolean
}

/** Tablero de los 75 números organizado por columnas B-I-N-G-O. */
export function NumberBoard({ drawn, last = null, compact = false }: Props) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {LETTERS.map((letter, col) => {
        const s = BALL_STYLES[letter]
        return (
          <div key={letter} className="flex flex-col gap-1 sm:gap-1.5">
            <div
              className="flex items-center justify-center rounded-xl font-display font-bold text-white shadow-sm"
              style={{ background: s.ring, height: compact ? 26 : 34, fontSize: compact ? 15 : 19 }}
            >
              {letter}
            </div>
            {columnRange(col).map((n) => {
              const on = drawn.has(n)
              const isLast = n === last
              return (
                <div
                  key={n}
                  className={`flex items-center justify-center rounded-lg font-bold tabular-nums transition-all duration-500 ${
                    isLast ? 'new-number ring-2 ring-gold-500' : ''
                  }`}
                  style={{
                    height: compact ? 22 : 30,
                    fontSize: compact ? 11 : 14,
                    background: on ? s.bg : 'rgb(255 255 255 / 0.65)',
                    color: on ? s.text : '#c8b6b9',
                    boxShadow: on ? `inset 0 0 0 1.5px ${s.ring}` : 'inset 0 0 0 1px #f3e6e8',
                  }}
                  aria-label={on ? `${letter} ${n}, ya salió` : `${letter} ${n}`}
                >
                  {n}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
