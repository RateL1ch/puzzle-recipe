import { describe, expect, it } from 'vitest'
import type { Category, IngredientId, Recipe, RecipeId, SeasoningId, StapleId } from '../types'
import { search, savedRecipes } from './search'

function recipe(id: RecipeId, category: Category, minutes: number, ...ingredients: IngredientId[]): Recipe {
  const seasonings: SeasoningId[] = ['s:oil', 's:salt', 's:soy']
  const staple: StapleId = category === 'udon' || category === 'pasta' || category === 'yakisoba' ? `b:${category}` : 'b:rice'
  return {
    id, name: id, category, minutes, status: '未確認',
    lines: [
      ...ingredients.map(ingredient => ({ id: ingredient, unit: '個' as const, perPerson: { n: 1, d: 1 } })),
      { id: staple, unit: 'g', perPerson: { n: 120, d: 1 } },
      ...seasonings.map(id => ({ id, unit: '小さじ' as const, perPerson: { n: 1, d: 8 } })),
      { id: 'water', unit: 'ml', perPerson: { n: 15, d: 1 } },
      { id: 'boilWater', unit: 'ml', perPerson: { n: 500, d: 1 } },
    ],
    steps: [],
  }
}

const slow = recipe('r:slow', 'rice', 15, 'i:egg')
const fast = recipe('r:fast', 'rice', 5, 'i:egg')
const tied = recipe('r:tied', 'udon', 5, 'i:egg')
const onion = recipe('r:onion', 'rice', 15, 'i:egg', 'i:onion')
const pork = recipe('r:pork', 'yakisoba', 4, 'i:pork')
const tofu = recipe('r:tofu', 'rice', 4, 'i:tofu')
const tooMany = recipe('r:too-many', 'rice', 2, 'i:egg', 'i:pork', 'i:onion')
const recipes = Object.freeze([slow, onion, fast, pork, tied, tofu, tooMany])
const selected = new Set<IngredientId>(['i:egg', 'i:extra'])
const none = new Set<StapleId | SeasoningId>()

describe('search', () => {
  it('R-06 cues selection for every category when nothing is selected', () => {
    expect(search(recipes, new Set(), 'all', none)).toBe('emptySelection')
    expect(search(recipes, new Set(), 'rice', none)).toBe('emptySelection')
  })

  it('R-03/R-04/R-05 groups by missing ingredient count and keeps ties in registration order', () => {
    expect(search(recipes, selected, 'all', none)).toEqual({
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
    expect(search(recipes, selected, 'rice', none)).toEqual({
      ready: [fast, slow],
      almost: [{ recipe: tofu, missingId: 'i:tofu' }, { recipe: onion, missingId: 'i:onion' }],
    })
    expect(search(recipes, selected, 'hotpot', none)).toEqual({ ready: [], almost: [] })
  })

  it('R-12 keeps udon, pasta, and yakisoba as separate categories', () => {
    expect(search(recipes, selected, 'udon', none)).toEqual({ ready: [tied], almost: [] })
    expect(search(recipes, selected, 'pasta', none)).toEqual({ ready: [], almost: [] })
    expect(search(recipes, selected, 'yakisoba', none)).toEqual({
      ready: [],
      almost: [{ recipe: pork, missingId: 'i:pork' }],
    })
  })

  it('R-13 leaves out recipes that need a staple or seasoning the user does not have', () => {
    expect(search(recipes, selected, 'all', new Set<StapleId>(['b:rice']))).toEqual({
      ready: [tied],
      almost: [{ recipe: pork, missingId: 'i:pork' }],
    })
    expect(search(recipes, selected, 'all', new Set<StapleId>(['b:udon']))).toEqual({
      ready: [fast, slow],
      almost: [
        { recipe: pork, missingId: 'i:pork' },
        { recipe: tofu, missingId: 'i:tofu' },
        { recipe: onion, missingId: 'i:onion' },
      ],
    })
    expect(search(recipes, selected, 'all', new Set<SeasoningId>(['s:soy']))).toEqual({ ready: [], almost: [] })
  })

  it('R-09 lists only saved IDs in time order regardless of ingredients or category', () => {
    expect(savedRecipes(recipes, new Set([slow.id, tied.id, fast.id, pork.id, 'r:unknown'])))
      .toEqual([pork, fast, tied, slow])
  })
})
