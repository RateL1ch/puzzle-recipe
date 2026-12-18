import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalog } from '../data'
import { createPreferencesStore } from '../storage/preferences'
import type { Preferences } from '../types'
import { Pantry } from './Pantry'

function render(favorites: Preferences['favorites']) {
  return renderToStaticMarkup(
    <Pantry
      catalog={catalog}
      preferences={{ selected: new Set(['i:egg']), absent: new Set(), saved: new Set(), favorites, servings: 1, category: 'all' }}
      onBack={() => {}} onSelect={() => {}} onClear={() => {}} onFavorite={() => {}} onAbsent={() => {}}
    />,
  )
}

describe('食材を選ぶ', () => {
  it('分類ごとに折りたたみ、選んだ数を見出しに出す', () => {
    const html = render(new Set())
    expect(html.match(/<details/g)).toHaveLength(7)
    expect(html).not.toContain('<details open')
    expect(html).toContain('卵と豆腐<span class="group-count">1 / 4 選択</span>')
    expect(html).toContain('よく使う食材を登録すると、ここにすぐ出ます。')
  })

  it('お気に入りは折りたたみの外にも出し、★を付ける', () => {
    const html = render(new Set(['i:salmon']))
    const top = html.slice(0, html.indexOf('<details'))
    expect(top).toContain('生鮭')
    expect(top).toContain('★')
  })

  it('お気に入りは保存され、解除できる', () => {
    const values = new Map<string, string>()
    const open = () => createPreferencesStore({
      getStorage: () => ({
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, value) },
        removeItem: key => { values.delete(key) },
      }),
      ingredientIds: new Set(['i:egg']), absentIds: new Set(), recipeIds: new Set(),
    })
    open().setFavorite('i:egg', true)
    expect(open().getSnapshot().favorites).toEqual(new Set(['i:egg']))
    open().setFavorite('i:egg', false)
    expect(open().getSnapshot().favorites.size).toBe(0)
  })
})
