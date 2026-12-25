export const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const
export type Letter = (typeof LETTERS)[number]

export const FREE_INDEX = 12
export const TOTAL_NUMBERS = 75

/** Letra de una bola: B 1-15, I 16-30, N 31-45, G 46-60, O 61-75. */
export function letterFor(n: number): Letter {
  if (!Number.isInteger(n) || n < 1 || n > TOTAL_NUMBERS) throw new RangeError(`Número fuera de rango: ${n}`)
  return LETTERS[Math.floor((n - 1) / 15)]
}

/** "B-12", "O-70"… */
export function formatBall(n: number): string {
  return `${letterFor(n)}-${n}`
}

/** Números de una columna (0 = B … 4 = O). */
export function columnRange(col: number): number[] {
  return Array.from({ length: 15 }, (_, i) => col * 15 + i + 1)
}

/** Reglas del cartón tradicional de 75 bolas. Devuelve la lista de problemas (vacía = válido). */
export function validateCard(card: readonly number[]): string[] {
  const problems: string[] = []
  if (card.length !== 25) return [`El cartón debe tener 25 casillas y tiene ${card.length}`]
  if (card[FREE_INDEX] !== 0) problems.push('La casilla central debe ser LIBRE')
  const seen = new Set<number>()
  card.forEach((n, i) => {
    if (i === FREE_INDEX) return
    const col = i % 5
    const lo = col * 15 + 1
    const hi = col * 15 + 15
    if (n < lo || n > hi) problems.push(`Casilla ${i}: ${n} no pertenece a la columna ${LETTERS[col]} (${lo}-${hi})`)
    if (seen.has(n)) problems.push(`Número repetido: ${n}`)
    seen.add(n)
  })
  return problems
}

export const BALL_STYLES: Record<Letter, { bg: string; ring: string; text: string }> = {
  B: { bg: '#f6d6dc', ring: '#d99aa6', text: '#9c5b68' },
  I: { bg: '#cfe6f2', ring: '#8fbfd8', text: '#4b7891' },
  N: { bg: '#f0e0b8', ring: '#c9a55c', text: '#8a6a2c' },
  G: { bg: '#e5d2ba', ring: '#b99a76', text: '#735a3e' },
  O: { bg: '#e8c3d6', ring: '#c58aa8', text: '#8a4f6d' },
}

export const STATUS_LABEL: Record<string, string> = {
  waiting: 'Esperando',
  in_progress: 'En curso',
  paused: 'En pausa',
  finished: 'Finalizada',
}
