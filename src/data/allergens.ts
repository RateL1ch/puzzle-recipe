import type { Allergen, Catalog, Food, FoodId, Recipe } from '../types'

export const allergenOrder = [
  'えび', 'カシューナッツ', 'かに', 'くるみ', '小麦', 'そば', '卵', '乳', '落花生',
  'アーモンド', 'あわび', 'いか', 'いくら', 'オレンジ', 'キウイフルーツ',
  '牛肉', 'ごま', 'さけ', 'さば', '大豆', '鶏肉', 'バナナ', 'ピスタチオ',
  '豚肉', 'マカダミアナッツ', 'もも', 'やまいも', 'りんご', 'ゼラチン',
] as const satisfies readonly Allergen[]

export const allergenNotice = '原材料は商品によって異なります。製造ラインでの混入に関する注意も含め、商品の表示も確認してください。'

export function allergyOf(recipe: Recipe, catalog: Catalog) {
  const foods: readonly Food<FoodId>[] = [...catalog.ingredients, ...catalog.staples, ...catalog.seasonings]
  const byId = new Map(foods.map(food => [food.id, food]))
  const allergens = new Set<Allergen>()
  const possible = new Set<Allergen>()
  for (const { id } of recipe.lines) {
    if (id === 'water' || id === 'boilWater') continue
    const food = byId.get(id)
    if (!food) throw new Error(`Unknown food: ${id}`)
    for (const allergen of food.allergens) allergens.add(allergen)
    for (const allergen of food.possible) possible.add(allergen)
  }
  return {
    allergens: catalog.allergenOrder.filter(allergen => allergens.has(allergen)),
    possible: catalog.allergenOrder.filter(allergen => possible.has(allergen) && !allergens.has(allergen)),
  }
}
