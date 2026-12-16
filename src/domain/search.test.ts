import { describe, expect, it } from 'vitest'
import type { Category, IngredientId, Recipe, RecipeId, SeasoningId } from '../types'
import { search, savedRecipes } from './search'

function recipe(id: RecipeId, category: Category, minutes: number, ...ingredients: IngredientId[]): Recipe {
  const seasonings: SeasoningId[] = ['s:oil', 's:salt', 's:soy']
  return {
    id, name: id, category, minutes, status: '未確認',
    lines: [
      ...ingredients.map(ingredient => ({ id: ingredient, unit: '個' as const, perPerson: { n: 1, d: 1 } })),
      { id: category === 'noodles' ? 'b:noodles' : 'b:rice', unit: 'g', perPerson: { n: 120, d: 1 } },
      ...seasonings.map(id => ({ id, unit: '小さじ' as const, perPerson: { n: 1, d: 8 } })),
      { id: 'water', unit: 'ml', perPerson: { n: 15, d: 1 } },
      { id: 'boilWater', unit: 'ml', perPerson: { n: 500, d: 1 } },
    ],
    steps: [],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  }
}

const slow = recipe('r:slow', 'rice', 15, 'i:egg')
const fast = recipe('r:fast', 'rice', 5, 'i:egg')
const tied = recipe('r:tied', 'noodles', 5, 'i:egg')
const onion = recipe('r:onion', 'rice', 15, 'i:egg', 'i:onion')
const pork = recipe('r:pork', 'noodles', 4, 'i:pork')
const tofu = recipe('r:tofu', 'rice', 4, 'i:tofu')
const tooMany = recipe('r:too-many', 'rice', 2, 'i:egg', 'i:pork', 'i:onion')
const recipes = Object.freeze([slow, onion, fast, pork, tied, tofu, tooMany])
const selected = new Set<IngredientId>(['i:egg', 'i:extra'])

describe('search', () => {
  it('R-06 cues selection for every category when nothing is selected', () => {
    expect(search(recipes, new Set(), 'all')).toBe('emptySelection')
    expect(search(recipes, new Set(), 'rice')).toBe('emptySelection')
  })

  it('R-03/R-04/R-05 groups by missing ingredient count and keeps ties in registration order', () => {
    expect(search(recipes, selected, 'all')).toEqual({
      ready: [fast, tied, slow],
      almost: [
        { recipe: pork, missingId: 'i:pork' },
        { recipe: tofu, missingId: 'i:tofu' },
        { recipe: onion, missingId: 'i:onion' },
      ],
    })
    expect([...selected]).toEqual(['i:egg', 'i:extra'])
  })

  it('R-11 filters both groups and distinguishes no matches from no selection', () => {
    expect(search(recipes, selected, 'rice')).toEqual({
      ready: [fast, slow],
      almost: [{ recipe: tofu, missingId: 'i:tofu' }, { recipe: onion, missingId: 'i:onion' }],
    })
    expect(search(recipes, selected, 'hotpot')).toEqual({ ready: [], almost: [] })
  })

  it('R-09 lists only saved IDs in time order regardless of ingredients or category', () => {
    expect(savedRecipes(recipes, new Set([slow.id, tied.id, fast.id, pork.id, 'r:unknown'])))
      .toEqual([pork, fast, tied, slow])
  })
})
