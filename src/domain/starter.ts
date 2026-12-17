import type { ItemId, Recipe } from '../types'

// 水は家にあるものとして数えるので、判定の対象から外す。
const water: ReadonlySet<ItemId> = new Set<ItemId>(['water', 'boilWater'])

// 分量表の材料（水以外）がすべて owned に入っている料理を、調理時間の短い順に返す。
export function makeableWith(recipes: readonly Recipe[], owned: ReadonlySet<ItemId>): Recipe[] {
  return recipes
    .filter(recipe => recipe.lines.every(({ id }) => water.has(id) || owned.has(id)))
    .sort((a, b) => a.minutes - b.minutes)
}
