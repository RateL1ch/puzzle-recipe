import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// scripts/data.mjs の試験。本物の data/ は書かず、一時フォルダに写した data/ で動かす。
const here = dirname(fileURLToPath(import.meta.url))
const realData = join(here, '..', 'data')
const command = join(here, 'data.mjs')
const names = ['ingredients', 'seasonings', 'staples', 'recipes', 'extra', 'starter']
const fileOf = name => `${name}.json`

let dir = ''
const snapshot = new Map()

const run = (...args) => spawnSync(process.execPath, [command, ...args, '--data', dir], { encoding: 'utf8' })
const read = name => readFileSync(join(dir, fileOf(name)), 'utf8')

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'recipe-data-test-'))
  for (const name of names) {
    snapshot.set(name, readFileSync(join(realData, fileOf(name)), 'utf8'))
    copyFileSync(join(realData, fileOf(name)), join(dir, fileOf(name)))
  }
})

afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

const food = (id, name) => ['--id', id, '--name', name, '--allergens', 'none', '--possible', 'none']
const ingredient = (id, name) => ['ingredient', 'add', ...food(id, name), '--group', 'vegetable', '--heat', 'other']

// 命令を何度も起動するので、込み合った PC でも時間切れにしない（既定は5秒）
describe('scripts/data.mjs', { timeout: 30_000 }, () => {
  it('食材を追加し、絞り込みで見つけ、消せる', () => {
    expect(run(...ingredient('i:test-tofu', 'テスト豆腐')).status).toBe(0)
    expect(read('ingredients')).toContain('"id": "i:test-tofu"')
    const found = run('ingredient', 'list', '--text', 'テスト豆腐')
    expect(found.stdout).toContain('i:test-tofu')
    expect(run('ingredient', 'rm', 'i:test-tofu').status).toBe(0)
    expect(read('ingredients')).not.toContain('i:test-tofu')
  })

  it('id・名前の重複、知らない項目・値を断り、何も書かない', () => {
    expect(run(...ingredient('i:pork', '別の豚')).status).toBe(1)
    expect(run(...ingredient('i:new-dup-name', '豚こま')).status).toBe(1)
    expect(run('ingredient', 'add', ...food('i:x1', 'テストX'), '--group', 'fruit', '--heat', 'other').status).toBe(1)
    expect(run('ingredient', 'add', '--id', 'i:x2', '--name', 'テストY', '--allergens', '猫', '--possible', 'none', '--group', 'vegetable', '--heat', 'other').status).toBe(1)
    expect(run('ingredient', 'add', '--id', 'i:x3', '--name', 'テストZ', '--possible', 'none', '--group', 'vegetable', '--heat', 'other').status).toBe(1)
    expect(run('ingredient', 'add', ...food('i:x4', 'テストW'), '--group', 'vegetable', '--heat', 'other', '--color', 'red').status).toBe(2)
    expect(read('ingredients')).toBe(readFileSync(join(realData, 'ingredients.json'), 'utf8'))
  })

  it('使われている食材や調味料・まずそろえるの材料は消せない', () => {
    expect(run('ingredient', 'rm', 'i:pork').status).toBe(1)
    expect(run('seasoning', 'rm', 's:soy').status).toBe(1)
    expect(run('staple', 'rm', 'b:rice').status).toBe(1)
    expect(read('ingredients')).toContain('"id": "i:pork"')
  })

  it('料理を追加し、文中の具体的な材料名・分量・加熱の確認を断る', () => {
    const recipe = (id, name, steps) => ({
      id, name, category: 'rice', minutes: 8, status: '未確認',
      lines: [
        { id: 'i:egg', unit: '個', perPerson: { n: 2, d: 1 } },
        { id: 'b:rice', unit: 'g', perPerson: { n: 180, d: 1 } },
        { id: 's:soy', unit: '小さじ', perPerson: { n: 1, d: 1 } },
        { id: 's:oil', unit: '小さじ', perPerson: { n: 1, d: 1 } },
      ],
      steps,
    })
    const good = [
      [{ use: 's:oil' }, 'を熱したフライパンに', { use: 'i:egg' }, 'を流し入れ、', { use: 's:soy' }, 'を加えて混ぜる。', { check: 'i:egg', state: '黄身と白身が全体に固まるまで炒める。' }],
      ['温かい', { use: 'b:rice' }, 'に盛る。'],
    ]
    const cases = {
      'r:t-good': recipe('r:t-good', 'テスト卵しょうゆご飯', good),
      'r:t-literal': recipe('r:t-literal', 'テストリテラル', [[...good[0].slice(0, 4), '卵を3個入れる。', good[0][5]], good[1]]),
      'r:t-nocheck': recipe('r:t-nocheck', 'テストノーチェック', [good[0].slice(0, 6), good[1]]),
      'r:t-dupname': recipe('r:t-dupname', '醤油炒り卵ご飯', good),
    }
    const write = (name, value) => {
      const path = join(dir, `${name}.json`)
      writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
      return path
    }
    expect(run('recipe', 'add', '--file', write('r-literal', cases['r:t-literal'])).status).toBe(1)
    expect(run('recipe', 'add', '--file', write('r-nocheck', cases['r:t-nocheck'])).status).toBe(1)
    expect(run('recipe', 'add', '--file', write('r-dupname', cases['r:t-dupname'])).status).toBe(1)
    expect(run('recipe', 'add', '--file', write('r-good', cases['r:t-good'])).status).toBe(0)
    expect(read('recipes')).toContain('"id": "r:t-good"')
    expect(run('recipe', 'rm', 'r:t-good').status).toBe(0)
  })

  it('追加の料理は、味付け・下ごしらえ・真偽値・分の値を断る', () => {
    const row = (slug, name, over = {}) => {
      const fields = { '--category': 'rice', '--minutes': '10', '--season': 'sweet', '--keys': 'onion', '--mix': 'false', ...over }
      return ['extra', 'add', '--slug', slug, '--name', name, ...Object.entries(fields).flat()]
    }
    expect(run(...row('t-a', 'テスト丼')).status).toBe(0)
    expect(run(...row('t-a', '別の丼')).status).toBe(1)
    expect(run(...row('t-b', 'テスト丼')).status).toBe(1)
    expect(run(...row('t-c', 'テストC', { '--season': 'nope' })).status).toBe(1)
    expect(run(...row('t-d', 'テストD', { '--keys': 'zzz' })).status).toBe(1)
    expect(run(...row('t-e', 'テストE', { '--mix': 'yes' })).status).toBe(1)
    expect(run('extra', 'set', 't-a', '--minutes', '0').status).toBe(1)
    expect(run('extra', 'set', 't-a', '--minutes', '12').status).toBe(0)
    expect(run('extra', 'rm', 't-a').status).toBe(0)
  })

  it('まずそろえる・主食の追加と絞り込み', () => {
    expect(run('staple', 'add', '--id', 'b:test', '--name', 'テストB', '--kind', 'rice', '--allergens', 'none', '--possible', 'none').status).toBe(0)
    expect(run('staple', 'add', '--id', 'b:test2', '--name', 'テストB2', '--kind', 'zzz', '--allergens', 'none', '--possible', 'none').status).toBe(1)
    expect(run('staple', 'rm', 'b:test').status).toBe(0)
    expect(run('starter', 'add', 'i:chicken').status).toBe(1)
    expect(run('staple', 'list', '--allergen', '小麦').stdout).toContain('b:udon')
  })

  describe('レビュー r1 の直し', () => {
    const lockPath = () => join(dir, '.data-write.lock')
    const canonical = value => `${JSON.stringify(value, null, 2)}\n`
    const parse = result => JSON.parse(result.stdout)
    const bytesOf = () => Object.fromEntries(names.map(name => [name, read(name)]))
    const restore = () => {
      for (const name of names) copyFileSync(join(realData, fileOf(name)), join(dir, fileOf(name)))
    }
    const runAsync = (...args) => new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [command, ...args, '--data', dir], { stdio: ['ignore', 'pipe', 'pipe'] })
      let stdout = ''
      child.stdout.on('data', chunk => { stdout += chunk })
      child.on('error', reject)
      child.on('close', status => resolve({ status, stdout }))
    })
    const onion = () => JSON.parse(read('ingredients')).find(food => food.id === 'i:onion')

    it('位置引数の余りや動作ごとの数の誤りは、終了2で何も書かない', () => {
      restore()
      const before = bytesOf()
      expect(run('ingredient', 'list', 'vegetable').status).toBe(2)
      expect(run('ingredient', 'rm', 'i:pork', 'i:egg').status).toBe(2)
      expect(run('ingredient', 'set', 'i:onion').status).toBe(2)
      expect(run('ingredient', 'set').status).toBe(2)
      expect(run('ingredient', 'add', '--id', 'i:zz', '--name', 'テストZZ', '--allergens', 'none', '--possible', 'none', 'extra', '--group', 'vegetable', '--heat', 'other').status).toBe(2)
      expect(run('starter', 'add', 'i:chicken', 'i:egg').status).toBe(2)
      expect(run('starter', 'set', 'zzz', 'i:egg').status).toBe(2)
      expect(bytesOf()).toEqual(before)
    })

    it('項目=値 と --unset を受け付け、断るときは何も書かない', () => {
      restore()
      expect(run('ingredient', 'set', 'i:onion', 'allergens=卵').status).toBe(0)
      expect(onion().allergens).toEqual(['卵'])
      expect(run('ingredient', 'set', 'i:onion', '--unset', 'spec').status).toBe(0)
      expect('spec' in onion()).toBe(false)
      const before = bytesOf()
      expect(run('ingredient', 'set', 'i:onion', 'nope=1').status).toBe(1)
      expect(run('ingredient', 'set', 'i:onion', '--unset', 'possible').status).toBe(1)
      expect(run('ingredient', 'set', 'i:onion', 'id=i:other').status).toBe(1)
      expect(run('ingredient', 'set', 'i:onion', 'allergens=猫').status).toBe(1)
      expect(run('ingredient', 'set', 'i:onion', 'name=玉ねぎ', 'name=x').status).toBe(2)
      expect(bytesOf()).toEqual(before)
    })

    it('starter set は id を1件以上必須にし、種類と id の形を確かめる', () => {
      restore()
      const before = bytesOf()
      expect(run('starter', 'set', 'ingredients').status).toBe(2)
      expect(run('starter', 'set', 'staples', 'i:egg').status).toBe(1)
      expect(bytesOf()).toEqual(before)
      expect(run('starter', 'set', 'staples', 'b:rice', 'b:udon').status).toBe(0)
      expect(JSON.parse(read('starter')).staples).toEqual(['b:rice', 'b:udon'])
    })

    it('--json の戻り値は設計の形で、誤りは全部返す', () => {
      restore()
      const failed = parse(run('ingredient', 'add', '--id', 'i:multi', '--name', '豚こま', '--group', 'fruit', '--heat', 'other', '--allergens', '猫', '--possible', 'none', '--json'))
      expect(failed.ok).toBe(false)
      expect(failed.action).toBe('ingredient add')
      expect(failed.changed).toEqual([])
      expect(failed.problems.length).toBeGreaterThanOrEqual(3)
      expect(failed.problems.map(item => item.kind)).toEqual(expect.arrayContaining(['duplicate', 'bad_value']))
      for (const item of failed.problems) expect(Object.keys(item).sort()).toEqual(['id', 'kind', 'message', 'source', 'target'])

      const ok = parse(run('ingredient', 'add', '--id', 'i:test-json', '--name', 'テストJSON', '--group', 'vegetable', '--heat', 'other', '--allergens', 'none', '--possible', 'none', '--json'))
      expect(ok).toMatchObject({ ok: true, action: 'ingredient add', changed: ['data/ingredients.json'], problems: [], id: 'i:test-json' })
      expect(ok.hint).toContain('npm test')
      expect(parse(run('ingredient', 'list', '--text', 'テストJSON', '--json')).items.map(food => food.id)).toEqual(['i:test-json'])
    })

    it('--json の使い方の誤りも JSON で返し、終了2', () => {
      restore()
      const result = run('ingredient', 'list', 'vegetable', '--color', 'red', '--json')
      expect(result.status).toBe(2)
      const body = parse(result)
      expect(body.ok).toBe(false)
      expect(body.problems.map(item => item.kind)).toEqual(['bad_usage', 'bad_usage'])
    })

    it('成功のときは npm test の案内を出す', () => {
      restore()
      const result = run('ingredient', 'add', '--id', 'i:test-hint', '--name', 'テストHINT', '--group', 'vegetable', '--heat', 'other', '--allergens', 'none', '--possible', 'none')
      expect(result.status).toBe(0)
      expect(result.stdout).toContain('npm test')
    })

    it('断ったとき、データのバイトは変わらない（種類ごと・誤りの種類ごと）', () => {
      restore()
      const sample = JSON.parse(read('recipes'))[0]
      const dupRecipe = join(dir, 'dup.json')
      writeFileSync(dupRecipe, canonical({ ...sample, id: 'r:t-dup' }))
      const otherId = join(dir, 'other-id.json')
      writeFileSync(otherId, canonical({ ...sample, id: 'r:t-other' }))
      const before = bytesOf()
      const refusals = [
        ['recipe', 'add', '--file', dupRecipe],
        ['recipe', 'set', sample.id, '--file', otherId],
        ['recipe', 'set', sample.id, 'name=x'],
        ['extra', 'add', '--slug', 't-z', '--name', 'テストZ', '--category', 'rice', '--minutes', '10', '--season', 'nope', '--keys', 'onion', '--mix', 'false'],
        ['extra', 'set', 'nope-slug', '--minutes', '5'],
        ['starter', 'add', 'x:foo'],
        ['starter', 'set', 'ingredients', 'b:rice'],
        ['starter', 'rm', 'i:zzz'],
        ['seasoning', 'rm', 's:soy'],
        ['ingredient', 'set', 'i:onion', 'allergens=猫'],
        ['ingredient', 'set', 'i:onion', 'name=豚こま'],
        ['ingredient', 'set', 'i:nothere', 'spec=x'],
        ['ingredient', 'add', '--id', 'i:x9', '--name', 'テストX9', '--group', 'vegetable', '--heat', 'other', '--possible', 'none'],
        ['ingredient', 'list', 'vegetable'],
        ['ingredient', 'set', 'i:onion'],
      ]
      for (const args of refusals) {
        expect(run(...args).status, args.join(' ')).not.toBe(0)
        expect(bytesOf(), args.join(' ')).toEqual(before)
      }
    })

    it('CRLF で書かれたデータは断り、バイトを変えない', () => {
      restore()
      const crlf = read('ingredients').replace(/\n/g, '\r\n')
      writeFileSync(join(dir, 'ingredients.json'), crlf)
      expect(run('ingredient', 'set', 'i:onion', 'spec=x').status).toBe(1)
      expect(read('ingredients')).toBe(crlf)
    })

    it('データのファイルが無いときは終了2で何も書かず、鍵も残さない', () => {
      restore()
      rmSync(join(dir, 'staples.json'))
      const before = read('ingredients')
      expect(run('ingredient', 'set', 'i:onion', 'spec=x').status).toBe(2)
      expect(existsSync(lockPath())).toBe(false)
      expect(read('ingredients')).toBe(before)
      copyFileSync(join(realData, 'staples.json'), join(dir, 'staples.json'))
    })

    it('残った鍵（持ち主の終了済み）では止まらず、終わったら鍵を消す', () => {
      restore()
      const gone = spawnSync(process.execPath, ['-e', '']).pid
      writeFileSync(lockPath(), canonical({ pid: gone, at: new Date().toISOString() }))
      expect(run('ingredient', 'set', 'i:onion', 'spec=x').status).toBe(0)
      expect(existsSync(lockPath())).toBe(false)
    })

    it('生きている持ち主の鍵は、時間内に空かなければ終了2。鍵は消さない', () => {
      restore()
      writeFileSync(lockPath(), canonical({ pid: process.pid, at: new Date().toISOString() }))
      const before = read('ingredients')
      const previous = process.env.DATA_LOCK_WAIT_MS
      process.env.DATA_LOCK_WAIT_MS = '300'
      try {
        expect(run('ingredient', 'set', 'i:onion', 'spec=x').status).toBe(2)
      } finally {
        if (previous === undefined) delete process.env.DATA_LOCK_WAIT_MS
        else process.env.DATA_LOCK_WAIT_MS = previous
      }
      expect(existsSync(lockPath())).toBe(true)
      expect(read('ingredients')).toBe(before)
      rmSync(lockPath())
    })

    it('6件同時の ingredient add は、成功と答えた分が全部残る（3回繰り返す）', async () => {
      // 1回では不具合が出ないことがあるため、3回に分けて確かめる
      for (let round = 1; round <= 3; round++) {
        restore()
        const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map(letter => `i:par${round}-${letter}`)
        const results = await Promise.all(ids.map((id, index) => runAsync(
          'ingredient', 'add', '--id', id, '--name', `テスト同時${round}-${index}`, '--group', 'vegetable', '--heat', 'other', '--allergens', 'none', '--possible', 'none',
        )))
        expect(results.map(result => result.status), `round ${round}`).toEqual([0, 0, 0, 0, 0, 0])
        const saved = JSON.parse(read('ingredients')).map(food => food.id)
        for (const id of ids) expect(saved, `round ${round} ${id}`).toContain(id)
        expect(existsSync(lockPath())).toBe(false)
      }
    }, 120000)
  })

  it('本物の data/ は変わっていない', () => {
    for (const name of names) {
      expect(readFileSync(join(realData, fileOf(name)), 'utf8')).toBe(snapshot.get(name))
    }
  })
})
