import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

describe('scripts/data.mjs', () => {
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

  it('本物の data/ は変わっていない', () => {
    for (const name of names) {
      expect(readFileSync(join(realData, fileOf(name)), 'utf8')).toBe(snapshot.get(name))
    }
  })
})
