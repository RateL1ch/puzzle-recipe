import type { IngredientId, SeasoningId, StapleId } from '../types'

// 「まずそろえる」の一覧。名前は持たず、ID からカタログの名前を引く。
export const starter = {
  ingredients: [
    'i:chicken', 'i:mince', 'i:onion', 'i:carrot', 'i:potato', 'i:napa-cabbage', 'i:egg', 'i:tofu',
  ] as const satisfies readonly IngredientId[],
  seasonings: [
    's:soy', 's:miso', 's:salt', 's:pepper', 's:sugar', 's:oil', 's:dashi',
  ] as const satisfies readonly SeasoningId[],
  staples: ['b:rice'] as const satisfies readonly StapleId[],
}
