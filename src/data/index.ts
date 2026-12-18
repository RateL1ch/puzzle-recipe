import type { Catalog, ItemId } from '../types'
import type { Recipe } from '../types'
import { ingredients } from './ingredients'
import { recipes as baseRecipes } from './recipes'
import { extraRecipes } from './recipesExtra'
import { seasonings } from './seasonings'
import { staples } from './staples'

export { ingredients } from './ingredients'
export { seasonings } from './seasonings'
export { staples } from './staples'
export { starter } from './starter'

export const recipes: readonly Recipe[] = [...baseRecipes, ...extraRecipes]

export const catalog: Catalog = { ingredients, staples, seasonings }

export const itemNames: ReadonlyMap<ItemId, string> = new Map<ItemId, string>([
  ...[...ingredients, ...staples, ...seasonings].map(({ id, name }) => [id, name] as const),
  ['water', '水'],
  ['boilWater', 'ゆで水'],
])
