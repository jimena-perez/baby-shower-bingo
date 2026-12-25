import { describe, expect, it } from 'vitest'
import { formatBall, letterFor, validateCard } from '../src/lib/bingo'

describe('letras de las bolas', () => {
  it('asigna la letra correcta en los bordes de cada columna', () => {
    expect([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letterFor)).toEqual(['B', 'B', 'I', 'I', 'N', 'N', 'G', 'G', 'O', 'O'])
    expect(formatBall(12)).toBe('B-12')
    expect(formatBall(70)).toBe('O-70')
    expect(() => letterFor(0)).toThrow()
    expect(() => letterFor(76)).toThrow()
  })
})

describe('validación de cartones', () => {
  const good = [1, 16, 31, 46, 61, 2, 17, 32, 47, 62, 3, 18, 0, 48, 63, 4, 19, 34, 49, 64, 5, 20, 35, 50, 65]
  it('acepta un cartón válido', () => expect(validateCard(good)).toEqual([]))
  it('detecta un número fuera de su columna', () => {
    const bad = [...good]
    bad[0] = 20
    expect(validateCard(bad).length).toBeGreaterThan(0)
  })
  it('exige la casilla central libre', () => {
    const bad = [...good]
    bad[12] = 33
    expect(validateCard(bad)).toContain('La casilla central debe ser LIBRE')
  })
})
