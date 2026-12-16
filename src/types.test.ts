import { describe, expect, it } from 'vitest'
import type { Ingredient, IngredientId, Line, Part, Step } from './types'

const steps = [
  [{ use: 'i:egg' }, 'を溶き、', { use: 's:soy' }, 'と', { use: 's:sugar' }, 'を混ぜる。'],
  [{ use: 's:oil' }, 'を中火で熱し、先ほどの液を加えて混ぜる。',
    { check: 'i:egg', state: '全体が固まり、液状の部分がなくなるまで炒める。' }],
  ['温かい', { use: 'b:rice' }, 'に盛る。'],
] as const satisfies readonly Step[]

const takeIngredient = (id: IngredientId): IngredientId => id

describe('types', () => {
  it('食材は種類の接頭辞付き ID だけを受け付ける', () => {
    const egg: Ingredient = {
      id: 'i:egg',
      name: '卵',
      group: 'eggTofu',
      heat: 'egg',
      allergens: ['卵'],
      possible: [],
    }

    expect(takeIngredient(egg.id)).toBe('i:egg')
    // @ts-expect-error 接頭辞のない ID は食材として扱えない
    takeIngredient('r:egg')
  })

  it('分量行は単位と ID の組み合わせを型で絞る', () => {
    const lines: readonly Line[] = [
      { id: 'i:egg', unit: '個', perPerson: { n: 2, d: 1 } },
      { id: 'water', unit: 'ml', perPerson: { n: 15, d: 1 } },
      // @ts-expect-error 食材に ml は使えない
      { id: 'i:egg', unit: 'ml', perPerson: { n: 15, d: 1 } },
    ]

    expect(lines).toHaveLength(3)
  })

  it('手順は use と check を型どおりに書け、ID を取り出せる', () => {
    const used: string[] = []
    const checked: string[] = []
    for (const step of steps) {
      for (const part of step as readonly Part[]) {
        if (typeof part === 'string') continue
        if ('use' in part) used.push(part.use)
        if ('check' in part) checked.push(part.check)
      }
    }

    expect(used).toEqual(['i:egg', 's:soy', 's:sugar', 's:oil', 'b:rice'])
    expect(checked).toEqual(['i:egg'])
  })
})
