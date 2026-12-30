import type { IngredientId, SeasoningId, StapleId } from '../types.ts'
import data from '../../data/starter.json' with { type: 'json' }

// 「まずそろえる」の一覧。名前は持たず、ID からカタログの名前を引く。
// JSON は型を持たない。ID の形と存在は src/data/rules.ts の検査（data.test.ts）で確かめる。
export const starter = data as unknown as {
  ingredients: readonly IngredientId[]
  seasonings: readonly SeasoningId[]
  staples: readonly StapleId[]
}
