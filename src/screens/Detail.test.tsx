import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { catalog, itemNames, recipes } from '../data'
import { Detail } from './Detail'

describe('醤油炒り卵ご飯のアレルギー表示', () => {
  it('卵・小麦・大豆を含むものとして表示し、商品表示の確認を案内する', () => {
    const recipe = recipes.find(({ id }) => id === 'r:egg-rice')!
    const html = renderToStaticMarkup(
      <Detail
        recipe={recipe} catalog={catalog} names={itemNames} servings={1} saved={false} backToSaved={false}
        onBack={() => {}} onSave={() => {}} onServings={() => {}}
      />,
    )

    expect(html).toContain('<dt>含むもの</dt><dd>小麦・卵・大豆</dd>')
    expect(html).toContain('<dt>商品によって含むもの</dt><dd>登録した材料では該当品目を特定していません</dd>')
    expect(html).toContain('原材料は商品によって異なります。製造ラインでの混入に関する注意も含め、商品の表示も確認してください。')
  })
})
