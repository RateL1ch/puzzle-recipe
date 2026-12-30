#!/usr/bin/env node
// data/*.json の食材・料理・まずそろえるの一覧を、追加・変更・削除・絞り込みする命令。
//
// 終了コード: 0 できた・1 確かめて断った（何も書いていない）・2 使い方の誤り、読めない・書けない・鍵が取れない。
// 戻り値（--json のとき・stdout）: {ok, action, changed, problems} と、一覧は items を足す。
// 問題1件の形: {kind, source, target, message, id}（つながりの計画の形に合わせる）。
//
// 書く前に、変更後のデータ全体を検査する（src/data/rules.ts の checkData と checkRecipe、
// 追加の料理を組み立てた後の id・名前の重複）。1つでも外れたら何も書かず、理由を全部出して終える。
// 書くときは data/ の鍵（排他作成のファイル）を取り、読んだ後に変わっていないか確かめてから、
// 一時ファイルに書いて置き換える。形は JSON.stringify(値, null, 2) + "\n"（LF）。
//
//   node scripts/data.mjs (ingredient|seasoning|staple|recipe|extra|starter) (add|set|rm|list) … [--json] [--data <フォルダ>]
//
// 使い方は README.md の「料理と食材を追加する」を見る。--data は試験用に別のデータの場所を渡す。
// DATA_LOCK_WAIT_MS は鍵を待つ時間（ミリ秒）。試験で短くするためだけに使う。
import { closeSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync, writeSync } from 'node:fs'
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
const STARTER_PREFIX_OF_KEY = { ingredients: 'i', seasonings: 's', staples: 'b' }
const KINDS = Object.keys(KEY_OF)
const VERBS = ['add', 'set', 'rm', 'list']
const USAGE = '使い方: node scripts/data.mjs (ingredient|seasoning|staple|recipe|extra|starter) (add|set|rm|list) … [--json] [--data <フォルダ>]'
const HINT = 'npm test で確かめてから、コミットしてください。'

const LOCK_FILE = '.data-write.lock'
const LOCK_STALE_MS = 60_000
const LOCK_WAIT_MS = Number(process.env.DATA_LOCK_WAIT_MS ?? 10_000)
const RENAME_TRIES = 5
const RETRYABLE = new Set(['EPERM', 'EACCES', 'EBUSY'])

// 使い方の誤り（終了2）。命令の中で1つずつ作らず、usageMessages が全部まとめて返す
class UsageError extends Error {}
// 読めない・書けない・鍵が取れない（終了2）
class CommandError extends Error {}

const canonical = value => `${JSON.stringify(value, null, 2)}\n`
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const problem = (kind, source, message, { id = null, target = null } = {}) => ({ kind, source, target, message, id })
const sourceOf = key => `data/${FILES[key]}`

// 検査が返す「場所: 文」の文字列を、問題1件の形にする
const FILE_OF_WHERE = { ingredients: 'ingredients', staples: 'staples', seasonings: 'seasonings', starter: 'starter', extra: 'extra', recipes: 'recipes' }
function fromCheck(message) {
  const where = message.match(/^([a-z]+)/)?.[1]
  const source = where && Object.hasOwn(FILE_OF_WHERE, where) ? sourceOf(FILE_OF_WHERE[where]) : message.startsWith('追加の料理') ? sourceOf('extra') : null
  const kind = /重複/.test(message) ? 'duplicate' : /知らない id|がない|unknown:/.test(message) ? 'unknown_id' : 'bad_value'
  return problem(kind, source, message)
}

function uniqueProblems(list) {
  const seen = new Set()
  return list.filter(item => {
    const key = JSON.stringify(item)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// 引数を読む。誤りは止めずに usage へ集める
function parseArgs(argv) {
  const opts = { json: false, dataDir: defaultDataDir, flags: {}, unset: [], positional: [], usage: [] }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--json') {
      opts.json = true
      continue
    }
    if (!token.startsWith('--')) {
      opts.positional.push(token)
      continue
    }
    const name = token.slice(2)
    const value = argv[i + 1]
    if (!name) {
      opts.usage.push(`${token} は名前が無い`)
      continue
    }
    if (value === undefined || value.startsWith('--')) {
      opts.usage.push(`${token} に値が無い`)
      continue
    }
    i++
    if (name === 'data') {
      if (opts.dataDir !== defaultDataDir) opts.usage.push('--data が重複している')
      opts.dataDir = resolve(value)
    } else if (name === 'unset') {
      opts.unset.push(value)
    } else if (Object.hasOwn(opts.flags, name)) {
      opts.usage.push(`${token} が重複している`)
    } else {
      opts.flags[name] = value
    }
  }
  return opts
}

// 動作ごとの使い方の誤りを全部返す（0件なら、引数は使える）
function usageMessages(opts) {
  const [kind, verb] = opts.positional
  const messages = [...opts.usage]
  if (!KINDS.includes(kind) || !VERBS.includes(verb)) {
    messages.push(USAGE)
    return messages
  }
  const flat = FLAT[kind]
  const allowed = allowedFlags(kind, verb)
  for (const name of Object.keys(opts.flags)) {
    if (!allowed.includes(name)) messages.push(`${kind} ${verb} では --${name} は使えない`)
  }
  if (opts.unset.length > 0 && !(flat && verb === 'set')) messages.push(`--unset は ${kind} set だけで使える`)
  const rest = opts.positional.slice(2)

  if (kind === 'starter') {
    if (verb === 'list') {
      if (rest.length > 0) messages.push('starter list は位置引数を取らない')
    } else if (verb === 'set') {
      const [key, ...ids] = rest
      if (!Object.hasOwn(STARTER_PREFIX_OF_KEY, key)) messages.push('starter set の種類は ingredients・seasonings・staples')
      if (ids.length === 0) messages.push('starter set には id を1件以上渡す')
    } else if (rest.length !== 1) {
      messages.push(`starter ${verb} には id を1つ渡す（${rest.length}個渡された）`)
    }
    return messages
  }

  if (verb === 'list') {
    if (rest.length > 0) messages.push(`${kind} list は位置引数を取らない（絞り込みは --category など）`)
    if (opts.flags.allergen !== undefined && !allergens.includes(opts.flags.allergen)) {
      messages.push(`知らないアレルゲン: ${opts.flags.allergen}`)
    }
    if (opts.flags.category !== undefined) {
      const known = kind === 'ingredient' ? groups : categories
      if (!known.includes(opts.flags.category)) messages.push(`知らない${kind === 'ingredient' ? ' group' : '分類'}: ${opts.flags.category}`)
    }
    return messages
  }

  if (verb === 'add') {
    if (rest.length > 0) messages.push(`${kind} add は位置引数を取らない（項目は --項目 で渡す）`)
    if (kind === 'recipe') {
      if (!opts.flags.file) messages.push('recipe add には --file（料理の JSON）が要る')
    } else if (!opts.flags[flat.idField]) {
      messages.push(`--${flat.idField} が無い`)
    }
    return messages
  }

  // rm・set
  if (rest.length === 0) messages.push(`${kind} ${verb} には ${kind === 'recipe' ? 'id' : flat?.idField ?? 'id'} が要る`)
  if (verb === 'rm') {
    if (rest.length > 1) messages.push(`rm の位置引数は id の1つだけ（余り: ${rest.slice(1).join(' ')}）`)
    return messages
  }
  if (kind === 'recipe') {
    if (!opts.flags.file) messages.push('recipe set には --file（料理の JSON）が要る')
    if (rest.length > 1) messages.push('recipe set は 項目=値 を受け付けない（料理全体は --file で渡す）')
    return messages
  }
  const tokens = rest.slice(1)
  for (const token of tokens) {
    if (!token.includes('=')) messages.push(`set の項目は 項目=値 の形で渡す: ${token}`)
  }
  const plan = setPlan(opts, flat)
  for (const field of plan.duplicates) messages.push(`同じ項目を2回以上指定: ${field}`)
  if (tokens.length + Object.keys(opts.flags).length + opts.unset.length === 0) {
    messages.push(`${kind} set は変える項目を1つ以上渡す（項目=値・--項目・--unset 項目）`)
  }
  return messages
}

// set の指定を、項目名 → 生の値 の形にまとめる（フラグと 項目=値 の両方）
function setPlan(opts, spec) {
  const assign = { ...opts.flags }
  const duplicates = []
  for (const token of opts.positional.slice(3)) {
    const at = token.indexOf('=')
    if (at < 0) continue
    const field = token.slice(0, at)
    if (Object.hasOwn(assign, field)) duplicates.push(field)
    assign[field] = token.slice(at + 1)
  }
  for (const field of opts.unset) {
    if (Object.hasOwn(assign, field) && !duplicates.includes(field)) duplicates.push(field)
  }
  const unknown = [...new Set([...Object.keys(assign), ...opts.unset])]
    .filter(field => !spec.fields.includes(field) || field === spec.idField)
  return { assign, unset: opts.unset, unknown, duplicates: [...new Set(duplicates)] }
}

// data/*.json を読む。読めない・JSON として壊れているものは終了2、整形済みでないものは断り（問題）として返す
function loadData(dir) {
  const data = {}
  const raw = {}
  const problems = []
  for (const [key, file] of Object.entries(FILES)) {
    let text
    try {
      text = readFileSync(join(dir, file), 'utf8')
    } catch (error) {
      throw new CommandError(`data/${file} を読めない: ${error.code ?? error.message}`)
    }
    let value
    try {
      value = JSON.parse(text)
    } catch (error) {
      throw new CommandError(`data/${file} が JSON として読めない: ${error.message}`)
    }
    if (text !== canonical(value)) problems.push(problem('bad_value', sourceOf(key), `data/${file} が整形済みでない（LF・2字下げ・末尾改行）`))
    data[key] = value
    raw[file] = text
  }
  return { data, raw, problems }
}

// 追加の料理を含む全部の料理（基本の料理の後ろに、追加の料理を組み立てて並べる）
function allRecipes(data) {
  return [...data.recipes, ...buildExtraRecipes(data.extra, data.ingredients)]
}

// 変更後のデータ全体の検査。問題の形で返す（0件なら合格）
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
    }).map(fromCheck))
  } catch (error) {
    problems.push(problem('bad_value', null, `検査が止まった: ${error.message}`))
  }
  let extra
  try {
    extra = buildExtraRecipes(data.extra, data.ingredients)
  } catch (error) {
    return [...problems, problem('bad_value', sourceOf('extra'), `追加の料理の組み立てに失敗: ${error.message}`)]
  }
  const catalog = { ingredients: data.ingredients, staples: data.staples, seasonings: data.seasonings }
  const ids = new Set()
  const names = new Set()
  for (const recipe of [...(Array.isArray(data.recipes) ? data.recipes : []), ...extra]) {
    if (ids.has(recipe.id)) problems.push(problem('duplicate', sourceOf('recipes'), `料理の id が重複（追加の料理との比較を含む）: ${recipe.id}`, { id: recipe.id }))
    ids.add(recipe.id)
    if (names.has(recipe.name)) problems.push(problem('duplicate', sourceOf('recipes'), `料理の名前が重複（追加の料理との比較を含む）: ${recipe.name}`, { id: recipe.id }))
    names.add(recipe.name)
  }
  for (const recipe of extra) {
    for (const message of checkRecipe(recipe, catalog)) problems.push(fromCheck(`追加の料理 ${recipe.id}: ${message}`))
  }
  return problems
}

// 食材・主食・調味料を使っているもの（料理・まずそろえる・味付け・下ごしらえ）。残る1件ごとに問題を返す
function usedBy(data, kind, id) {
  const problems = []
  for (const recipe of allRecipes(data).filter(recipe => recipe.lines.some(line => line.id === id))) {
    const source = data.recipes.includes(recipe) ? sourceOf('recipes') : sourceOf('extra')
    problems.push(problem('in_use', source, `消せない（料理 ${recipe.id} が使っている）: ${id}`, { id: recipe.id, target: id }))
  }
  for (const key of ['ingredients', 'seasonings', 'staples']) {
    if (data.starter[key].includes(id)) {
      problems.push(problem('in_use', sourceOf('starter'), `消せない（まずそろえる（starter.${key}）が使っている）: ${id}`, { id: `starter.${key}`, target: id }))
    }
  }
  if (kind === 'seasoning') {
    for (const [key, list] of Object.entries(data.extra.seasons)) {
      if (list.some(taste => taste.id === id)) {
        problems.push(problem('in_use', sourceOf('extra'), `消せない（味付け（extra.seasons.${key}）が使っている）: ${id}`, { id: `extra.seasons.${key}`, target: id }))
      }
    }
  }
  if (kind === 'ingredient' && Object.hasOwn(data.extra.preps, id.slice(2))) {
    problems.push(problem('in_use', sourceOf('extra'), `消せない（下ごしらえ（extra.preps.${id.slice(2)}）が残っている。この命令では消せない）: ${id}`, { id: `extra.preps.${id.slice(2)}`, target: id }))
  }
  return problems
}

// フラグや項目=値の文字を、項目の型にする（値の正しさは verify が見る）
function valueOf(spec, field, raw) {
  if (spec.lists.includes(field)) return raw === 'none' ? [] : raw.split(',').map(item => item.trim())
  if (field === 'minutes') return Number(raw)
  if (field === 'mix') return raw === 'true' ? true : raw === 'false' ? false : raw
  if (field === 'spec' && raw === 'none') return undefined
  return raw
}

// 項目の書く順に並べ、値が無い（undefined）ものを落とす
function orderRecord(spec, values) {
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

// add・set・rm の本体。複製した data を書き換え、問題と結果の説明（summary）を返す
function change(kind, verb, data, opts) {
  const next = structuredClone(data)
  const problems = []
  const summary = { action: `${kind} ${verb}`, id: null }
  const rest = opts.positional.slice(2)

  if (kind === 'starter') {
    const starter = next.starter
    if (verb === 'set') {
      const [key, ...ids] = rest
      summary.id = key
      for (const id of ids) {
        if (!id.startsWith(`${STARTER_PREFIX_OF_KEY[key]}:`)) problems.push(problem('bad_value', sourceOf('starter'), `${key} には入れられない id: ${id}`, { id }))
      }
      starter[key] = ids
      return { next, problems, summary }
    }
    const id = rest[0]
    summary.id = id
    const prefix = id.split(':')[0]
    const key = Object.hasOwn(STARTER_KEY_OF_PREFIX, prefix) ? STARTER_KEY_OF_PREFIX[prefix] : undefined
    if (!key) return { next, problems: [problem('bad_value', sourceOf('starter'), `starter に入れられない id: ${id}`, { id })], summary }
    const at = starter[key].indexOf(id)
    if (verb === 'add') {
      if (at >= 0) problems.push(problem('duplicate', sourceOf('starter'), `すでにある: ${id}`, { id }))
      else starter[key].push(id)
    } else if (at < 0) {
      problems.push(problem('unknown_id', sourceOf('starter'), `starter に無い: ${id}`, { id }))
    } else {
      starter[key].splice(at, 1)
    }
    return { next, problems, summary }
  }

  const spec = FLAT[kind]
  const idField = spec?.idField ?? 'id'
  const file = sourceOf(KEY_OF[kind])
  const list = kind === 'extra' ? next.extra.rows : kind === 'recipe' ? next.recipes : next[spec.list]

  if (verb === 'add') {
    if (kind === 'recipe') {
      const record = readRecipeFile(opts.flags.file)
      summary.id = record.id
      if (list.some(item => item.id === record.id)) problems.push(problem('duplicate', file, `id が重複: ${record.id}`, { id: record.id }))
      list.push(record)
      return { next, problems, summary }
    }
    const id = opts.flags[idField]
    summary.id = id
    const values = {}
    for (const field of spec.fields) {
      if (Object.hasOwn(opts.flags, field)) values[field] = valueOf(spec, field, opts.flags[field])
    }
    const record = orderRecord(spec, values)
    for (const field of spec.required) {
      if (record[field] === undefined) {
        problems.push(problem('bad_value', file, `必須の項目が無い: ${field}${spec.lists.includes(field) ? '（無い場合は none と書く）' : ''}`, { id }))
      }
    }
    if (list.some(item => item[idField] === id)) problems.push(problem('duplicate', file, `${idField} が重複: ${id}`, { id }))
    list.push(record)
    return { next, problems, summary }
  }

  const id = rest[0]
  summary.id = id
  const at = list.findIndex(item => item[idField] === id)
  if (at < 0) return { next, problems: [problem('unknown_id', file, `無い: ${id}`, { id })], summary }

  if (verb === 'set') {
    if (kind === 'recipe') {
      const record = readRecipeFile(opts.flags.file)
      if (record.id !== id) problems.push(problem('bad_value', file, `--file の id（${record.id}）が指定の id（${id}）と違う`, { id }))
      list[at] = record
      return { next, problems, summary }
    }
    const plan = setPlan(opts, spec)
    for (const field of plan.unknown) {
      problems.push(problem('bad_value', file, `知らない項目（変えられない項目を含む）: ${field}`, { id }))
    }
    const values = { ...list[at] }
    for (const [field, raw] of Object.entries(plan.assign)) {
      if (spec.fields.includes(field) && field !== idField) values[field] = valueOf(spec, field, raw)
    }
    for (const field of plan.unset) {
      if (spec.fields.includes(field) && field !== idField) delete values[field]
    }
    list[at] = orderRecord(spec, values)
    for (const field of spec.required) {
      if (list[at][field] === undefined) problems.push(problem('bad_value', file, `必須の項目が無い: ${field}`, { id }))
    }
    return { next, problems, summary }
  }

  // rm（料理・追加の料理は、ほかの項目から参照されない）
  if (kind !== 'recipe' && kind !== 'extra') problems.push(...usedBy(next, kind, id))
  if (problems.length === 0) list.splice(at, 1)
  return { next, problems, summary }
}

// 一覧の絞り込み。表示する項目を返す（使い方の誤りは usageMessages で見てある）
function listItems(kind, data, flags) {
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

function printList(kind, items) {
  for (const item of items) {
    if (kind === 'recipe') console.log(`${item.id}\t${item.name}\t${item.category}\t${item.minutes}分\t${item.status}`)
    else if (kind === 'extra') console.log(`${item.slug}\t${item.name}\t${item.category}\t${item.minutes}分`)
    else console.log(`${item.id}\t${item.name}\t${item.group ?? item.kind ?? ''}`)
  }
}

// 戻り値を出す。--json のときは stdout に JSON、そうでなければ人が読む文（断り・誤りは stderr）
function emit(opts, body, text) {
  if (opts.json) console.log(JSON.stringify(body, null, 2))
  else text()
}

function reportCheck(opts, action, problems) {
  emit(opts, { ok: false, action, changed: [], problems }, () => {
    console.error('書き込みを断りました。何も書いていません。理由:')
    for (const item of problems) console.error(`- ${item.message}`)
  })
  return 1
}

function reportFailure(opts, action, kind, messages) {
  const problems = messages.map(message => problem(kind, null, message))
  emit(opts, { ok: false, action, changed: [], problems }, () => {
    console.error(kind === 'bad_usage' ? '使い方の誤り:' : 'エラー（何も書いていません）:')
    for (const item of problems) console.error(`- ${item.message}`)
  })
  return 2
}

// 鍵: data/ に排他作成のファイルを作る。持ち主の pid が死んでいる鍵・古すぎる鍵は消して取り直す
function processAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

// 古い鍵なら、判断したときの中身（時刻と内容）を返す。古くなければ null
function staleLockKey(lock) {
  let stat
  let text
  try {
    stat = statSync(lock)
    text = readFileSync(lock, 'utf8')
  } catch {
    return null
  }
  const key = `${stat.mtimeMs}|${text}`
  if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) return key
  let holder
  try {
    holder = JSON.parse(text)
  } catch {
    return null // 書き込みの途中。時間で判断する
  }
  return Number.isInteger(holder.pid) && !processAlive(holder.pid) ? key : null
}

// 消す直前に中身を読み直し、判断したときと同じ鍵だけ消す（別の書き込みが取った新しい鍵は消さない）
function removeStaleLock(lock, key) {
  try {
    const stat = statSync(lock)
    if (`${stat.mtimeMs}|${readFileSync(lock, 'utf8')}` === key) unlinkSync(lock)
  } catch {
    // 消せなければ、次の回で同じ判断をする
  }
}

function removeQuietly(path) {
  try {
    unlinkSync(path)
  } catch {
    // 消せなければ、次の書き込みが古い鍵として消す
  }
}

function acquireLock(lock) {
  const deadline = Date.now() + LOCK_WAIT_MS
  for (;;) {
    let fd
    try {
      fd = openSync(lock, 'wx')
    } catch (error) {
      if (error.code !== 'EEXIST' && !RETRYABLE.has(error.code)) throw new CommandError(`鍵を作れない: ${LOCK_FILE}（${error.code ?? error.message}）`)
    }
    if (fd !== undefined) {
      try {
        writeSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }))
      } catch (error) {
        closeSync(fd)
        removeQuietly(lock)
        throw new CommandError(`鍵に書けない: ${LOCK_FILE}（${error.code ?? error.message}）`)
      }
      closeSync(fd)
      return
    }
    const stale = staleLockKey(lock)
    if (stale !== null) removeStaleLock(lock, stale)
    if (Date.now() >= deadline) {
      throw new CommandError(`鍵が取れない（ほかの書き込みが終わらなかった）: data/${LOCK_FILE}。ほかに書き込みが動いていないなら、このファイルを消して取り直す`)
    }
    sleep(20 + Math.floor(Math.random() * 30))
  }
}

// 自分の鍵だけを消す。Windows で一時的に消せないときは短く数回やり直す
function releaseLock(lock) {
  for (let attempt = 1; attempt <= RENAME_TRIES; attempt++) {
    try {
      const holder = JSON.parse(readFileSync(lock, 'utf8'))
      if (holder.pid !== process.pid) return
      unlinkSync(lock)
      return
    } catch (error) {
      if (error.code === 'ENOENT') return
      if (!RETRYABLE.has(error.code) && error.name !== 'SyntaxError') return
      sleep(20 * attempt)
    }
  }
  // 消せなければ、持ち主の pid が終われば次の書き込みが古い鍵として消す
}

function withLock(dir, work) {
  const lock = join(dir, LOCK_FILE)
  acquireLock(lock)
  try {
    return work()
  } finally {
    releaseLock(lock)
  }
}

// 一時ファイルに書いてから置き換える。Windows で一時的に EPERM などが出たら、短く数回やり直す
function replaceFile(path, text) {
  const tmp = `${path}.${process.pid}.tmp`
  try {
    writeFileSync(tmp, text, 'utf8')
    for (let attempt = 1; ; attempt++) {
      try {
        renameSync(tmp, path)
        return
      } catch (error) {
        if (!RETRYABLE.has(error.code) || attempt >= RENAME_TRIES) {
          throw new CommandError(`置き換えられない: ${path}（${error.code ?? error.message}）`)
        }
        sleep(50 * attempt)
      }
    }
  } catch (error) {
    removeQuietly(tmp)
    throw error
  }
}

function readTexts(dir) {
  const texts = {}
  for (const file of Object.values(FILES)) {
    try {
      texts[file] = readFileSync(join(dir, file), 'utf8')
    } catch (error) {
      throw new CommandError(`data/${file} を読めない: ${error.code ?? error.message}`)
    }
  }
  return texts
}

function run(opts) {
  const [kind, verb] = opts.positional
  const action = `${kind} ${verb}`
  const usage = usageMessages(opts)
  if (usage.length > 0) return reportFailure(opts, opts.positional.slice(0, 2).join(' '), 'bad_usage', usage)

  if (verb === 'list') {
    const { data, problems } = loadData(opts.dataDir)
    if (problems.length > 0) return reportCheck(opts, action, problems)
    if (kind === 'starter') {
      emit(opts, { ok: true, action, changed: [], problems: [], items: data.starter }, () => {
        for (const key of ['ingredients', 'seasonings', 'staples']) console.log(`${key}: ${data.starter[key].join(' ')}`)
      })
      return 0
    }
    const items = listItems(kind, data, opts.flags)
    emit(opts, { ok: true, action, changed: [], problems: [], items }, () => printList(kind, items))
    return 0
  }

  return withLock(opts.dataDir, () => {
    const { data, raw, problems: loadProblems } = loadData(opts.dataDir)
    if (loadProblems.length > 0) return reportCheck(opts, action, loadProblems)
    const { next, problems: changeProblems, summary } = change(kind, verb, data, opts)
    const problems = uniqueProblems([...changeProblems, ...verify(next)])
    if (problems.length > 0) return reportCheck(opts, action, problems)

    // 読んだ後に、ほかの人や道具がファイルを変えていないか確かめる
    const again = readTexts(opts.dataDir)
    for (const file of Object.values(FILES)) {
      if (again[file] !== raw[file]) throw new CommandError(`読んでいる間に data/${file} が変わった。何も書いていない。もう一度実行する`)
    }

    const key = KEY_OF[kind]
    replaceFile(join(opts.dataDir, FILES[key]), canonical(next[key]))
    const done = { ok: true, action, changed: [sourceOf(key)], problems: [], id: summary.id, hint: HINT }
    emit(opts, done, () => {
      console.log(`${{ add: '追加', set: '変更', rm: '削除' }[verb]}しました: ${kind} ${summary.id}（${sourceOf(key)}）`)
      console.log(HINT)
    })
    return 0
  })
}

const opts = parseArgs(process.argv.slice(2))
try {
  process.exitCode = run(opts)
} catch (error) {
  if (error instanceof UsageError) {
    process.exitCode = reportFailure(opts, opts.positional.slice(0, 2).join(' '), 'bad_usage', [error.message])
  } else if (error instanceof CommandError) {
    process.exitCode = reportFailure(opts, opts.positional.slice(0, 2).join(' '), 'command_failed', [error.message])
  } else {
    process.exitCode = reportFailure(opts, opts.positional.slice(0, 2).join(' '), 'command_failed', [`予期しない失敗: ${error.message}`])
  }
}
