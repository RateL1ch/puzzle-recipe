import { describe, expect, it } from 'vitest'
import type { Amount, Line, Recipe, Servings } from '../types'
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
}

describe('portions (R-08)', () => {
  const counts = [1, 2, 3, 4] as const

  it.each(counts)('returns one exact set of totals for %i servings', count => {
    const result = portions(recipe, count)
    expect(result.total.map(line => line.id)).toEqual(lines.map(line => line.id))
    result.total.forEach(({ amount }, index) => {
      const { n, d } = lines[index].perPerson
      expect(amount.n * (d / amount.d)).toBe(n * count)
    })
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

describe('teaspoon display (tablespoon at 3 or more)', () => {
  function seasoningText(perPerson: Amount, servings: Servings = 1) {
    const line = { id: 's:salt', unit: '小さじ', perPerson } as const
    return portions({ ...recipe, lines: [line] }, servings).total[0].text
  }

  it.each([
    [{ n: 2, d: 1 }, '小さじ2'],
    [{ n: 5, d: 2 }, '小さじ2と1/2'],
    [{ n: 3, d: 1 }, '大さじ1'],
    [{ n: 4, d: 1 }, '大さじ1と小さじ1'],
    [{ n: 6, d: 1 }, '大さじ2'],
    [{ n: 7, d: 1 }, '大さじ2と小さじ1'],
    [{ n: 9, d: 2 }, '大さじ1と小さじ1と1/2'],
  ] as const)('shows %j as %s', (perPerson, text) => {
    expect(seasoningText(perPerson)).toBe(text)
  })

  it('applies the rule to the total for the number of servings', () => {
    expect(seasoningText({ n: 1, d: 1 }, 2)).toBe('小さじ2')
    expect(seasoningText({ n: 1, d: 1 }, 3)).toBe('大さじ1')
    expect(seasoningText({ n: 1, d: 1 }, 4)).toBe('大さじ1と小さじ1')
  })

  it('keeps non-teaspoon units unchanged', () => {
    expect(portions({ ...recipe, lines: [{ id: 's:sugar', unit: 'g', perPerson: { n: 9, d: 1 } }] }, 1).total[0].text)
      .toBe('9 g')
  })
})
