// 値の検査。型で守っていた決まり（id の形・列挙値・単位・参照・加熱の確認・アレルゲン）を、
// JSON を読んだ後に値で確かめる。画面の実行時には呼ばない。試験（data.test.ts・rules.test.ts）が使う。
// 外れた型の検査の一覧と、それぞれを断る試験は rules.test.ts にある。
import type { Catalog, Ingredient, Recipe, Seasoning, Staple } from '../types.ts'
import { allergens, categories, groups, heats, seasoningUnits, stages, stapleKinds, statuses } from '../types.ts'

export type Input = Readonly<{
  ingredients: unknown
  staples: unknown
  seasonings: unknown
  starter: unknown
  extra: unknown
  recipes: unknown
}>

type Ids = Readonly<{ ingredients: ReadonlySet<string>, staples: ReadonlySet<string>, seasonings: ReadonlySet<string> }>
type FoodKind = 'ingredients' | 'staples' | 'seasonings'

const foodPrefix: Readonly<Record<FoodKind, string>> = { ingredients: 'i:', staples: 'b:', seasonings: 's:' }
const foodIdPattern = /^[ibs]:[a-z0-9]+(?:-[a-z0-9]+)*$/
const recipeIdPattern = /^r:[a-z0-9]+(?:-[a-z0-9]+)*$/
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const waterIds: readonly string[] = ['water', 'boilWater']
const stapleCategories = categories.filter(category => category !== 'hotpot')

// 手順の文に食材名・分量を書かない決まりの語（data.test.ts の D-02 と同じ）
const literalAmount = /[0-9０-９]\s*(?:g\b|ml\b|グラム|ミリリットル|カップ|個|本|枚|人分)|小さじ|大さじ/iu
const literalFoodVariant = /しょうゆ|しょう油|ショウユ|みそ|ミソ|胡椒|コショウ|豚肉|鶏肉|牛肉|たまご|しお|さとう|出汁|だし|ダシ|つゆ|麺|めん|油|塩|湯|水|バター|片栗粉|小麦粉|にんにく|しょうが|みりん|酒|牛乳|ソース|薬味|香辛料|たれ|タレ/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0
}

function isOneOf(list: readonly unknown[], value: unknown): boolean {
  return list.includes(value)
}

// 知らない項目と、足りない項目を全部返す
function keyProblems(where: string, value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): string[] {
  const problems = required.filter(key => !(key in value)).map(key => `${where}: 項目 ${key} が無い`)
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) problems.push(`${where}: 知らない項目 ${key}`)
  }
  return problems
}

function recordsOf<T>(value: unknown): T[] {
  return Array.isArray(value) ? value.filter(isRecord) as unknown as T[] : []
}

// 食材・主食・調味料の形。id の接頭辞・列挙値・アレルゲン・名前の重複を見る
function checkFoodList(kind: FoodKind, list: unknown, seen: { ids: Set<string>, names: Set<string> }): string[] {
  if (!Array.isArray(list)) return [`${kind}: 配列ではない`]
  return (list as unknown[]).flatMap((food, index) => checkFood(kind, `${kind}[${index}]`, food, seen))
}

function checkFood(kind: FoodKind, where: string, food: unknown, seen: { ids: Set<string>, names: Set<string> }): string[] {
  if (!isRecord(food)) return [`${where}: オブジェクトではない`]
  const extra = kind === 'ingredients' ? ['group', 'heat'] : kind === 'staples' ? ['kind'] : []
  const problems = keyProblems(where, food, ['id', 'name', 'allergens', 'possible', ...extra], ['spec'])
  const id = food.id
  if (typeof id !== 'string' || !foodIdPattern.test(id) || !id.startsWith(foodPrefix[kind])) {
    problems.push(`${where}: id の形が違う: ${String(id)}`)
  } else if (seen.ids.has(id)) {
    problems.push(`${where}: id が重複: ${id}`)
  } else {
    seen.ids.add(id)
  }
  if (!isText(food.name)) problems.push(`${where}: name が空`)
  else if (seen.names.has(food.name)) problems.push(`${where}: name が重複: ${food.name}`)
  else seen.names.add(food.name)

  const tags: unknown[] = []
  for (const field of ['allergens', 'possible'] as const) {
    const list = food[field]
    if (!Array.isArray(list)) {
      problems.push(`${where}: ${field} が配列ではない`)
      continue
    }
    for (const tag of list as unknown[]) {
      if (!isOneOf(allergens, tag)) problems.push(`${where}: ${field} に知らないアレルゲン: ${String(tag)}`)
      else if (tags.includes(tag)) problems.push(`${where}: アレルゲンが重複: ${String(tag)}`)
      tags.push(tag)
    }
  }
  if (kind === 'ingredients') {
    if (!isOneOf(groups, food.group)) problems.push(`${where}: group が知らない値: ${String(food.group)}`)
    if (!isOneOf(heats, food.heat)) problems.push(`${where}: heat が知らない値: ${String(food.heat)}`)
  }
  if (kind === 'staples' && !isOneOf(stapleKinds, food.kind)) problems.push(`${where}: kind が知らない値: ${String(food.kind)}`)
  if ('spec' in food && !isText(food.spec)) problems.push(`${where}: spec が空か文字列ではない`)
  return problems
}

// 「まずそろえる」: 3つの ID が、それぞれの種類の食材・主食・調味料として存在し、重複が無い
function checkStarter(starter: unknown, ids: Ids): string[] {
  if (!isRecord(starter)) return ['starter: オブジェクトではない']
  const problems = keyProblems('starter', starter, ['ingredients', 'seasonings', 'staples'])
  const sections = [['ingredients', ids.ingredients], ['seasonings', ids.seasonings], ['staples', ids.staples]] as const
  for (const [key, known] of sections) {
    const list = starter[key]
    if (!Array.isArray(list)) {
      problems.push(`starter.${key}: 配列ではない`)
      continue
    }
    for (const id of list as unknown[]) {
      if (typeof id !== 'string' || !known.has(id)) problems.push(`starter.${key}: 知らない id: ${String(id)}`)
    }
    if (new Set(list).size !== list.length) problems.push(`starter.${key}: id が重複`)
  }
  return problems
}

// data/extra.json（下ごしらえ・調味料・分量・料理の一覧）。build が読む前に形と参照を確かめる
function checkExtra(extra: unknown, ids: Ids): string[] {
  if (!isRecord(extra)) return ['extra: オブジェクトではない']
  const problems = keyProblems('extra', extra, ['preps', 'seasons', 'stapleGrams', 'rows'])
  const preps = isRecord(extra.preps) ? extra.preps : {}
  const seasons = isRecord(extra.seasons) ? extra.seasons : {}
  const stapleGrams = isRecord(extra.stapleGrams) ? extra.stapleGrams : {}

  for (const [key, prep] of Object.entries(preps)) {
    const where = `extra.preps.${key}`
    if (!isRecord(prep)) {
      problems.push(`${where}: オブジェクトではない`)
      continue
    }
    problems.push(...keyProblems(where, prep, ['grams', 'stage', 'cut'], ['mix']))
    if (!ids.ingredients.has(`i:${key}`)) problems.push(`${where}: 食材がない: i:${key}`)
    if (!isCount(prep.grams)) problems.push(`${where}: grams が正の整数ではない`)
    if (!isOneOf(stages, prep.stage)) problems.push(`${where}: stage が知らない値: ${String(prep.stage)}`)
    if (!isText(prep.cut)) problems.push(`${where}: cut が空`)
    if ('mix' in prep && !isText(prep.mix)) problems.push(`${where}: mix が空か文字列ではない`)
  }

  for (const [key, list] of Object.entries(seasons)) {
    if (!Array.isArray(list) || list.length === 0) {
      problems.push(`extra.seasons.${key}: 空でない配列ではない`)
      continue
    }
    ;(list as unknown[]).forEach((taste, index) => {
      const where = `extra.seasons.${key}[${index}]`
      if (!isRecord(taste)) return problems.push(`${where}: オブジェクトではない`)
      problems.push(...keyProblems(where, taste, ['id', 'unit', 'n', 'd'], ['fat']))
      if (typeof taste.id !== 'string' || !ids.seasonings.has(taste.id)) problems.push(`${where}: 調味料がない: ${String(taste.id)}`)
      if (!isOneOf(seasoningUnits, taste.unit)) problems.push(`${where}: unit が知らない値: ${String(taste.unit)}`)
      if (!isCount(taste.n) || !isCount(taste.d)) problems.push(`${where}: n・d が正の整数ではない`)
      if ('fat' in taste && taste.fat !== true) problems.push(`${where}: fat が true ではない`)
    })
  }

  for (const [key, grams] of Object.entries(stapleGrams)) {
    if (!isOneOf(stapleCategories, key)) problems.push(`extra.stapleGrams: 知らない分類: ${key}`)
    if (!isCount(grams)) problems.push(`extra.stapleGrams.${key}: 正の整数ではない`)
  }
  for (const category of stapleCategories) {
    if (!ids.staples.has(`b:${category}`)) problems.push(`主食がない: b:${category}`)
    if (!Object.hasOwn(stapleGrams, category)) problems.push(`extra.stapleGrams.${category} が無い`)
  }

  if (!Array.isArray(extra.rows)) return [...problems, 'extra.rows: 配列ではない']
  ;(extra.rows as unknown[]).forEach((row, index) => {
    const where = `extra.rows[${index}]`
    if (!isRecord(row)) return problems.push(`${where}: オブジェクトではない`)
    problems.push(...keyProblems(where, row, ['slug', 'name', 'category', 'minutes', 'season', 'keys', 'mix']))
    if (typeof row.slug !== 'string' || !slugPattern.test(row.slug)) problems.push(`${where}: slug の形が違う`)
    if (!isText(row.name)) problems.push(`${where}: name が空`)
    if (!isOneOf(categories, row.category)) problems.push(`${where}: category が知らない値: ${String(row.category)}`)
    if (!isCount(row.minutes)) problems.push(`${where}: minutes が正の整数ではない`)
    if (typeof row.season !== 'string' || !Object.hasOwn(seasons, row.season)) problems.push(`${where}: 味付けがない: ${String(row.season)}`)
    if (typeof row.keys !== 'string') problems.push(`${where}: keys が文字列ではない`)
    else for (const key of row.keys.split(' ')) {
      if (!Object.hasOwn(preps, key)) problems.push(`${where}: 下ごしらえがない食材: ${key}`)
    }
    if (typeof row.mix !== 'boolean') problems.push(`${where}: mix が真偽値ではない`)
  })
  return problems
}

// 料理の形（項目・列挙値・数）。id・名前の重複は checkRecipes が見る
function checkRecipeShape(where: string, recipe: Record<string, unknown>): string[] {
  const problems = keyProblems(where, recipe, ['id', 'name', 'category', 'minutes', 'status', 'lines', 'steps'])
  if (typeof recipe.id !== 'string' || !recipeIdPattern.test(recipe.id)) problems.push(`${where}: id の形が違う: ${String(recipe.id)}`)
  if (!isText(recipe.name)) problems.push(`${where}: name が空`)
  if (!isOneOf(categories, recipe.category)) problems.push(`${where}: category が知らない値: ${String(recipe.category)}`)
  if (!isCount(recipe.minutes)) problems.push(`${where}: minutes が正の整数ではない`)
  if (!isOneOf(statuses, recipe.status)) problems.push(`${where}: status が知らない値: ${String(recipe.status)}`)
  if (!Array.isArray(recipe.lines)) problems.push(`${where}: lines が配列ではない`)
  else (recipe.lines as unknown[]).forEach((line, i) => problems.push(...lineShape(`${where}.lines[${i}]`, line)))
  if (!Array.isArray(recipe.steps)) problems.push(`${where}: steps が配列ではない`)
  else (recipe.steps as unknown[]).forEach((step, i) => problems.push(...stepShape(`${where}.steps[${i}]`, step)))
  return problems
}

function lineShape(where: string, line: unknown): string[] {
  if (!isRecord(line)) return [`${where}: オブジェクトではない`]
  const problems = keyProblems(where, line, ['id', 'unit', 'perPerson'])
  if (typeof line.id !== 'string') problems.push(`${where}: id が文字列ではない`)
  if (typeof line.unit !== 'string') problems.push(`${where}: unit が文字列ではない`)
  if (!isRecord(line.perPerson)) return [...problems, `${where}: perPerson がオブジェクトではない`]
  problems.push(...keyProblems(`${where}.perPerson`, line.perPerson, ['n', 'd']))
  if (!isCount(line.perPerson.n)) problems.push(`${where}.perPerson.n が正の整数ではない`)
  if (!isCount(line.perPerson.d)) problems.push(`${where}.perPerson.d が正の整数ではない`)
  return problems
}

function stepShape(where: string, step: unknown): string[] {
  if (!Array.isArray(step)) return [`${where}: 配列ではない`]
  return (step as unknown[]).flatMap((part, i) => partShape(`${where}[${i}]`, part))
}

function partShape(where: string, part: unknown): string[] {
  if (typeof part === 'string') return []
  if (!isRecord(part)) return [`${where}: 文字列でもオブジェクトでもない`]
  if ('use' in part) {
    return [...keyProblems(where, part, ['use']), ...(typeof part.use === 'string' ? [] : [`${where}: use が文字列ではない`])]
  }
  if ('check' in part) {
    return [
      ...keyProblems(where, part, ['check', 'state']),
      ...(typeof part.check === 'string' ? [] : [`${where}: check が文字列ではない`]),
      ...(typeof part.state === 'string' ? [] : [`${where}: state が文字列ではない`]),
    ]
  }
  return [`${where}: use も check も無い`]
}

function unitProblem(id: string, unit: string, perPerson: { n: number, d: number }): string[] {
  const problems: string[] = []
  if (waterIds.includes(id)) {
    if (unit !== 'ml') problems.push(`unit: ${id} ${unit}`)
  } else if (id === 'i:egg') {
    if (unit !== '個') problems.push(`unit: ${id} ${unit}`)
  } else if (id.startsWith('s:')) {
    if (!isOneOf(seasoningUnits, unit)) problems.push(`unit: ${id} ${unit}`)
  } else if (unit !== 'g') {
    problems.push(`unit: ${id} ${unit}`)
  }
  // 調味料以外は分量の分母を 1 にする（小数は調味料だけ）
  if (!id.startsWith('s:') && perPerson.d !== 1) problems.push(`d: ${id} ${perPerson.d}`)
  return problems
}

function usedItems(recipe: Recipe): string[] {
  return recipe.steps.flatMap(step =>
    step.flatMap(part => typeof part !== 'string' && 'use' in part ? [part.use] : []),
  )
}

// 料理1件の意味の検査（分量の単位、参照、加熱の確認、主食、手順の数）。型の代わり。
export function checkRecipe(recipe: Recipe, catalog: Catalog): string[] {
  const errors: string[] = []
  const foods: readonly (Ingredient | Staple | Seasoning)[] = [...catalog.ingredients, ...catalog.staples, ...catalog.seasonings]
  const known = new Set<string>([...foods.map(food => food.id), ...waterIds])
  const listed = new Set<string>(recipe.lines.map(line => line.id))
  const used = new Set<string>(usedItems(recipe))

  if (!recipe.lines.some(line => line.id.startsWith('i:'))) errors.push('no ingredient')
  if (listed.size !== recipe.lines.length) errors.push('duplicate line')
  for (const line of recipe.lines) errors.push(...unitProblem(line.id, line.unit, line.perPerson))
  for (const id of new Set([...listed, ...used])) {
    if (!known.has(id)) errors.push(`unknown: ${id}`)
    if (!listed.has(id)) errors.push(`unlisted: ${id}`)
    if (!used.has(id)) errors.push(`unused: ${id}`)
  }

  for (const part of recipe.steps.flat()) {
    if (typeof part !== 'string' && !('check' in part)) continue
    const prose = typeof part === 'string' ? part : part.state
    const text = prose.replace(/水気|水切り|湯気/gu, '')
    if (foods.some(food => text.includes(food.name)) || literalFoodVariant.test(text) || literalAmount.test(text)) {
      errors.push(`literal: ${prose}`)
    }
  }

  const required = new Map(
    catalog.ingredients
      .filter(food => food.heat !== 'other' && listed.has(food.id))
      .map(food => [food.id, food.heat] as const),
  )
  const checked = new Set<string>()
  const seenUse = new Set<string>()
  for (const step of recipe.steps) {
    for (const part of step) {
      if (typeof part === 'string') continue
      if ('use' in part) {
        seenUse.add(part.use)
        continue
      }
      const heat = required.get(part.check)
      if (!heat || !seenUse.has(part.check)) {
        errors.push(`unexpected check: ${part.check}`)
        continue
      }
      const hasState = heat === 'meat'
        ? /中心/u.test(part.state) && /赤み|白く不透明/u.test(part.state)
        : heat === 'seafood'
          ? /中心|殻が開/u.test(part.state)
          : /固ま/u.test(part.state) && /黄身と白身|液状/u.test(part.state)
      if (!hasState) errors.push(`missing state: ${part.check}`)
      checked.add(part.check)
    }
  }
  for (const id of required.keys()) {
    if (!checked.has(id)) errors.push(`missing check: ${id}`)
  }

  if (recipe.steps.length < 1 || recipe.steps.length > 5) errors.push(`steps: ${recipe.steps.length}工程`)
  for (const step of recipe.steps) {
    if (!step.some(part => typeof part === 'string' && part.trim())) errors.push('empty step')
  }

  const staples = recipe.lines.flatMap(line => catalog.staples.filter(staple => staple.id === line.id))
  if (recipe.category === 'hotpot') {
    if (staples.length > 1) errors.push('hotpot: 主食が2つ以上')
  } else if (staples.map(staple => staple.id).join(' ') !== `b:${recipe.category}`) {
    errors.push(`staple: ${recipe.category}`)
  }
  return errors
}

function checkRecipes(value: unknown, catalog: Catalog): string[] {
  if (!Array.isArray(value)) return ['recipes: 配列ではない']
  const problems: string[] = []
  const ids = new Set<string>()
  const names = new Set<string>()
  ;(value as unknown[]).forEach((recipe, index) => {
    const where = `recipes[${index}]`
    if (!isRecord(recipe)) return problems.push(`${where}: オブジェクトではない`)
    const shape = checkRecipeShape(where, recipe)
    problems.push(...shape)
    if (typeof recipe.id === 'string') {
      if (ids.has(recipe.id)) problems.push(`${where}: id が重複: ${recipe.id}`)
      ids.add(recipe.id)
    }
    if (typeof recipe.name === 'string') {
      if (names.has(recipe.name)) problems.push(`${where}: name が重複: ${recipe.name}`)
      names.add(recipe.name)
    }
    if (shape.length === 0) {
      problems.push(...checkRecipe(recipe as unknown as Recipe, catalog).map(error => `${where} ${recipe.id}: ${error}`))
    }
  })
  return problems
}

// 全部の値の検査。問題は1件ずつ文字列で返し、0件なら合格
export function checkData(input: Input): string[] {
  const seen = { ids: new Set<string>(), names: new Set<string>() }
  const catalog: Catalog = {
    ingredients: recordsOf<Ingredient>(input.ingredients),
    staples: recordsOf<Staple>(input.staples),
    seasonings: recordsOf<Seasoning>(input.seasonings),
  }
  const ids: Ids = {
    ingredients: new Set(catalog.ingredients.map(food => food.id)),
    staples: new Set(catalog.staples.map(food => food.id)),
    seasonings: new Set(catalog.seasonings.map(food => food.id)),
  }
  return [
    ...checkFoodList('ingredients', input.ingredients, seen),
    ...checkFoodList('staples', input.staples, seen),
    ...checkFoodList('seasonings', input.seasonings, seen),
    ...checkStarter(input.starter, ids),
    ...checkExtra(input.extra, ids),
    ...checkRecipes(input.recipes, catalog),
  ]
}
