import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalog, itemNames, recipes } from '../data'
import { Detail } from './Detail'

function render(id: string) {
  const recipe = recipes.find(item => item.id === id)!
  return renderToStaticMarkup(
    <Detail
      recipe={recipe} catalog={catalog} names={itemNames} servings={1} saved={false} backToSaved={false}
      onBack={() => {}} onSave={() => {}} onServings={() => {}}
    />,
  )
}

describe('レシピ画面の表示', () => {
  it('アレルギーに関する表示を出さない', () => {
    const html = render('r:egg-rice')
    expect(html).not.toContain('アレルギー')
    expect(html).not.toContain('含むもの')
    expect(html).not.toContain('商品によって')
    expect(html).not.toContain('商品の表示も確認')
    expect(html).not.toContain('製造ラインでの混入')
  })

  it('確認状態の印と注意書きを出さない', () => {
    const unverified = recipes.find(recipe => recipe.status === '未確認')
    expect(unverified).toBeDefined()
    const html = render(unverified!.id)
    expect(html).not.toContain('未確認')
    expect(html).not.toContain('まだ作って確かめていません')
    expect(html).not.toContain('確認済み')
  })
})
