// 追加の料理（data/extra.json の rows）を、下ごしらえ・味付け・分量の値から組み立てる。
// 画面の料理一覧（recipesExtra.ts）と、データの書き込み命令（scripts/data.mjs）の両方が使う。
// 手順の文に食材名と分量を書かない決まり（data.test.ts の D-02）は recipes.ts と同じ。
import type { Category, IngredientId, Ingredient, ItemId, Line, Part, Recipe, SeasoningId, Stage, Step, WaterId } from '../types.ts'

// main: 炒める・煮る / late: 仕上げ前にさっと火を通す / top: 仕上げにのせる
type Prep = readonly [grams: number, stage: Stage, cut: string, mix?: string]
// 下ごしらえ・調味料・分量・料理の一覧は data/extra.json にある。ここでは build が使う形に並べ替えるだけ。
export type ExtraJson = {
  preps: Record<string, { grams: number, stage: Stage, cut: string, mix?: string }>
  seasons: Record<string, readonly { id: SeasoningId, unit: '小さじ' | 'ml' | 'g', n: number, d: number, fat?: true }[]>
  stapleGrams: Record<string, number>
  rows: readonly { slug: string, name: string, category: Category, minutes: number, season: string, keys: string, mix: boolean }[]
}

// 追加の料理の一覧。foods は食材の一覧（食材の種類の判定に使う）
export function buildExtraRecipes(extra: ExtraJson, foods: readonly Ingredient[]): Recipe[] {
  const preps: Record<string, Prep> = Object.fromEntries(Object.entries(extra.preps).map(([key, p]): [string, Prep] => [
    key, p.mix === undefined ? [p.grams, p.stage, p.cut] : [p.grams, p.stage, p.cut, p.mix],
  ]))

  // 大さじ・ml・g の違いは単位で持つ。fat は炒め油の代わりになる。
  type Season = readonly [id: SeasoningId, unit: '小さじ' | 'ml' | 'g', n: number, d: number, fat?: true]
  const seasons: Record<string, readonly Season[]> = Object.fromEntries(Object.entries(extra.seasons).map(([key, list]): [string, readonly Season[]] => [
    key, list.map(({ id, unit, n, d, fat }): Season => fat ? [id, unit, n, d, true] : [id, unit, n, d]),
  ]))

  const staples = extra.stapleGrams

  const heatOf = new Map<string, string>(foods.map(food => [food.id, food.heat]))

  function stateOf(key: string): string {
    if (key === 'clam') return '殻が開くまで加熱し、開かないものは取り除く。'
    switch (heatOf.get(`i:${key}`)) {
      case 'egg': return '黄身と白身が固まり、液状の部分がなくなるまで加熱する。'
      case 'seafood': return '中心まで色が変わり、半透明の部分がなくなるまで火を通す。'
      default: return '厚いところを切り、中心に赤みがなくなるまで火を通す。'
    }
  }

  const id = (key: string) => `i:${key}` as IngredientId
  const ref = (item: ItemId): Part => ({ use: item })
  const list = (items: readonly ItemId[]): Part[] => items.flatMap((item, i) => i === 0 ? [ref(item)] : ['と', ref(item)])
  const checks = (keys: readonly string[]): Part[] =>
    keys.filter(key => heatOf.get(`i:${key}`) !== 'other').map(key => ({ check: id(key), state: stateOf(key) }))

  function build(
    slug: string, name: string, category: Category, minutes: number, season: string, keys: string, mix = false,
  ): Recipe {
    const items = keys.split(' ')
    const prep = (key: string) => {
      const found = preps[key]
      if (!found) throw new Error(`下ごしらえの定義がない食材: ${key}`)
      return found
    }
    const of = (stage: Stage) => items.filter(key => prep(key)[1] === stage)
    const tastes: readonly Season[] = seasons[season]
    const seasonIds = tastes.map(([seasonId]) => seasonId)
    const staple = category === 'hotpot' ? undefined : `b:${category}` as const
    const top = of('top')
    const lines: Line[] = items.map(key => ({
      id: id(key), unit: key === 'egg' ? '個' : 'g', perPerson: { n: prep(key)[0], d: 1 },
    }))
    if (category !== 'hotpot') lines.push({ id: `b:${category}`, unit: 'g', perPerson: { n: staples[category], d: 1 } })
    lines.push(...tastes.map(([seasonId, unit, n, d]) => ({ id: seasonId, unit, perPerson: { n, d } })))
    const water = (waterId: WaterId, n: number) => {
      const at = lines.findIndex(line => line.id === waterId)
      const total = n + (at < 0 ? 0 : lines[at].perPerson.n)
      const line: Line = { id: waterId, unit: 'ml', perPerson: { n: total, d: 1 } }
      if (at < 0) lines.push(line)
      else lines[at] = line
    }

    const cutOf = (key: string) => (mix && prep(key)[3]) || prep(key)[2]
    // 切り方が同じ食材が続くときは「AとBは…切る。」にまとめ、同じ文を2回書かない
    const groups: string[][] = []
    for (const key of items) {
      const last = groups.at(-1)
      if (last && cutOf(last[0]) === cutOf(key)) last.push(key)
      else groups.push([key])
    }
    const prepared: Part[] = groups.flatMap(group => [...list(group.map(id)), cutOf(group[0])])
    if (category === 'pasta') {
      water('boilWater', 1000)
      prepared.push('鍋で', ref('boilWater'), 'を沸かし、', ref('b:pasta'), 'を袋の時間どおりにゆでてざるに上げる。')
    }
    if (category === 'udon') prepared.push(ref('b:udon'), 'は袋の表示どおりに電子レンジで温める。')
    const steps: Step[] = [prepared]
    const finishTop: Part[] = top.length > 0 ? [...list(top.map(id)), 'をのせる。'] : []
    const hot = items.filter(key => prep(key)[1] !== 'top' && heatOf.get(`i:${key}`) !== 'other')

    if (category === 'hotpot') {
      water('water', 300)
      const main = of('main')
      const late = of('late')
      steps.push([
        '鍋に', ref('water'), 'と', ...list(seasonIds), 'を入れて中火にかける。',
        ...(main.length > 0 ? ['煮立ったら', ...list(main.map(id)), 'を加え、ふたをして火が通るまで煮る。'] : ['ひと煮立ちさせる。']),
        ...checks(main),
      ])
      if (late.length > 0) steps.push([...list(late.map(id)), 'を加えてひと煮する。', ...checks(late)])
      if (top.length > 0) steps.push(['器に盛り、', ...finishTop])
    } else if (category === 'bread') {
      const first = items.filter(key => prep(key)[1] === 'main' || hot.includes(key))
      if (first.length > 0) {
        lines.push({ id: 's:oil', unit: '小さじ', perPerson: { n: 1, d: 1 } })
        steps.push(['フライパンに', ref('s:oil'), 'を熱し、', ...list(first.map(id)), 'を中火で炒める。', ...checks(first)])
      }
      steps.push([
        ref('b:bread'), 'に', ...list(seasonIds), 'を塗り、具をのせる。',
        'フライパンに並べ、ふたをして弱火で下側に焼き色がつくまで焼く。',
      ])
      if (top.length > 0) steps.push(['焼き上がりに', ...finishTop])
    } else if (mix) {
      // 仕上げにのせる物だけの料理は、あえる工程がないので味付けを盛り付けに回す
      const tossed = items.filter(key => prep(key)[1] !== 'top')
      if (tossed.length > 0) steps.push(['大きめの器で', ...list(tossed.map(id)), 'を', ...list(seasonIds), 'であえる。'])
      if (tossed.length === 0) steps.push(['温かい', ref(staple!), 'に', ...list(top.map(id)), 'をのせ、', ...list(seasonIds), 'をかける。'])
      else steps.push([
        ...(category === 'pasta' ? ['ゆで上げた分を加えて混ぜ、器に盛る。'] : ['温かい', ref(staple!), 'にのせる。']),
        ...finishTop,
      ])
    } else {
      const fatTaste = tastes.find(taste => taste[4])
      const fat: SeasoningId = fatTaste?.[0] ?? 's:oil'
      // 豚バラは自身の脂で炒めるので、油を足さない
      const fatless = items.includes('pork-belly')
      if (!fatTaste && !fatless) lines.push({ id: 's:oil', unit: '小さじ', perPerson: { n: 2, d: 1 } })
      const main = of('main').length > 0 ? of('main') : of('late')
      const late = of('main').length > 0 ? of('late') : []
      const steamed = main.some(key => ['gyoza', 'shumai', 'hamburg'].includes(key))
      const lidded = main.includes('clam')
      const simmered = main.includes('kiriboshi')
      // 焼きそばは後でも水を使うので、蒸し焼きには一部だけ入れる
      const part = steamed && category === 'yakisoba' ? 'の3分の2を加え' : 'を加え'
      if (steamed || lidded) water('water', 40)
      if (simmered) water('water', 80)
      steps.push([
        ...(fatless ? ['フライパンを中火で熱し、'] : ['フライパンに', ref(fat), 'を中火で熱し、']), ...list(main.map(id)), 'を炒める。',
        ...(steamed ? ['凍ったものには', ref('water'), `${part}、ふたをして蒸し焼きにする。`] : []),
        ...(lidded ? [ref('water'), 'を加え、ふたをして蒸し焼きにする。'] : []),
        ...(simmered ? [ref('water'), 'を加え、汁気が少なくなるまで煮る。'] : []),
        ...checks(main),
      ])
      if (late.length > 0) steps.push(['続けて', ...list(late.map(id)), 'を加え、さっと炒め合わせる。', ...checks(late)])
      const rest = seasonIds.filter(seasonId => seasonId !== fat)
      const taste: Part[] = rest.length > 0 ? [...list(rest), 'で味をつけ、'] : []
      let serve: Part[]
      if (category === 'pasta') serve = ['ゆで上げた分を加え、', ...taste, '全体を絡めて器に盛る。']
      else if (category === 'yakisoba') {
        water('water', 20)
        serve = [ref('b:yakisoba'), 'と', ref('water'), steamed ? 'の残りを加えてほぐし、' : 'を加えてほぐし、', ...taste, '汁気がなくなるまで炒める。']
      } else if (category === 'udon') serve = [ref('b:udon'), 'を加え、', ...taste, '炒め合わせる。']
      else serve = [...taste, '温かい', ref('b:rice'), 'に盛る。']
      steps.push([...serve, ...finishTop])
    }

    return { id: `r:x-${slug}`, name, category, minutes, status: '未確認', lines, steps }
  }

  return extra.rows.map(({ slug, name, category, minutes, season, keys, mix }) =>
    build(slug, name, category, minutes, season, keys, mix),
  )
}
