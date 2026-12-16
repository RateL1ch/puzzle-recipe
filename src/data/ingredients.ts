import type { Ingredient } from '../types'

export const ingredients = [
  { id: 'i:pork', name: '豚こま', group: 'meat', heat: 'meat', allergens: ['豚肉'], possible: [], spec: '味付けなし' },
  { id: 'i:chicken', name: '鶏もも', group: 'meat', heat: 'meat', allergens: ['鶏肉'], possible: [], spec: '骨なし・味付けなし' },
  { id: 'i:mince', name: 'ひき肉', group: 'meat', heat: 'meat', allergens: [], possible: ['牛肉', '鶏肉', '豚肉'], spec: '味付け・つなぎなし。牛・豚・鶏またはその合いびき' },
  { id: 'i:cabbage', name: 'キャベツ', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:onion', name: '玉ねぎ', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:sprouts', name: 'もやし', group: 'vegetable', heat: 'other', allergens: [], possible: ['大豆'], spec: '緑豆もやしを想定' },
  { id: 'i:carrot', name: 'にんじん', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:potato', name: 'じゃがいも', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:komatsuna', name: '小松菜', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:green-onion', name: '長ねぎ', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:napa-cabbage', name: '白菜', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:green-pepper', name: 'ピーマン', group: 'vegetable', heat: 'other', allergens: [], possible: [], spec: '生' },
  { id: 'i:shimeji', name: 'しめじ', group: 'mushroom', heat: 'other', allergens: [], possible: [], spec: '生のぶなしめじ' },
  { id: 'i:egg', name: '卵', group: 'eggTofu', heat: 'egg', allergens: ['卵'], possible: [], spec: '鶏卵' },
  { id: 'i:tofu', name: '豆腐', group: 'eggTofu', heat: 'other', allergens: ['大豆'], possible: [], spec: '具や味付けのない木綿豆腐' },
] as const satisfies readonly Ingredient[]
