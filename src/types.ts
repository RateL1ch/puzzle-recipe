// 値の一覧は配列で持ち、型はその配列から作る。JSON を読んだ後の値の検査（src/data/rules.ts）も同じ一覧を使う。
export type Servings = 1 | 2 | 3 | 4

export const groups = ['meat', 'seafood', 'vegetable', 'mushroom', 'eggTofu', 'processed', 'frozen'] as const
export type Group = (typeof groups)[number]
export const heats = ['meat', 'egg', 'seafood', 'other'] as const
export type Heat = (typeof heats)[number]
export const categories = ['rice', 'bread', 'udon', 'pasta', 'yakisoba', 'hotpot'] as const
export type Category = (typeof categories)[number]
export type Filter = 'all' | Category
export const stapleKinds = ['rice', 'noodles', 'bread'] as const
export type StapleKind = (typeof stapleKinds)[number]
export const statuses = ['未確認', '確認済み'] as const
export type Status = (typeof statuses)[number]
export const stages = ['main', 'late', 'top'] as const
export type Stage = (typeof stages)[number]
export const seasoningUnits = ['小さじ', 'ml', 'g'] as const
export type SeasoningUnit = (typeof seasoningUnits)[number]

export type IngredientId = `i:${string}`
export type StapleId = `b:${string}`
export type SeasoningId = `s:${string}`
export type RecipeId = `r:${string}`
export type WaterId = 'water' | 'boilWater'
export type FoodId = IngredientId | StapleId | SeasoningId
export type ItemId = FoodId | WaterId

export const allergens = [
  'えび', 'カシューナッツ', 'かに', 'くるみ', '小麦', 'そば', '卵', '乳', '落花生',
  'アーモンド', 'あわび', 'いか', 'いくら', 'オレンジ', 'キウイフルーツ',
  '牛肉', 'ごま', 'さけ', 'さば', '大豆', '鶏肉', 'バナナ', 'ピスタチオ',
  '豚肉', 'マカダミアナッツ', 'もも', 'やまいも', 'りんご', 'ゼラチン',
] as const
export type Allergen = (typeof allergens)[number]

export type Food<I extends FoodId> = Readonly<{
  id: I
  name: string
  allergens: readonly Allergen[]
  possible: readonly Allergen[]
  spec?: string
}>
export type Ingredient = Food<IngredientId> & Readonly<{
  group: Group
  heat: Heat
}>
export type Staple = Food<StapleId> & Readonly<{ kind: StapleKind }>
export type Seasoning = Food<SeasoningId>
export type Catalog = Readonly<{
  ingredients: readonly Ingredient[]
  staples: readonly Staple[]
  seasonings: readonly Seasoning[]
}>

export type Amount = Readonly<{ n: number, d: number }>
export type Line = Readonly<(
  | { id: IngredientId, unit: 'g' | '個' }
  | { id: StapleId, unit: 'g' }
  | { id: SeasoningId, unit: SeasoningUnit }
  | { id: WaterId, unit: 'ml' }
) & { perPerson: Amount }>
export type Part =
  | string
  | Readonly<{ use: ItemId }>
  | Readonly<{ check: IngredientId, state: string }>
export type Step = readonly Part[]
export type Recipe = Readonly<{
  id: RecipeId
  name: string
  category: Category
  minutes: number
  status: Status
  lines: readonly Line[]
  steps: readonly Step[]
}>
export type Preferences = Readonly<{
  selected: ReadonlySet<IngredientId>
  absent: ReadonlySet<StapleId | SeasoningId>
  saved: ReadonlySet<RecipeId>
  favorites: ReadonlySet<IngredientId>
  servings: Servings
  category: Filter
}>
