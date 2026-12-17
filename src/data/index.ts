import type { Catalog, ItemId } from '../types'
import { ingredients } from './ingredients'
import { seasonings } from './seasonings'
import { staples } from './staples'

export { ingredients } from './ingredients'
export { recipes } from './recipes'
export { seasonings } from './seasonings'
export { staples } from './staples'
export { starter } from './starter'

export const catalog: Catalog = { ingredients, staples, seasonings }

export const itemNames: ReadonlyMap<ItemId, string> = new Map<ItemId, string>([
  ...[...ingredients, ...staples, ...seasonings].map(({ id, name }) => [id, name] as const),
  ['water', '水'],
  ['boilWater', 'ゆで水'],
])
