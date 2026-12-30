import { describe, expect, it } from 'vitest'
import { portions } from '../domain/portions'
import type { Allergen, FoodId, ItemId, Recipe, Servings } from '../types'
import { catalog, recipes } from './index'
import { checkData, checkRecipe } from './rules'
import extraJson from '../../data/extra.json'
import ingredientsJson from '../../data/ingredients.json'
import recipesJson from '../../data/recipes.json'
import seasoningsJson from '../../data/seasonings.json'
import staplesJson from '../../data/staples.json'
import starterJson from '../../data/starter.json'

const recipeData: readonly Recipe[] = recipes
const foods = [...catalog.ingredients, ...catalog.staples, ...catalog.seasonings]
const seasoningsById = new Set<ItemId>(catalog.seasonings.map(food => food.id))
const initialAllergenOrder = [
  'えび', 'カシューナッツ', 'かに', 'くるみ', '小麦', 'そば', '卵', '乳', '落花生',
  'アーモンド', 'あわび', 'いか', 'いくら', 'オレンジ', 'キウイフルーツ',
  '牛肉', 'ごま', 'さけ', 'さば', '大豆', '鶏肉', 'バナナ', 'ピスタチオ',
  '豚肉', 'マカダミアナッツ', 'もも', 'やまいも', 'りんご', 'ゼラチン',
] as const

// T04 調査と安全側の判断を、マスタの定義を参照せず「含む／商品差」の順で固定する。
const expectedMaster: Record<FoodId, readonly [readonly Allergen[], readonly Allergen[]]> = {
  'i:pork': [['豚肉'], []],
  'i:chicken': [['鶏肉'], []],
  'i:mince': [[], ['牛肉', '豚肉', '鶏肉']],
  'i:cabbage': [[], []],
  'i:onion': [[], []],
  'i:sprouts': [[], ['大豆']],
  'i:carrot': [[], []],
  'i:potato': [[], []],
  'i:komatsuna': [[], []],
  'i:shimeji': [[], []],
  'i:egg': [['卵'], []],
  'i:tofu': [['大豆'], []],
  'b:rice': [[], []],
  'b:udon': [['小麦'], ['卵', 'そば']],
  'b:pasta': [['小麦'], []],
  'b:yakisoba': [['小麦'], ['さけ', '卵', '大豆', 'そば', '乳']],
  's:soy': [['大豆', '小麦'], []],
  's:miso': [['大豆'], ['小麦', 'さば', '乳']],
  's:salt': [[], []],
  's:pepper': [[], []],
  's:sugar': [[], []],
  's:oil': [[], ['大豆']],
  's:dashi': [[], ['乳', '小麦', '大豆', 'さば']],
  's:mentsuyu': [['小麦', '大豆'], ['さば']],
  's:sesame-oil': [['ごま'], []],
  's:chicken-stock': [['鶏肉'], ['乳', '小麦', 'ごま', '大豆', '豚肉']],
  'i:sausage': [[], ['豚肉', '牛肉', '鶏肉', '卵', '乳', '小麦', '大豆']],
  'i:bacon': [['豚肉'], []],
  'i:tuna-can': [[], ['大豆']],
  'i:tomato-can': [[], []],
  'i:corn-can': [[], []],
  'i:kimchi': [[], ['えび', 'いか', 'さば']],
  'i:cheese': [['乳'], []],
  'i:natto': [['大豆'], []],
  'i:aburaage': [['大豆'], []],
  'i:frozen-spinach': [[], []],
  'b:bread': [['小麦'], ['乳', '卵', '大豆']],
  's:mayonnaise': [['卵'], ['乳', '大豆']],
  's:ketchup': [[], []],
  's:butter': [['乳'], []],
}

describe('初期マスタ', () => {
  it('初期の食材・主食・調味料全項目のアレルゲンと想定品を照合する', () => {
    for (const [id, [allergens, possible]] of Object.entries(expectedMaster)) {
      const food = foods.find(food => food.id === id)
      expect(food, id).toBeDefined()
      expect(food?.spec?.trim(), id).toBeTruthy()
      expect([...food!.allergens].sort(), id).toEqual([...allergens].sort())
      expect([...food!.possible].sort(), id).toEqual([...possible].sort())
    }
    expect(catalog.seasonings.length).toBeGreaterThanOrEqual(13)
  })

  it('ID・名称・分類とアレルゲンの重複を検査する', () => {
    const ids = foods.map(food => food.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(foods.map(food => food.name)).size).toBe(foods.length)
    for (const food of foods) {
      expect(food.id).toMatch(/^[ibs]:[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(food.name.trim()).toBeTruthy()
      const tags = [...food.allergens, ...food.possible]
      expect(new Set(tags).size, food.id).toBe(tags.length)
      expect(tags.every(tag => initialAllergenOrder.includes(tag)), food.id).toBe(true)
    }
    const initialGroups = {
      meat: ['i:pork', 'i:chicken', 'i:mince'],
      vegetable: [
        'i:cabbage', 'i:onion', 'i:sprouts', 'i:carrot', 'i:potato', 'i:komatsuna',
        'i:green-onion', 'i:napa-cabbage', 'i:green-pepper',
      ],
      mushroom: ['i:shimeji'],
      eggTofu: ['i:egg', 'i:tofu'],
    } as const
    for (const [group, ids] of Object.entries(initialGroups)) {
      expect(catalog.ingredients.filter(food => food.group === group).map(food => food.id))
        .toEqual(expect.arrayContaining([...ids]))
    }
  })
})

describe('料理の要件', () => {
  it('食材は100種類以上（1件足しても落ちない下限の確認）', () => {
    expect(catalog.ingredients.length).toBeGreaterThanOrEqual(100)
  })

  it('D-01 初版30品以上、追加3調味料はそれぞれ1品以上', () => {
    expect(recipeData.length).toBeGreaterThanOrEqual(30)
    for (const id of ['s:mentsuyu', 's:sesame-oil', 's:chicken-stock']) {
      expect(recipeData.some(recipe => recipe.lines.some(line => line.id === id)), id).toBe(true)
    }
  })

  it('D-05 食材を1つ選ぶたびに候補が3品以上あり、選んだ食材を使う候補も3品以上ある', () => {
    for (const { id } of catalog.ingredients) {
      const candidates = recipeData.filter(recipe =>
        recipe.lines.filter(line => line.id.startsWith('i:') && line.id !== id).length <= 1,
      )
      expect(candidates.length, id).toBeGreaterThanOrEqual(3)
      expect(candidates.filter(recipe => recipe.lines.some(line => line.id === id)).length, id)
        .toBeGreaterThanOrEqual(3)
    }
  })

  it('料理IDと名称は一意で、確認状態がある', () => {
    expect(new Set(recipeData.map(recipe => recipe.id)).size).toBe(recipeData.length)
    expect(new Set(recipeData.map(recipe => recipe.name)).size).toBe(recipeData.length)
    for (const recipe of recipeData) {
      expect(recipe.id).toMatch(/^r:[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(recipe.name.trim()).toBeTruthy()
      expect(['未確認', '確認済み']).toContain(recipe.status)
    }
  })

  describe.each(recipeData)('$id', recipe => {
    it('D-02〜D-04・D-08 値の検査（rules.ts の checkRecipe）を通る', () => {
      expect(checkRecipe(recipe, catalog)).toEqual([])
    })

    it('D-07 調理時間が正の整数分', () => {
      expect(Number.isSafeInteger(recipe.minutes)).toBe(true)
      expect(recipe.minutes).toBeGreaterThan(0)
    })

    it.each([1, 2, 3, 4] as const)('%i人分の合計の分量を1組だけ出す', (servings: Servings) => {
      const { total } = portions(recipe, servings)
      expect(total.map(line => line.id)).toEqual(recipe.lines.map(line => line.id))
      recipe.lines.forEach((line, index) => {
        const { n, d } = line.perPerson
        expect(Number.isSafeInteger(4 * n) && Number.isSafeInteger(n) && n > 0).toBe(true)
        expect(Number.isSafeInteger(d) && d > 0).toBe(true)
        if (!seasoningsById.has(line.id)) expect(d).toBe(1)
        expect(total[index].amount.n * d).toBe(n * servings * total[index].amount.d)
        if (line.unit === '個') expect(total[index].amount.d).toBe(1)
      })
    })
  })
})

describe('値の検査（rules.ts）', () => {
  it('JSON の全データが検査を通る', () => {
    expect(checkData({
      ingredients: ingredientsJson,
      staples: staplesJson,
      seasonings: seasoningsJson,
      starter: starterJson,
      extra: extraJson,
      recipes: recipesJson,
    })).toEqual([])
  })

  it('料理の参照の削除、塩の直書き、未知ID、加熱確認の欠落を検出する', () => {
    const eggRice = recipes[0]
    expect(checkRecipe({ ...eggRice, steps: eggRice.steps.slice(0, 2) }, catalog)).toContain('unused: b:rice')
    expect(checkRecipe({ ...eggRice, steps: [...eggRice.steps, ['塩を振る。']] }, catalog)).toContain('literal: 塩を振る。')
    expect(checkRecipe({ ...eggRice, steps: [...eggRice.steps, [{ use: 'i:unknown' as FoodId }]] }, catalog))
      .toContain('unknown: i:unknown')
    expect(checkRecipe({ ...eggRice, steps: [[{ use: 'i:egg' }], ['盛る。']] }, catalog))
      .toContain('missing check: i:egg')
  })
})
