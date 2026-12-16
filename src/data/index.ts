import type { Catalog, ItemId } from '../types'
import { allergenOrder } from './allergens'
import { ingredients } from './ingredients'
import { seasonings } from './seasonings'
import { staples } from './staples'

export { allergyOf, allergenNotice, allergenOrder } from './allergens'
export { ingredients } from './ingredients'
export { recipes } from './recipes'
export { seasonings } from './seasonings'
export { staples } from './staples'

export const catalog: Catalog = { ingredients, staples, seasonings, allergenOrder }

export const itemNames: ReadonlyMap<ItemId, string> = new Map<ItemId, string>([
  ...[...ingredients, ...staples, ...seasonings].map(({ id, name }) => [id, name] as const),
  ['water', '水'],
  ['boilWater', 'ゆで水'],
])
