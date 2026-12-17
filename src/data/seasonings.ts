import type { Seasoning } from '../types'

export const seasonings = [
  { id: 's:soy', name: '醤油', allergens: ['小麦', '大豆'], possible: [], spec: 'こいくち醤油（小麦使用）' },
  { id: 's:miso', name: '味噌', allergens: ['大豆'], possible: ['小麦', '乳', 'さば'], spec: '米味噌を想定' },
  { id: 's:salt', name: '塩', allergens: [], possible: [], spec: '食塩（味付き塩を除く）' },
  { id: 's:pepper', name: 'こしょう', allergens: [], possible: [], spec: 'こしょう単体（塩こしょうを除く）' },
  { id: 's:sugar', name: '砂糖', allergens: [], possible: [], spec: '上白糖' },
  { id: 's:oil', name: 'サラダ油', allergens: [], possible: ['大豆'], spec: '食用調合油またはなたね油' },
  { id: 's:dashi', name: '和風だし', allergens: [], possible: ['小麦', '乳', 'さば', '大豆'], spec: '顆粒' },
  { id: 's:mentsuyu', name: 'めんつゆ', allergens: ['小麦', '大豆'], possible: ['さば'], spec: '小麦・大豆を使う3倍濃縮のかつおつゆ（肉つゆなどの専用つゆを除く）' },
  { id: 's:sesame-oil', name: 'ごま油', allergens: ['ごま'], possible: [], spec: '純正ごま油（調合ごま油を除く）' },
  { id: 's:chicken-stock', name: '鶏がらスープの素', allergens: ['鶏肉'], possible: ['小麦', '乳', 'ごま', '大豆', '豚肉'], spec: '顆粒' },
  { id: 's:mayonnaise', name: 'マヨネーズ', allergens: ['卵'], possible: ['乳', '大豆'], spec: '市販のマヨネーズ（卵を使うもの）' },
  { id: 's:ketchup', name: 'ケチャップ', allergens: [], possible: [], spec: 'トマトケチャップ' },
  { id: 's:butter', name: 'バター', allergens: ['乳'], possible: [], spec: '無塩バター' },
] as const satisfies readonly Seasoning[]
