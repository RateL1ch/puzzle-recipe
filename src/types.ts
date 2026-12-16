export type Servings = 1 | 2 | 3 | 4
export type Group = 'meat' | 'vegetable' | 'mushroom' | 'eggTofu'
export type Category = 'rice' | 'noodles' | 'hotpot'
export type Filter = 'all' | Category
export type IngredientId = `i:${string}`
export type StapleId = `b:${string}`
export type SeasoningId = `s:${string}`
export type RecipeId = `r:${string}`
export type WaterId = 'water' | 'boilWater'
export type FoodId = IngredientId | StapleId | SeasoningId
export type ItemId = FoodId | WaterId

export type Allergen =
  | 'えび' | 'カシューナッツ' | 'かに' | 'くるみ' | '小麦' | 'そば' | '卵' | '乳' | '落花生'
  | 'アーモンド' | 'あわび' | 'いか' | 'いくら' | 'オレンジ' | 'キウイフルーツ'
  | '牛肉' | 'ごま' | 'さけ' | 'さば' | '大豆' | '鶏肉' | 'バナナ' | 'ピスタチオ'
  | '豚肉' | 'マカダミアナッツ' | 'もも' | 'やまいも' | 'りんご' | 'ゼラチン'

export type Food<I extends FoodId> = Readonly<{
  id: I
  name: string
  allergens: readonly Allergen[]
  possible: readonly Allergen[]
  spec?: string
}>
export type Ingredient = Food<IngredientId> & Readonly<{
  group: Group
  heat: 'meat' | 'egg' | 'other'
}>
export type Staple = Food<StapleId> & Readonly<{ kind: 'rice' | 'noodles' }>
export type Seasoning = Food<SeasoningId>
export type Catalog = Readonly<{
  ingredients: readonly Ingredient[]
  staples: readonly Staple[]
  seasonings: readonly Seasoning[]
  allergenOrder: readonly Allergen[]
}>

export type Amount = Readonly<{ n: number, d: number }>
export type Line = Readonly<(
  | { id: IngredientId, unit: 'g' | '個' }
  | { id: StapleId, unit: 'g' }
  | { id: SeasoningId, unit: '小さじ' | 'ml' | 'g' }
  | { id: WaterId, unit: 'ml' }
) & { perPerson: Amount }>
export type Part =
  | string
  | Readonly<{ use: ItemId }>
  | Readonly<{ check: IngredientId, state: string }>
export type Step = readonly Part[]
export type Vessel =
  | Readonly<{ kind: 'pan', diameterCm: number }>
  | Readonly<{ kind: 'pot', capacityMl: number }>
export type CookingPlan = Readonly<{
  vessels: readonly [Vessel, ...Vessel[]]
  maxPerBatch: 1 | 2
}>
export type Recipe = Readonly<{
  id: RecipeId
  name: string
  category: Category
  minutes: number
  status: '未確認' | '確認済み'
  lines: readonly Line[]
  steps: readonly Step[]
  cooking: CookingPlan
}>
export type Preferences = Readonly<{
  selected: ReadonlySet<IngredientId>
  saved: ReadonlySet<RecipeId>
  servings: Servings
  category: Filter
}>
