import { describe, expect, it } from 'vitest'
import type { Catalog, Recipe } from '../types'
import { catalog } from './index'
import { checkData, checkRecipe, type Input } from './rules'
import extraJson from '../../data/extra.json'
import ingredientsJson from '../../data/ingredients.json'
import recipesJson from '../../data/recipes.json'
import seasoningsJson from '../../data/seasonings.json'
import staplesJson from '../../data/staples.json'
import starterJson from '../../data/starter.json'

// JSON を読んだ後の値の検査（rules.ts）が、型で守っていた決まりを外れた値で断ることを確かめる。
// 各試験は1つの決まりだけを壊す。壊す前の JSON は合格していることも最初に確かめる。
const good = (): Input => structuredClone({
  ingredients: ingredientsJson,
  staples: staplesJson,
  seasonings: seasoningsJson,
  starter: starterJson,
  extra: extraJson,
  recipes: recipesJson,
}) as Input

type Mutable = Record<string, any>
const firstRecipe = (input: Input): Mutable => (input.recipes as Mutable[])[0]
const firstIngredient = (input: Input): Mutable => (input.ingredients as Mutable[])[0]
const eggRice = (): Recipe => structuredClone(recipesJson[0]) as Recipe
const realCatalog: Catalog = catalog

describe('rules.ts の値の検査', () => {
  it('壊す前の JSON は合格する', () => {
    expect(checkData(good())).toEqual([])
  })

  // --- 食材・主食・調味料（型の id・列挙値・アレルゲンの代わり）---
  it('id の接頭辞・形が違う食材を断る', () => {
    const input = good()
    firstIngredient(input).id = 'x:pork'
    expect(checkData(input).join('\n')).toContain('id の形が違う: x:pork')
  })

  it('id の重複を断る', () => {
    const input = good()
    ;(input.ingredients as Mutable[])[1].id = firstIngredient(input).id
    expect(checkData(input).join('\n')).toContain('id が重複')
  })

  it('知らないアレルゲンを断る', () => {
    const input = good()
    firstIngredient(input).allergens = ['未知の食品']
    expect(checkData(input).join('\n')).toContain('知らないアレルゲン: 未知の食品')
  })

  it('知らない group・heat・kind を断る', () => {
    const input = good()
    firstIngredient(input).group = 'fruit'
    firstIngredient(input).heat = 'steam'
    ;(input.staples as Mutable[])[0].kind = 'corn'
    const errors = checkData(input).join('\n')
    expect(errors).toContain('group が知らない値: fruit')
    expect(errors).toContain('heat が知らない値: steam')
    expect(errors).toContain('kind が知らない値: corn')
  })

  it('名前の重複を断る', () => {
    const input = good()
    ;(input.ingredients as Mutable[])[1].name = firstIngredient(input).name
    expect(checkData(input).join('\n')).toContain('name が重複')
  })

  it('知らない項目（型にない余計な項目）を断る', () => {
    const input = good()
    firstIngredient(input).comment = '余計な項目'
    expect(checkData(input).join('\n')).toContain('知らない項目 comment')
  })

  // --- 料理の形（型の id・status・category・minutes・steps の代わり）---
  it('料理の id の形・status・category・minutes を断る', () => {
    const input = good()
    const recipe = firstRecipe(input)
    recipe.id = 'recipe-1'
    recipe.status = '保留'
    recipe.category = 'soba'
    recipe.minutes = 0
    const errors = checkData(input).join('\n')
    expect(errors).toContain('id の形が違う: recipe-1')
    expect(errors).toContain('status が知らない値: 保留')
    expect(errors).toContain('category が知らない値: soba')
    expect(errors).toContain('minutes が正の整数ではない')
  })

  it('手順が0工程・6工程・空の工程を断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, steps: [] }, realCatalog)).toContain('steps: 0工程')
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, ['a'], ['b'], ['c']] }, realCatalog))
      .toContain(`steps: ${recipe.steps.length + 3}工程`)
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, ['  ']] }, realCatalog)).toContain('empty step')
  })

  // --- 分量（型の Line.unit・Amount の代わり）---
  it('卵の単位が個でない・水の単位が ml でないのを断る', () => {
    const recipe = eggRice()
    const egg = recipe.lines.find(line => line.id === 'i:egg')!
    expect(checkRecipe({ ...recipe, lines: recipe.lines.map(line => line === egg ? { ...line, unit: 'g' } : line) } as Recipe, realCatalog))
      .toContain('unit: i:egg g')
    // 水の行がある料理（卵ご飯には水が無い）で、水の単位の検査を必ず通す。
    const water = structuredClone(recipesJson.find(r => r.lines.some(line => line.id === 'water'))) as Recipe
    const waterLine = water.lines.find(line => line.id === 'water')!
    expect(checkRecipe({ ...water, lines: water.lines.map(line => line === waterLine ? { ...line, unit: 'g' } : line) } as Recipe, realCatalog))
      .toContain('unit: water g')
  })

  it('食材の分母が1でない分量を断る', () => {
    const recipe = eggRice()
    const target = recipe.lines.find(line => line.id.startsWith('i:'))!
    const bad = { ...recipe, lines: recipe.lines.map(line => line === target ? { ...line, perPerson: { n: 100, d: 2 } } : line) } as Recipe
    expect(checkRecipe(bad, realCatalog)).toContain(`d: ${target.id} 2`)
  })

  it('分子が0以下の分量を断る（形の検査）', () => {
    const input = good()
    firstRecipe(input).lines[1].perPerson = { n: 0, d: 1 }
    expect(checkData(input).join('\n')).toContain('perPerson.n が正の整数ではない')
  })

  it('調味料に知らない単位を断る', () => {
    const recipe = structuredClone(recipesJson.find(r => r.lines.some(line => line.id.startsWith('s:')))) as Recipe
    const seasoning = recipe.lines.find(line => line.id.startsWith('s:'))!
    const bad = { ...recipe, lines: recipe.lines.map(line => line === seasoning ? { ...line, unit: '大さじ' } : line) } as Recipe
    expect(checkRecipe(bad, realCatalog)).toContain(`unit: ${seasoning.id} 大さじ`)
  })

  // --- 参照（型の Part・Line と食材の対応の代わり）---
  it('手順にあるが材料にない・材料にあるが手順にない食材を断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, steps: recipe.steps.slice(0, 2) }, realCatalog)).toContain('unused: b:rice')
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, [{ use: 'i:unknown' }]] } as Recipe, realCatalog))
      .toContain('unknown: i:unknown')
    expect(checkRecipe({ ...recipe, lines: recipe.lines.filter(line => line.id !== 'b:rice') }, realCatalog)).toContain('unlisted: b:rice')
  })

  it('材料にない食材の確認（check）を断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, [{ check: 'i:pork', state: '中心に赤みがなくなるまで火を通す。' }]] } as Recipe, realCatalog))
      .toContain('unexpected check: i:pork')
  })

  it('手順の文に食材名・分量・調味料の直書きを断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, ['塩を振る。']] }, realCatalog)).toContain('literal: 塩を振る。')
    expect(checkRecipe({ ...recipe, steps: [...recipe.steps, ['卵を2個入れる。']] }, realCatalog)).toContain('literal: 卵を2個入れる。')
  })

  it('分類と主食が合わないのを断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, category: 'pasta' }, realCatalog)).toContain('staple: pasta')
  })

  // --- 加熱の確認（型で守れなくなる肉・卵・魚介の確認）---
  it('肉・卵の加熱確認が無い・具体的でないのを断る', () => {
    const recipe = eggRice()
    expect(checkRecipe({ ...recipe, steps: [[{ use: 'i:egg' }], ['盛る。']] } as Recipe, realCatalog))
      .toContain('missing check: i:egg')
    expect(checkRecipe({ ...recipe, steps: [[{ use: 'i:egg' }], [{ check: 'i:egg', state: '火を通す。' }]] } as Recipe, realCatalog))
      .toContain('missing state: i:egg')
  })

  // --- 外部の参照（starter・extra）---
  it('まずそろえるの知らない id を断る', () => {
    const input = good()
    ;(input.starter as Mutable).seasonings = ['s:unknown']
    expect(checkData(input).join('\n')).toContain('starter.seasonings: 知らない id: s:unknown')
  })

  it('下ごしらえの食材がない・味付けがない・stage が知らない値を断る', () => {
    const input = good()
    const extra = input.extra as Mutable
    extra.preps['none'] = { grams: 10, stage: 'main', cut: '切る' }
    extra.preps[Object.keys(extra.preps)[0]].stage = 'bake'
    extra.rows[0].season = 'unknown-season'
    extra.rows[0].keys = `${extra.rows[0].keys} zz`
    const errors = checkData(input).join('\n')
    expect(errors).toContain('食材がない: i:none')
    expect(errors).toContain('stage が知らない値: bake')
    expect(errors).toContain('味付けがない: unknown-season')
    expect(errors).toContain('下ごしらえがない食材: zz')
  })

  it('味付けの調味料・単位・分量の形を断る', () => {
    const input = good()
    const extra = input.extra as Mutable
    const key = Object.keys(extra.seasons)[0]
    extra.seasons[key][0].id = 's:nothing'
    extra.seasons[key][0].unit = '大さじ'
    extra.seasons[key][0].n = 0
    const errors = checkData(input).join('\n')
    expect(errors).toContain('調味料がない: s:nothing')
    expect(errors).toContain('unit が知らない値: 大さじ')
    expect(errors).toContain('n・d が正の整数ではない')
  })

  it('主食の分類と stapleGrams の不足を断る', () => {
    const input = good()
    delete (input.extra as Mutable).stapleGrams.rice
    expect(checkData(input).join('\n')).toContain('extra.stapleGrams.rice が無い')
  })
})
