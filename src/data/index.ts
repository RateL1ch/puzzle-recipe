import type { Catalog, ItemId } from '../types.ts'
import type { Recipe } from '../types.ts'
import { ingredients } from './ingredients.ts'
import { recipes as baseRecipes } from './recipes.ts'
import { extraRecipes } from './recipesExtra.ts'
import { seasonings } from './seasonings.ts'
import { staples } from './staples.ts'

export { ingredients } from './ingredients.ts'
export { seasonings } from './seasonings.ts'
export { staples } from './staples.ts'
export { starter } from './starter.ts'

export const recipes: readonly Recipe[] = [...baseRecipes, ...extraRecipes]

export const catalog: Catalog = { ingredients, staples, seasonings }

export const itemNames: ReadonlyMap<ItemId, string> = new Map<ItemId, string>([
  ...[...ingredients, ...staples, ...seasonings].map(({ id, name }) => [id, name] as const),
  ['water', '水'],
  ['boilWater', 'ゆで水'],
])
