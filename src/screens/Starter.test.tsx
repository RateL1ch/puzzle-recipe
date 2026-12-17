import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalog, itemNames, recipes, starter } from '../data'
import { makeableWith } from '../domain/starter'
import type { ItemId } from '../types'
import { Starter } from './Starter'

const listed = [...starter.ingredients, ...starter.seasonings, ...starter.staples] as const
const owned = new Set<ItemId>(listed)
const catalogIds = new Set<ItemId>([
  ...catalog.ingredients.map(({ id }) => id),
  ...catalog.staples.map(({ id }) => id),
  ...catalog.seasonings.map(({ id }) => id),
])

function render() {
  return renderToStaticMarkup(
    <Starter recipes={recipes} names={itemNames} onBack={() => {}} onOpen={() => {}} />,
  )
}

describe('まずそろえる', () => {
  it('リストの ID がすべてカタログにあり、名前はカタログから出す', () => {
    for (const id of listed) {
      expect(catalogIds.has(id), id).toBe(true)
      expect(itemNames.get(id), id).toBeTruthy()
    }
  })

  it('作れる料理は14品以上あり、結論の件数と一覧の件数が一致する', () => {
    const makeable = makeableWith(recipes, owned)
    expect(makeable.length).toBeGreaterThanOrEqual(14)
    expect(render()).toContain(`食材${starter.ingredients.length}つと調味料${starter.seasonings.length}つ、ご飯があれば、${makeable.length}品作れます。`)
  })

  it('水とゆで水以外でリストにない材料を使う料理は出ない', () => {
    const makeable = makeableWith(recipes, owned)
    const ids = new Set(makeable.map(recipe => recipe.id))
    for (const recipe of recipes) {
      const needsOutside = recipe.lines.some(({ id }) => id !== 'water' && id !== 'boilWater' && !owned.has(id))
      expect(ids.has(recipe.id), recipe.id).toBe(!needsOutside)
    }
    for (const recipe of makeable) {
      for (const { id } of recipe.lines) {
        expect(id === 'water' || id === 'boilWater' || owned.has(id), `${recipe.id}:${id}`).toBe(true)
      }
    }
  })

  it('食材・調味料・主食を見出しで分けて表示し、作れる料理を並べる', () => {
    const html = render()
    expect(html).toContain('<h1 id="screen-title" tabindex="-1">まずそろえる</h1>')
    expect(html).toContain('<h2 id="starter-seasonings-title">調味料</h2>')
    expect(html).toContain('<li>醤油</li>')
    expect(html).toContain('<li>ご飯</li>')
    expect(html).toContain('一覧に戻る')
  })
})
