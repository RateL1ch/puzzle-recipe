import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Menu } from './Menu'

describe('メニュー', () => {
  it('5画面を決めた順に並べ、今いる画面だけ aria-current を付ける', () => {
    const html = renderToStaticMarkup(<Menu active="pantry" open={false} savedCount={2} onSelect={() => {}} />)
    expect(html).toContain('<button type="button" aria-current="page">食材を選ぶ</button>')
    expect(html).toContain('<button type="button">料理一覧</button>')
    expect(html).toContain('保存した料理<span class="count">2</span>')
    expect(html).toContain('<button type="button">まずそろえる</button>')
    expect(html).toContain('<button type="button">このサイトについて</button>')
    expect(html).toContain('data-open="false"')
    const order = ['料理一覧', '食材を選ぶ', '保存した料理', 'まずそろえる', 'このサイトについて']
    const positions = order.map(label => html.indexOf(label))
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('まずそろえる・このサイトについて の項目も選択画面として aria-current を付ける', () => {
    const html = renderToStaticMarkup(<Menu active="about" open={false} savedCount={0} onSelect={() => {}} />)
    expect(html).toContain('<button type="button" aria-current="page">このサイトについて</button>')
  })
})
