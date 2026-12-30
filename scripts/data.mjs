#!/usr/bin/env node
// data/*.json の食材・料理・まずそろえるの一覧を、追加・変更・削除・絞り込みする命令。
//
// 書く前に、変更後のデータ全体を検査する（src/data/rules.ts の checkData と checkRecipe、
// 追加の料理を組み立てた後の id・名前の重複）。1つでも外れたら何も書かず、理由を出して終える。
// 書くときは一時ファイルに書いてから置き換える。形は JSON.stringify(値, null, 2) + "\n"（LF）。
//
//   node scripts/data.mjs (ingredient|seasoning|staple|recipe|extra|starter) (add|set|rm|list) … [--json] [--data <フォルダ>]
//
// 使い方は README.md の「料理と食材を追加する」を見る。--data は試験用に別のデータの場所を渡す。
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildExtraRecipes } from '../src/data/buildExtra.ts'
import { checkData, checkRecipe } from '../src/data/rules.ts'
import { allergens, categories, groups } from '../src/types.ts'

const defaultDataDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data')

// 種類 → data/ の中の項目の置き場（ファイル名は FILES）
const KEY_OF = {
  ingredient: 'ingredients',
  seasoning: 'seasonings',
  staple: 'staples',
  recipe: 'recipes',
  extra: 'extra',
  starter: 'starter',
}
const FILES = {
  ingredients: 'ingredients.json',
  seasonings: 'seasonings.json',
  staples: 'staples.json',
  recipes: 'recipes.json',
  extra: 'extra.json',
  starter: 'starter.json',
}
// 一覧の項目（書く順・必須・リスト型の項目）。extra は extra.json の rows の項目
const FLAT = {
  ingredient: {
    list: 'ingredients',
    idField: 'id',
    fields: ['id', 'name', 'group', 'heat', 'allergens', 'possible', 'spec'],
    required: ['id', 'name', 'group', 'heat', 'allergens', 'possible'],
    lists: ['allergens', 'possible'],
  },
  seasoning: {
    list: 'seasonings',
    idField: 'id',
    fields: ['id', 'name', 'allergens', 'possible', 'spec'],
    required: ['id', 'name', 'allergens', 'possible'],
    lists: ['allergens', 'possible'],
  },
  staple: {
    list: 'staples',
    idField: 'id',
    fields: ['id', 'name', 'kind', 'allergens', 'possible', 'spec'],
    required: ['id', 'name', 'kind', 'allergens', 'possible'],
    lists: ['allergens', 'possible'],
  },
  extra: {
    list: 'rows',
    idField: 'slug',
    fields: ['slug', 'name', 'category', 'minutes', 'season', 'keys', 'mix'],
    required: ['slug', 'name', 'category', 'minutes', 'season', 'keys', 'mix'],
    lists: [],
  },
}
const STARTER_KEY_OF_PREFIX = { i: 'ingredients', s: 'seasonings', b: 'staples' }
const KINDS = Object.keys(KEY_OF)
const VERBS = ['add', 'set', 'rm', 'list']

class UsageError extends Error {}

const canonical = value => `${JSON.stringify(value, null, 2)}\n`

function parseArgs(argv) {
  const opts = { json: false, dataDir: defaultDataDir, flags: {}, positional: [] }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--json') {
      opts.json = true
    } else if (token.startsWith('--')) {
      const name = token.slice(2)
      const value = argv[i + 1]
      if (!name || value === undefined || value.startsWith('--')) throw new UsageError(`${token} に値が無い`)
      if (token === '--data') {
        opts.dataDir = resolve(value)
      } else {
        if (name in opts.flags) throw new UsageError(`${token} が重複している`)
        opts.flags[name] = value
      }
      i++
    } else {
      opts.positional.push(token)
    }
  }
  return opts
}

// data/*.json を読む。読めない・整形済みでない（LF・2字下げ・末尾改行）ものは理由を返す
function loadData(dir) {
  const problems = []
  const data = {}
  for (const [key, file] of Object.entries(FILES)) {
    let text
    try {
      text = readFileSync(join(dir, file), 'utf8')
    } catch (error) {
      problems.push(`data/${file} を読めない: ${error.code ?? error.message}`)
      continue
    }
    try {
      const value = JSON.parse(text)
      if (text !== canonical(value)) problems.push(`data/${file} が整形済みでない（LF・2字下げ・末尾改行）`)
      data[key] = value
    } catch (error) {
      problems.push(`data/${file} が JSON として読めない: ${error.message}`)
    }
  }
  return { data, problems }
}

// 追加の料理を含む全部の料理（基本の料理の後ろに、追加の料理を組み立てて並べる）
function allRecipes(data) {
  return [...data.recipes, ...buildExtraRecipes(data.extra, data.ingredients)]
}

// 変更後のデータ全体の検査。問題を文字列で返す（0件なら合格）
function verify(data) {
  const problems = []
  try {
    problems.push(...checkData({
      ingredients: data.ingredients,
      staples: data.staples,
      seasonings: data.seasonings,
      starter: data.starter,
      extra: data.extra,
      recipes: data.recipes,
    }))
  } catch (error) {
    problems.push(`検査が止まった: ${error.message}`)
  }
  let extra
  try {
    extra = buildExtraRecipes(data.extra, data.ingredients)
  } catch (error) {
    return [...problems, `追加の料理の組み立てに失敗: ${error.message}`]
  }
  const catalog = { ingredients: data.ingredients, staples: data.staples, seasonings: data.seasonings }
  const ids = new Set()
  const names = new Set()
  for (const recipe of [...(Array.isArray(data.recipes) ? data.recipes : []), ...extra]) {
    if (ids.has(recipe.id)) problems.push(`料理の id が重複（追加の料理との比較を含む）: ${recipe.id}`)
    ids.add(recipe.id)
    if (names.has(recipe.name)) problems.push(`料理の名前が重複（追加の料理との比較を含む）: ${recipe.name}`)
    names.add(recipe.name)
  }
  for (const recipe of extra) {
    problems.push(...checkRecipe(recipe, catalog).map(error => `追加の料理 ${recipe.id}: ${error}`))
  }
  return problems
}

// 食材・主食・調味料を使っているもの（料理・まずそろえる・味付け・下ごしらえ）。消す前に確かめる
function usedBy(data, kind, id) {
  const reasons = []
  const users = allRecipes(data).filter(recipe => recipe.lines.some(line => line.id === id)).map(recipe => recipe.id)
  if (users.length > 0) reasons.push(`料理 ${users.length}件が使っている（${users.slice(0, 3).join(' ')}${users.length > 3 ? ' ほか' : ''}）`)
  for (const key of ['ingredients', 'seasonings', 'staples']) {
    if (data.starter[key].includes(id)) reasons.push(`まずそろえる（starter.${key}）が使っている`)
  }
  if (kind === 'seasoning') {
    for (const [key, list] of Object.entries(data.extra.seasons)) {
      if (list.some(taste => taste.id === id)) reasons.push(`味付け（extra.seasons.${key}）が使っている`)
    }
  }
  if (kind === 'ingredient' && Object.hasOwn(data.extra.preps, id.slice(2))) {
    reasons.push(`下ごしらえ（extra.preps.${id.slice(2)}）が残っている。この命令では消せない`)
  }
  return reasons
}

// フラグの文字の値を、項目の型にする（値の正しさは verify が見る）
function valueOf(spec, field, raw) {
  if (spec.lists.includes(field)) return raw === 'none' ? [] : raw.split(',').map(item => item.trim())
  if (field === 'minutes') return Number(raw)
  if (field === 'mix') return raw === 'true' ? true : raw === 'false' ? false : raw
  if (field === 'spec' && raw === 'none') return undefined
  return raw
}

// 既存の項目（base）にフラグを重ねて、項目の書く順に並べた新しい項目を作る
function recordOf(spec, flags, base) {
  const values = { ...base }
  for (const field of spec.fields) {
    if (field in flags) values[field] = valueOf(spec, field, flags[field])
  }
  const record = {}
  for (const field of spec.fields) {
    if (values[field] !== undefined) record[field] = values[field]
  }
  return record
}

function allowedFlags(kind, verb) {
  if (kind === 'starter') return []
  if (kind === 'recipe') return verb === 'list' ? ['category', 'uses', 'allergen', 'text'] : verb === 'add' || verb === 'set' ? ['file'] : []
  const spec = FLAT[kind]
  if (verb === 'list') return kind === 'ingredient' || kind === 'extra' ? ['category', 'allergen', 'text'] : ['allergen', 'text']
  if (verb === 'rm') return []
  // set では項目の id（slug）は変えない
  return verb === 'add' ? spec.fields : spec.fields.filter(field => field !== spec.idField)
}

function readRecipeFile(path) {
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new UsageError(`--file を JSON として読めない: ${error.message}`)
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new UsageError('--file はオブジェクトの JSON にする')
  return value
}

// add・set・rm の本体。複製した data を書き換え、問題（problems）と結果の説明（summary）を返す
function change(kind, verb, data, positional, flags) {
  const next = structuredClone(data)
  const problems = []
  const summary = { action: verb, kind }

  if (kind === 'starter') {
    const starter = next.starter
    if (verb === 'set') {
      const key = positional[2]
      if (!['ingredients', 'seasonings', 'staples'].includes(key)) throw new UsageError('starter set の種類は ingredients・seasonings・staples')
      starter[key] = positional.slice(3)
      summary.id = key
      return { next, problems, summary }
    }
    const id = positional[2]
    if (!id) throw new UsageError('starter の id が無い')
    const key = STARTER_KEY_OF_PREFIX[id.split(':')[0]]
    if (!key) throw new UsageError(`starter に入れられない id: ${id}`)
    summary.id = id
    const at = starter[key].indexOf(id)
    if (verb === 'add') {
      if (at >= 0) problems.push(`すでにある: ${id}`)
      else starter[key].push(id)
    } else if (at < 0) {
      problems.push(`starter に無い: ${id}`)
    } else {
      starter[key].splice(at, 1)
    }
    return { next, problems, summary }
  }

  const list = kind === 'extra' ? next.extra.rows : kind === 'recipe' ? next.recipes : next[FLAT[kind].list]

  if (kind === 'recipe') {
    if (verb === 'add') {
      if (!flags.file) throw new UsageError('recipe add には --file（料理の JSON）が要る')
      const record = readRecipeFile(flags.file)
      summary.id = record.id
      if (list.some(item => item.id === record.id)) problems.push(`id が重複: ${record.id}`)
      list.push(record)
      return { next, problems, summary }
    }
    if (verb === 'set' && !flags.file) throw new UsageError('recipe set には --file（料理の JSON）が要る')
  }

  const spec = FLAT[kind]
  const idField = spec?.idField ?? 'id'

  if (verb === 'add' && kind !== 'recipe') {
    const id = flags[idField]
    if (id === undefined) throw new UsageError(`--${idField} が無い`)
    summary.id = id
    const record = recordOf(spec, flags, {})
    for (const field of spec.required) {
      if (record[field] === undefined) {
        problems.push(`必須の項目が無い: ${field}${spec.lists.includes(field) ? '（無い場合は none と書く）' : ''}`)
      }
    }
    if (list.some(item => item[idField] === id)) problems.push(`${idField} が重複: ${id}`)
    list.push(record)
    return { next, problems, summary }
  }

  const id = positional[2]
  if (!id) throw new UsageError(`${kind} の ${idField} が無い`)
  summary.id = id
  const at = list.findIndex(item => item[idField] === id)
  if (at < 0) return { next, problems: [`無い: ${id}`], summary }

  if (verb === 'set') {
    if (kind === 'recipe') {
      const record = readRecipeFile(flags.file)
      if (record.id !== id) problems.push(`--file の id（${record.id}）が指定の id（${id}）と違う`)
      list[at] = record
    } else {
      list[at] = recordOf(spec, flags, list[at])
    }
    return { next, problems, summary }
  }

  // rm
  if (kind !== 'recipe' && kind !== 'extra') {
    const reasons = usedBy(next, kind, id)
    if (reasons.length > 0) return { next, problems: reasons.map(reason => `消せない（${reason}）: ${id}`), summary }
  }
  list.splice(at, 1)
  return { next, problems, summary }
}

// 一覧の絞り込み。表示する項目を返す
function listItems(kind, data, flags) {
  if (flags.allergen !== undefined && !allergens.includes(flags.allergen)) throw new UsageError(`知らないアレルゲン: ${flags.allergen}`)
  if (flags.category !== undefined) {
    const known = kind === 'ingredient' ? groups : categories
    if (!known.includes(flags.category)) throw new UsageError(`知らない${kind === 'ingredient' ? ' group' : '分類'}: ${flags.category}`)
  }
  const matchText = (name, id) => flags.text === undefined || name.includes(flags.text) || id.includes(flags.text)

  if (kind === 'recipe') {
    const foods = new Map([...data.ingredients, ...data.staples, ...data.seasonings].map(food => [food.id, food]))
    return allRecipes(data).filter(recipe =>
      (flags.category === undefined || recipe.category === flags.category)
      && (flags.uses === undefined || recipe.lines.some(line => line.id === flags.uses))
      && (flags.allergen === undefined || recipe.lines.some(line => {
        const food = foods.get(line.id)
        return food !== undefined && (food.allergens.includes(flags.allergen) || food.possible.includes(flags.allergen))
      }))
      && matchText(recipe.name, recipe.id),
    )
  }
  if (kind === 'extra') {
    return data.extra.rows.filter(row =>
      (flags.category === undefined || row.category === flags.category) && matchText(row.name, row.slug),
    )
  }
  return data[FLAT[kind].list].filter(food =>
    (flags.category === undefined || food.group === flags.category)
    && (flags.allergen === undefined || food.allergens.includes(flags.allergen) || food.possible.includes(flags.allergen))
    && matchText(food.name, food.id),
  )
}

function printList(kind, items, json) {
  if (json) {
    console.log(JSON.stringify(items, null, 2))
    return
  }
  for (const item of items) {
    if (kind === 'recipe') console.log(`${item.id}\t${item.name}\t${item.category}\t${item.minutes}分\t${item.status}`)
    else if (kind === 'extra') console.log(`${item.slug}\t${item.name}\t${item.category}\t${item.minutes}分`)
    else console.log(`${item.id}\t${item.name}\t${item.group ?? item.kind ?? ''}`)
  }
}

function refuse(opts, problems) {
  if (opts.json) console.log(JSON.stringify({ ok: false, problems }, null, 2))
  else {
    console.error('書き込みを断りました。何も書いていません。理由:')
    for (const problem of problems) console.error(`- ${problem}`)
  }
  return 1
}

function run(argv) {
  const opts = parseArgs(argv)
  const [kind, verb] = opts.positional
  if (!KINDS.includes(kind) || !VERBS.includes(verb)) {
    throw new UsageError('使い方: node scripts/data.mjs (ingredient|seasoning|staple|recipe|extra|starter) (add|set|rm|list) … [--json] [--data <フォルダ>]')
  }
  const allowed = allowedFlags(kind, verb)
  for (const name of Object.keys(opts.flags)) {
    if (!allowed.includes(name)) throw new UsageError(`${kind} ${verb} では --${name} は使えない`)
  }

  const { data, problems: loadProblems } = loadData(opts.dataDir)
  if (loadProblems.length > 0) return refuse(opts, loadProblems)

  if (verb === 'list') {
    if (kind === 'starter') {
      if (opts.json) console.log(JSON.stringify(data.starter, null, 2))
      else for (const key of ['ingredients', 'seasonings', 'staples']) console.log(`${key}: ${data.starter[key].join(' ')}`)
      return 0
    }
    printList(kind, listItems(kind, data, opts.flags), opts.json)
    return 0
  }

  const { next, problems: changeProblems, summary } = change(kind, verb, data, opts.positional, opts.flags)
  const problems = changeProblems.length > 0 ? changeProblems : verify(next)
  if (problems.length > 0) return refuse(opts, problems)

  const key = KEY_OF[kind]
  const file = FILES[key]
  const path = join(opts.dataDir, file)
  const tmp = `${path}.${process.pid}.tmp`
  try {
    writeFileSync(tmp, canonical(next[key]), 'utf8')
    renameSync(tmp, path)
  } catch (error) {
    try {
      unlinkSync(tmp)
    } catch {
      // 一時ファイルが作られていなければ掃除は要らない
    }
    throw error
  }
  const done = { ok: true, ...summary, file }
  if (opts.json) console.log(JSON.stringify(done))
  else console.log(`${{ add: '追加', set: '変更', rm: '削除' }[verb]}しました: ${kind} ${summary.id}（${file}）`)
  return 0
}

try {
  process.exitCode = run(process.argv.slice(2))
} catch (error) {
  if (error instanceof UsageError) {
    console.error(`使い方の誤り: ${error.message}`)
    process.exitCode = 2
  } else {
    console.error(`エラー: ${error.message}`)
    process.exitCode = 1
  }
}
