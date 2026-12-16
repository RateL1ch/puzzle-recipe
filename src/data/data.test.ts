import { describe, expect, it } from 'vitest'
import { portions } from '../domain/portions'
import type { Allergen, FoodId, IngredientId, ItemId, Recipe, Servings } from '../types'
import { allergyOf, allergenNotice, catalog, itemNames, recipes } from './index'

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
}

function usedItems(recipe: Recipe): ItemId[] {
  return recipe.steps.flatMap(step =>
    step.flatMap(part => typeof part !== 'string' && 'use' in part ? [part.use] : []),
  )
}

const literalFoodNames = [...foods.map(food => food.name)]
const literalFoodVariant = /しょうゆ|しょう油|ショウユ|みそ|ミソ|胡椒|コショウ|豚肉|鶏肉|牛肉|たまご|しお|さとう|出汁|だし|ダシ|つゆ|麺|めん|油|塩|湯|水|バター|片栗粉|小麦粉|にんにく|しょうが|みりん|酒|牛乳|ソース|薬味|香辛料|たれ|タレ/u
const literalAmount = /[0-9０-９]\s*(?:g\b|ml\b|グラム|ミリリットル|カップ|個|本|枚|人分)|小さじ|大さじ/iu

function invalidReferences(recipe: Recipe): string[] {
  const listed = new Set(recipe.lines.map(line => line.id))
  const used = new Set(usedItems(recipe))
  const errors: string[] = []
  for (const id of new Set([...listed, ...used])) {
    if (!itemNames.has(id)) errors.push(`unknown: ${id}`)
    if (!listed.has(id)) errors.push(`unlisted: ${id}`)
    if (!used.has(id)) errors.push(`unused: ${id}`)
  }
  for (const part of recipe.steps.flat()) {
    if (typeof part !== 'string' && !('check' in part)) continue
    const prose = typeof part === 'string' ? part : part.state
    const text = prose.replace(/水気|水切り|湯気/gu, '')
    if (literalFoodNames.some(name => text.includes(name)) || literalFoodVariant.test(text) || literalAmount.test(text)) {
      errors.push(`literal: ${prose}`)
    }
  }
  return errors
}

function invalidHeating(recipe: Recipe): string[] {
  const required = new Map(
    catalog.ingredients
      .filter(food => food.heat !== 'other' && recipe.lines.some(line => line.id === food.id))
      .map(food => [food.id, food.heat]),
  )
  const used = new Set<ItemId>()
  const checked = new Set<IngredientId>()
  const errors: string[] = []
  for (const step of recipe.steps) {
    for (const part of step) {
      if (typeof part === 'string') continue
      if ('use' in part) {
        used.add(part.use)
        continue
      }
      const heat = required.get(part.check)
      if (!heat || !used.has(part.check)) {
        errors.push(`unexpected check: ${part.check}`)
        continue
      }
      const hasState = heat === 'meat'
        ? /中心/u.test(part.state) && /赤み|白く不透明/u.test(part.state)
        : /固ま/u.test(part.state) && /黄身と白身|液状/u.test(part.state)
      if (!hasState) errors.push(`missing state: ${part.check}`)
      checked.add(part.check)
    }
  }
  for (const id of required.keys()) {
    if (!checked.has(id)) errors.push(`missing check: ${id}`)
  }
  return errors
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
    expect(catalog.allergenOrder).toEqual(initialAllergenOrder)
    expect(catalog.seasonings).toHaveLength(10)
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
    it('D-02 分量は認められた材料に限り、単位と手順の参照が一致する', () => {
      expect(invalidReferences(recipe)).toEqual([])
      expect(new Set(recipe.lines.map(line => line.id)).size).toBe(recipe.lines.length)
      expect(recipe.lines.some(line => line.id.startsWith('i:'))).toBe(true)
      for (const line of recipe.lines) {
        if (line.id === 'water' || line.id === 'boilWater') expect(line.unit).toBe('ml')
        else if (line.id === 'i:egg') expect(line.unit).toBe('個')
        else if (seasoningsById.has(line.id)) expect(['小さじ', 'ml', 'g']).toContain(line.unit)
        else expect(line.unit).toBe('g')
      }
    })

    it('D-03 手順は空でない1〜5工程', () => {
      expect(recipe.steps.length).toBeGreaterThanOrEqual(1)
      expect(recipe.steps.length).toBeLessThanOrEqual(5)
      for (const step of recipe.steps) {
        expect(step.some(part => typeof part === 'string' && part.trim())).toBe(true)
      }
    })

    it('D-04 肉と卵の使用に続いて対象ごとの具体的な加熱確認がある', () => {
      expect(invalidHeating(recipe)).toEqual([])
    })

    it('D-07 調理時間が正の整数分', () => {
      expect(Number.isSafeInteger(recipe.minutes)).toBe(true)
      expect(recipe.minutes).toBeGreaterThan(0)
    })

    it('D-08 ご飯・麺・鍋のいずれかで、分類と主食が整合する', () => {
      expect(['rice', 'noodles', 'hotpot']).toContain(recipe.category)
      const staples = recipe.lines.flatMap(line => catalog.staples.filter(staple => staple.id === line.id))
      if (recipe.category === 'hotpot') {
        expect(staples.length).toBeLessThanOrEqual(1)
        expect(recipe.cooking.vessels.some(vessel => vessel.kind === 'pot')).toBe(true)
      } else {
        expect(staples.map(staple => staple.kind)).toEqual([recipe.category])
      }
    })

    it('P-08 実際の集約結果は手順から独立に引いた表示対象と一致する', () => {
      const used = new Set(usedItems(recipe))
      const usedFoods = foods.filter(food => used.has(food.id))
      const contains = initialAllergenOrder.filter(tag => usedFoods.some(food => food.allergens.includes(tag)))
      const varies = initialAllergenOrder.filter(tag =>
        !contains.includes(tag) && usedFoods.some(food => food.possible.includes(tag)),
      )
      expect(allergyOf(recipe, catalog)).toEqual({ allergens: contains, possible: varies })
    })

    it.each([1, 2, 3, 4] as const)('%i人分を指定器具と分割で調理できる量にする', (servings: Servings) => {
      const { maxPerBatch, vessels } = recipe.cooking
      expect([1, 2]).toContain(maxPerBatch)
      expect(vessels.length).toBeGreaterThan(0)
      for (const vessel of vessels) {
        const size = vessel.kind === 'pan' ? vessel.diameterCm : vessel.capacityMl
        expect(Number.isSafeInteger(size) && size > 0).toBe(true)
      }
      const { batches, total } = portions(recipe, servings)
      expect(batches).toHaveLength(Math.ceil(servings / maxPerBatch))
      expect(batches.reduce((sum, batch) => sum + batch.servings, 0)).toBe(servings)
      for (const batch of batches) {
        expect(batch.servings).toBeGreaterThan(0)
        expect(batch.servings).toBeLessThanOrEqual(maxPerBatch)
        expect(batch.lines.map(line => line.id)).toEqual(recipe.lines.map(line => line.id))
        const load = (id: ItemId) => {
          const amount = batch.lines.find(line => line.id === id)?.amount
          return amount ? amount.n / amount.d : 0
        }
        const pot = vessels.find(vessel => vessel.kind === 'pot')
        const pan = vessels.find(vessel => vessel.kind === 'pan')
        const grams = batch.lines.reduce((sum, line) => sum + (line.unit === 'g' ? load(line.id) : 0), 0)
        const solids = grams + 60 * load('i:egg')
        if (pot) {
          // 容量の目安。ゆで鍋は乾麺の膨張、汁物は葉物・もやしのかさを見込む。
          const contents = load('boilWater') > 0
            ? load('boilWater') + 3 * load('b:pasta')
            : load('water') + load('s:mentsuyu') + solids +
              2 * (load('i:cabbage') + load('i:komatsuna') + load('i:sprouts'))
          expect(contents).toBeLessThanOrEqual(pot.capacityMl * 0.75)
        }
        if (pan) {
          // 盛り付けだけに使うご飯は除き、炒めご飯とゆでたパスタは加える。
          const panLoad = solids + 2 * load('b:pasta') -
            (recipe.id === 'r:carrot-dashi-rice' ? 0 : load('b:rice'))
          expect(panLoad).toBeLessThanOrEqual(pan.diameterCm ** 2)
        }
      }
      recipe.lines.forEach((line, index) => {
        const { n, d } = line.perPerson
        expect(Number.isSafeInteger(4 * n) && Number.isSafeInteger(n) && n > 0).toBe(true)
        expect(Number.isSafeInteger(d) && d > 0).toBe(true)
        if (!seasoningsById.has(line.id)) expect(d).toBe(1)
        expect(total[index].amount.n * d).toBe(n * servings * total[index].amount.d)
        const batchSum = batches.reduce((sum, { lines }) => {
          const amount = lines[index].amount
          return sum + amount.n * d / amount.d
        }, 0)
        expect(batchSum).toBe(n * servings)
        if (line.unit === '個') expect(batches.every(batch => batch.lines[index].amount.d === 1)).toBe(true)
      })
    })
  })
})

describe('検査の回帰例', () => {
  const eggRice = recipes[0]

  it('参照の削除、塩の直書き、未知ID、加熱確認の欠落を検出する', () => {
    expect(invalidReferences({ ...eggRice, steps: eggRice.steps.slice(0, 2) })).toContain('unused: b:rice')
    expect(invalidReferences({ ...eggRice, steps: [...eggRice.steps, ['塩を振る。']] })).toContain('literal: 塩を振る。')
    expect(invalidReferences({ ...eggRice, steps: [...eggRice.steps, [{ use: 'i:unknown' }]] }))
      .toContain('unknown: i:unknown')
    expect(invalidHeating({ ...eggRice, steps: [[{ use: 'i:egg' }], ['盛る。']] }))
      .toContain('missing check: i:egg')
  })

  it('P-08 主食と調味料の品目、重複の解消と注意文を固定値で確認する', () => {
    const dish = (id: Recipe['id']) => recipeData.find(recipe => recipe.id === id)!
    expect(allergyOf(dish('r:salt-sprouts'), catalog)).toEqual({
      allergens: ['小麦', 'ごま'], possible: ['そば', '卵', '乳', 'さけ', '大豆'],
    })
    expect(allergyOf(dish('r:egg-rice'), catalog)).toEqual({
      allergens: ['小麦', '卵', '大豆'], possible: [],
    })
    expect(allergyOf(dish('r:carrot-dashi-rice'), catalog)).toEqual({
      allergens: [], possible: ['小麦', '乳', 'さば', '大豆'],
    })
    expect(allergenNotice).toContain('製造ラインでの混入')
    expect(allergenNotice).toContain('商品の表示も確認')
  })
})
