import { describe, expect, it } from 'vitest'

// data/*.json は TypeScript の値から書き出した形（2字下げ・末尾改行・BOM なし・LF）で保つ。
// 同じ項目の二重書きは JSON.parse で後の値に潰れて検出できないため、
// 読んだ値を同じ形に整形し直した文と本文を比べて断る。
const files = import.meta.glob('../../data/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const canonical = (text: string): string => `${JSON.stringify(JSON.parse(text), null, 2)}\n`

describe('data/*.json の書き方', () => {
  it('対象のファイルが読める', () => {
    expect(Object.keys(files).length).toBeGreaterThan(0)
  })

  it.each(Object.entries(files))('%s は整形済みで、同じ項目の二重書きが無い', (_path, text) => {
    const lf = text.replace(/\r\n/g, '\n')
    expect(lf).toBe(canonical(lf))
  })
})
