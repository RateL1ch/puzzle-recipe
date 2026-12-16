import { describe, expect, it } from 'vitest'
import type { Line, Recipe, Servings } from '../types'
import { portions } from './portions'

const lines = [
  { id: 'i:pork', unit: 'g', perPerson: { n: 120, d: 1 } },
  { id: 'i:egg', unit: '個', perPerson: { n: 2, d: 1 } },
  { id: 'b:rice', unit: 'g', perPerson: { n: 100, d: 1 } },
  { id: 'water', unit: 'ml', perPerson: { n: 15, d: 1 } },
  { id: 's:salt', unit: '小さじ', perPerson: { n: 1, d: 8 } },
  { id: 's:soy', unit: '小さじ', perPerson: { n: 1, d: 4 } },
  { id: 's:oil', unit: '小さじ', perPerson: { n: 1, d: 2 } },
  { id: 's:sugar', unit: 'g', perPerson: { n: 1, d: 3 } },
  { id: 's:stock', unit: 'ml', perPerson: { n: 1, d: Number.MAX_SAFE_INTEGER } },
] as const satisfies readonly Line[]

const recipe: Recipe = {
  id: 'r:test', name: 'テスト料理', category: 'rice', minutes: 10, status: '未確認', lines,
  steps: [],
  cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }, { kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
}

describe('portions (R-08)', () => {
  const counts = [1, 2, 3, 4] as const

  it.each([1, 2] as const)('calculates exact totals and batches with limit %i', maxPerBatch => {
    const expected = maxPerBatch === 1 ? [[1], [1, 1], [1, 1, 1], [1, 1, 1, 1]] : [[1], [2], [2, 1], [2, 2]]
    const input = { ...recipe, cooking: { ...recipe.cooking, maxPerBatch } }
    for (const count of counts) {
      const result = portions(input, count)
      expect(result.batches.map(batch => batch.servings)).toEqual(expected[count - 1])
      expect(result.vessels).toEqual(recipe.cooking.vessels)
      expect(result.single).toEqual(portions(input, 1).total)
      expect(result.total.map(line => line.id)).toEqual(lines.map(line => line.id))
      result.total.forEach(({ amount }, index) => {
        const sumWithOriginalDenominator = result.batches.reduce((sum, batch) => {
          const current = batch.lines[index].amount
          return sum + current.n * (lines[index].perPerson.d / current.d)
        }, 0)
        const { n, d } = lines[index].perPerson
        expect(sumWithOriginalDenominator).toBe(n * count)
        expect(amount.n * (d / amount.d)).toBe(sumWithOriginalDenominator)
      })
    }
  })

  it.each([
    [1, '小さじ1/8', '小さじ1/4', '小さじ1/2'],
    [2, '小さじ1/4', '小さじ1/2', '小さじ1'],
    [3, '小さじ3/8', '小さじ3/4', '小さじ1と1/2'],
    [4, '小さじ1/2', '小さじ1', '小さじ2'],
  ] as const)('formats %i servings without rounding', (count, salt, soy, oil) => {
    expect(portions(recipe, count).total.map(line => line.text)).toEqual([
      `${120 * count} g`, `${2 * count}個`, `${100 * count} g`, `${15 * count} ml`,
      salt, soy, oil, ['1/3 g', '2/3 g', '1 g', '1と1/3 g'][count - 1],
      `${count}/${Number.MAX_SAFE_INTEGER} ml`,
    ])
  })

  it('sets the seasoning warning only for 3 or 4 servings with seasoning', () => {
    expect(counts.map(count => portions(recipe, count).seasoningWarning)).toEqual([false, false, true, true])
    expect(portions({ ...recipe, lines: lines.slice(0, 4) }, 4).seasoningWarning).toBe(false)
  })

  it.each([
    { n: 0, d: 1 }, { n: -1, d: 1 }, { n: 1.5, d: 1 }, { n: Infinity, d: 1 },
    { n: 1, d: 0 }, { n: 1, d: -1 }, { n: 1, d: 1.5 }, { n: 1, d: NaN },
    { n: Number.MAX_SAFE_INTEGER, d: 1 }, { n: 1, d: Number.MAX_SAFE_INTEGER + 1 },
  ])('rejects invalid rational amounts (%j)', perPerson => {
    expect(() => portions({ ...recipe, lines: [{ ...lines[4], perPerson }] }, 1)).toThrow(RangeError)
  })

  it('rejects fractional non-seasoning amounts and out-of-range servings', () => {
    for (const line of lines.slice(0, 4)) {
      expect(() => portions({ ...recipe, lines: [{ ...line, perPerson: { n: 1, d: 2 } }] }, 1))
        .toThrow(RangeError)
    }
    expect(() => portions(recipe, 5 as Servings)).toThrow(RangeError)
  })
})
