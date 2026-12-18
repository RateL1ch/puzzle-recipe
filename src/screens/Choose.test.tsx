import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalog, itemNames, recipes } from '../data'
import { search } from '../domain/search'
import type { Preferences } from '../types'
import { Choose } from './Choose'

const preferences: Preferences = {
  selected: new Set(), absent: new Set(['b:rice']), saved: new Set(), favorites: new Set(), servings: 1, category: 'all',
}

function render(selected: Preferences['selected']) {
  const prefs = { ...preferences, selected }
  return renderToStaticMarkup(
    <Choose
      catalog={catalog} names={itemNames} preferences={prefs}
      results={search(recipes, prefs.selected, prefs.category, prefs.absent)}
      onFilter={() => {}} onOpenPantry={() => {}} onOpen={() => {}}
    />,
  )
}

describe('料理一覧', () => {
  it('家にあるものの要約と食材を変えるボタンを出し、主食・調味料の無しを数える', () => {
    const html = render(new Set(['i:egg']))
    expect(html).toContain('食材 1品を選択中・主食と調味料のうち1品が無し')
    expect(html).toContain('<button type="button" class="button">食材を変える</button>')
  })

  it('食材を選んでいないときは案内と食材を選ぶボタンを出す', () => {
    const html = render(new Set())
    expect(html).toContain('食材を選ぶと、作れる料理がここに出ます。')
    expect(html).toContain('>食材を選ぶ</button>')
    expect(html).not.toContain('作れる</h2>')
  })

  it('分類は ご飯・うどん・パスタ・焼きそば・鍋 の順に並べ、未確認の印を出さない', () => {
    const html = render(new Set(['i:egg']))
    const labels = ['すべて', 'ご飯', 'うどん', 'パスタ', '焼きそば', '鍋']
    let last = -1
    for (const label of labels) {
      const at = html.indexOf(`>${label}</button>`)
      expect(at, label).toBeGreaterThan(last)
      last = at
    }
    expect(html).not.toContain('麺')
    expect(html).not.toContain('未確認')
  })
})
