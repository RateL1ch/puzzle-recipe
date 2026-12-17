import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Menu } from './Menu'

describe('メニュー', () => {
  it('3画面を並べ、今いる画面だけ aria-current を付ける', () => {
    const html = renderToStaticMarkup(<Menu active="pantry" open={false} savedCount={2} onSelect={() => {}} />)
    expect(html).toContain('<button type="button" aria-current="page">食材を選ぶ</button>')
    expect(html).toContain('<button type="button">料理一覧</button>')
    expect(html).toContain('保存した料理<span class="count">2</span>')
    expect(html).toContain('data-open="false"')
  })
})
