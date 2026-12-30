// 食材100種類化の料理。下ごしらえと量は食材ごとに1か所で持ち、料理は「分類・味・食材」から手順を組み立てる。
// 手順の文に食材名と分量を書かない決まり（data.test.ts の D-02）は recipes.ts と同じ。
import type { Category, IngredientId, ItemId, Line, Part, Recipe, SeasoningId, Step, WaterId } from '../types'
import { ingredients } from './ingredients'

// main: 炒める・煮る / late: 仕上げ前にさっと火を通す / top: 仕上げにのせる
type Stage = 'main' | 'late' | 'top'
type Prep = readonly [grams: number, stage: Stage, cut: string, mix?: string]

const bite = 'は食べやすい大きさに切る。'
const thin = 'は薄めに切る。'
const length = 'は食べやすい長さに切る。'
const microwave = 'は薄めに切り、耐熱の器に入れて覆いをし、電子レンジで竹串が通るまで加熱する。'
const softened = 'は食べやすく切り、耐熱の器に入れて覆いをし、電子レンジでしんなりするまで加熱して水気を絞る。'
const loosen = 'はほぐしておく。'
const drain = 'は汁気を切る。'
const asIs = 'は凍ったまま用意する。'

const preps: Record<string, Prep> = {
  // 既存の食材（組み合わせの相手）
  onion: [90, 'main', thin], carrot: [50, 'main', thin], cabbage: [150, 'main', bite], egg: [1, 'late', 'は溶きほぐす。'],
  tofu: [150, 'late', 'は水気を押さえて角切りにする。'], 'green-onion': [60, 'main', 'は斜めに薄く切る。'], pork: [100, 'main', bite],
  chicken: [120, 'main', 'は小さめに切る。'], shimeji: [60, 'main', 'は石づきを切ってほぐす。'], cheese: [30, 'late', 'は小さくちぎる。'],

  'pork-belly': [100, 'main', length], 'pork-loin': [120, 'main', 'は細めに切る。'], 'chicken-breast': [120, 'main', 'は薄いそぎ切りにする。'],
  sasami: [110, 'main', 'は筋を取り、薄いそぎ切りにする。'], drumette: [180, 'main', 'は骨に沿って切り込みを入れる。'], beef: [110, 'main', bite],
  salmon: [100, 'main', 'は水気を拭き、ひと口大に切る。'], mackerel: [100, 'main', 'は水気を拭き、ひと口大に切る。'],
  yellowtail: [100, 'main', 'は水気を拭き、ひと口大に切る。'], cod: [100, 'main', 'は水気を拭き、ひと口大に切る。'],
  shrimp: [90, 'main', 'は背わたがあれば取り、水気を拭く。'], squid: [100, 'main', 'は水気を拭く。'],
  clam: [150, 'main', 'は殻をこすり合わせて洗う。'], scallop: [90, 'main', 'は水気を拭き、厚みを半分に切る。'],
  octopus: [80, 'late', 'は薄いそぎ切りにする。'], shirasu: [30, 'top', 'を用意する。'],

  tomato: [120, 'late', 'はくし形に切る。'], cucumber: [80, 'late', 'は薄い輪切りにする。'], eggplant: [120, 'main', 'は縦半分にして斜めに切る。', softened],
  daikon: [150, 'main', microwave], broccoli: [100, 'main', 'は小房に分け、耐熱の器で覆いをして電子レンジで少し硬めに加熱する。'],
  spinach: [100, 'main', 'は根元を洗って長さをそろえて切る。', softened], nira: [50, 'late', length, softened],
  pumpkin: [120, 'main', microwave], 'sweet-potato': [120, 'main', microwave], lotus: [90, 'main', 'は薄い半月に切り、あくを抜いて水気を切る。'],
  burdock: [60, 'main', 'は皮をこそげて斜め薄切りにしてあくを抜き、水気を切って耐熱の器に入れ、覆いをして電子レンジで柔らかくなるまで加熱する。'], asparagus: [80, 'main', 'は硬い根元を落とし、斜めに切る。', softened],
  okra: [60, 'late', 'はがくを削り、耐熱の器に入れて覆いをし、電子レンジで加熱してから斜めに切る。'], goya: [90, 'main', 'は縦半分にして種とわたを取り、薄く切る。'],
  zucchini: [110, 'main', 'は厚めの半月に切る。'], paprika: [80, 'main', 'は種を取り、細切りにする。'], lettuce: [100, 'late', 'は手で大きめにちぎる。'],
  mizuna: [70, 'late', length], 'bok-choy': [120, 'main', 'は根元を分けて洗い、長さをそろえて切る。'],
  turnip: [120, 'main', 'は皮をむいてくし形に切る。'], taro: [130, 'main', microwave], nagaimo: [110, 'main', 'は皮をむいて短冊に切る。'],
  'green-bean': [70, 'main', 'は筋を取って斜めに切り、耐熱の器に入れて覆いをし、電子レンジでしんなりするまで加熱する。'], celery: [70, 'main', 'は筋を取り、斜め薄切りにする。'],
  avocado: [70, 'top', 'は種と皮を除き、角切りにする。'], toumyou: [80, 'late', 'は根を切り落とし、半分に切る。', softened],

  enoki: [70, 'main', 'は石づきを切ってほぐす。', softened], maitake: [70, 'main', 'は手で小房に分ける。'],
  eringi: [70, 'main', 'は縦に薄く切る。'], shiitake: [50, 'main', 'は軸の硬い先を落として薄く切る。'],
  atsuage: [150, 'main', 'は水気を押さえ、ひと口大に切る。'], ganmo: [120, 'main', bite],

  ham: [40, 'late', 'は細切りにする。'], chikuwa: [60, 'main', 'は斜めに切る。'], kamaboko: [60, 'late', thin], hanpen: [70, 'late', 'は角切りにする。'],
  satsumaage: [80, 'main', thin], konnyaku: [100, 'main', 'はひと口大にちぎり、水気を切る。'], shirataki: [100, 'main', 'は食べやすく切って水気を切る。'],
  wakame: [30, 'late', length], harusame: [30, 'main', 'は袋の表示どおりに戻して水気を切り、食べやすく切る。'],
  kiriboshi: [15, 'main', 'はもみ洗いし、袋の表示どおりに戻して絞り、食べやすく切る。'], hijiki: [40, 'main', 'は水気を切る。'],
  'saba-can': [90, 'late', drain], 'yakitori-can': [75, 'late', 'は缶から出して粗くほぐす。'], soybeans: [60, 'main', drain],
  umeboshi: [10, 'top', 'は種を除いて細かくたたく。'], nori: [2, 'top', 'は手で小さくちぎる。'], milk: [150, 'late', 'を用意する。'],
  'shio-kombu': [8, 'top', 'を用意する。'], kanikama: [50, 'late', loosen], takana: [30, 'main', 'は軽く絞る。'], nametake: [30, 'top', 'を用意する。'],

  gyoza: [120, 'main', asIs], shumai: [100, 'main', asIs], edamame: [80, 'late', 'は袋の表示どおりに解凍し、さやから出す。'],
  karaage: [100, 'main', 'は袋の表示どおりに電子レンジで温め、食べやすく切る。'], 'seafood-mix': [100, 'main', 'は解凍して水気を拭く。'],
  hamburg: [130, 'main', asIs],
}

// 大さじ・ml・g の違いは単位で持つ。fat は炒め油の代わりになる。
type Season = readonly [id: SeasoningId, unit: '小さじ' | 'ml' | 'g', n: number, d: number, fat?: true]
const seasons = {
  soy: [['s:soy', '小さじ', 2, 1]],
  sweet: [['s:soy', '小さじ', 2, 1], ['s:sugar', '小さじ', 1, 1]],
  miso: [['s:miso', '小さじ', 2, 1]],
  men: [['s:mentsuyu', 'ml', 20, 1]],
  salt: [['s:salt', '小さじ', 1, 4]],
  chicken: [['s:chicken-stock', '小さじ', 1, 2]],
  sesame: [['s:sesame-oil', '小さじ', 1, 1, true], ['s:salt', '小さじ', 1, 4]],
  mayo: [['s:mayonnaise', '小さじ', 2, 1]],
  ketchup: [['s:ketchup', '小さじ', 3, 1]],
  butter: [['s:butter', 'g', 10, 1, true], ['s:soy', '小さじ', 1, 1]],
  oilSoy: [['s:oil', '小さじ', 2, 1, true], ['s:soy', '小さじ', 1, 1]],
  oilOnly: [['s:sesame-oil', '小さじ', 1, 1, true]],
  potMen: [['s:mentsuyu', 'ml', 40, 1]],
  potMiso: [['s:miso', '小さじ', 3, 1], ['s:dashi', '小さじ', 1, 2]],
  potChicken: [['s:chicken-stock', '小さじ', 1, 1]],
  potDashi: [['s:dashi', '小さじ', 1, 1], ['s:soy', '小さじ', 2, 1]],
} as const satisfies Record<string, readonly Season[]>

const staples = { rice: 180, udon: 200, pasta: 100, yakisoba: 150, bread: 120 } as const
const heatOf = new Map<string, string>(ingredients.map(food => [food.id, food.heat]))

function stateOf(key: string): string {
  if (key === 'clam') return '殻が開くまで加熱し、開かないものは取り除く。'
  switch (heatOf.get(`i:${key}`)) {
    case 'egg': return '黄身と白身が固まり、液状の部分がなくなるまで加熱する。'
    case 'seafood': return '中心まで色が変わり、半透明の部分がなくなるまで火を通す。'
    default: return '厚いところを切り、中心に赤みがなくなるまで火を通す。'
  }
}

const id = (key: string) => `i:${key}` as IngredientId
const use = (item: ItemId): Part => ({ use: item })
const list = (items: readonly ItemId[]): Part[] => items.flatMap((item, i) => i === 0 ? [use(item)] : ['と', use(item)])
const checks = (keys: readonly string[]): Part[] =>
  keys.filter(key => heatOf.get(`i:${key}`) !== 'other').map(key => ({ check: id(key), state: stateOf(key) }))

function build(
  slug: string, name: string, category: Category, minutes: number, season: keyof typeof seasons, keys: string, mix = false,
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
    prepared.push('鍋で', use('boilWater'), 'を沸かし、', use('b:pasta'), 'を袋の時間どおりにゆでてざるに上げる。')
  }
  if (category === 'udon') prepared.push(use('b:udon'), 'は袋の表示どおりに電子レンジで温める。')
  const steps: Step[] = [prepared]
  const finishTop: Part[] = top.length > 0 ? [...list(top.map(id)), 'をのせる。'] : []
  const hot = items.filter(key => prep(key)[1] !== 'top' && heatOf.get(`i:${key}`) !== 'other')

  if (category === 'hotpot') {
    water('water', 300)
    const main = of('main')
    const late = of('late')
    steps.push([
      '鍋に', use('water'), 'と', ...list(seasonIds), 'を入れて中火にかける。',
      ...(main.length > 0 ? ['煮立ったら', ...list(main.map(id)), 'を加え、ふたをして火が通るまで煮る。'] : ['ひと煮立ちさせる。']),
      ...checks(main),
    ])
    if (late.length > 0) steps.push([...list(late.map(id)), 'を加えてひと煮する。', ...checks(late)])
    if (top.length > 0) steps.push(['器に盛り、', ...finishTop])
  } else if (category === 'bread') {
    const first = items.filter(key => prep(key)[1] === 'main' || hot.includes(key))
    if (first.length > 0) {
      lines.push({ id: 's:oil', unit: '小さじ', perPerson: { n: 1, d: 1 } })
      steps.push(['フライパンに', use('s:oil'), 'を熱し、', ...list(first.map(id)), 'を中火で炒める。', ...checks(first)])
    }
    steps.push([
      use('b:bread'), 'に', ...list(seasonIds), 'を塗り、具をのせる。',
      'フライパンに並べ、ふたをして弱火で下側に焼き色がつくまで焼く。',
    ])
    if (top.length > 0) steps.push(['焼き上がりに', ...finishTop])
  } else if (mix) {
    // 仕上げにのせる物だけの料理は、あえる工程がないので味付けを盛り付けに回す
    const tossed = items.filter(key => prep(key)[1] !== 'top')
    if (tossed.length > 0) steps.push(['大きめの器で', ...list(tossed.map(id)), 'を', ...list(seasonIds), 'であえる。'])
    if (tossed.length === 0) steps.push(['温かい', use(staple!), 'に', ...list(top.map(id)), 'をのせ、', ...list(seasonIds), 'をかける。'])
    else steps.push([
      ...(category === 'pasta' ? ['ゆで上げた分を加えて混ぜ、器に盛る。'] : ['温かい', use(staple!), 'にのせる。']),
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
      ...(fatless ? ['フライパンを中火で熱し、'] : ['フライパンに', use(fat), 'を中火で熱し、']), ...list(main.map(id)), 'を炒める。',
      ...(steamed ? ['凍ったものには', use('water'), `${part}、ふたをして蒸し焼きにする。`] : []),
      ...(lidded ? [use('water'), 'を加え、ふたをして蒸し焼きにする。'] : []),
      ...(simmered ? [use('water'), 'を加え、汁気が少なくなるまで煮る。'] : []),
      ...checks(main),
    ])
    if (late.length > 0) steps.push(['続けて', ...list(late.map(id)), 'を加え、さっと炒め合わせる。', ...checks(late)])
    const rest = seasonIds.filter(seasonId => seasonId !== fat)
    const taste: Part[] = rest.length > 0 ? [...list(rest), 'で味をつけ、'] : []
    let serve: Part[]
    if (category === 'pasta') serve = ['ゆで上げた分を加え、', ...taste, '全体を絡めて器に盛る。']
    else if (category === 'yakisoba') {
      water('water', 20)
      serve = [use('b:yakisoba'), 'と', use('water'), steamed ? 'の残りを加えてほぐし、' : 'を加えてほぐし、', ...taste, '汁気がなくなるまで炒める。']
    } else if (category === 'udon') serve = [use('b:udon'), 'を加え、', ...taste, '炒め合わせる。']
    else serve = [...taste, '温かい', use('b:rice'), 'に盛る。']
    steps.push([...serve, ...finishTop])
  }

  return { id: `r:x-${slug}`, name, category, minutes, status: '未確認', lines, steps }
}

type Row = Parameters<typeof build> extends [string, ...infer Rest] ? Rest : never
const rows: readonly (readonly [string, ...Row])[] = [
  // 1巡目
  ['pork-belly-daikon', '豚バラと大根の甘辛丼', 'rice', 18, 'sweet', 'pork-belly daikon'],
  ['loin-lettuce', '豚ロースとレタスの塩丼', 'rice', 14, 'salt', 'pork-loin lettuce'],
  ['breast-broccoli', '鶏むねとブロッコリーのマヨ丼', 'rice', 16, 'mayo', 'chicken-breast broccoli'],
  ['sasami-cucumber', 'ささみときゅうりのうどん', 'udon', 14, 'men', 'sasami cucumber'],
  ['drumette-taro', '手羽元と里芋の味噌鍋', 'hotpot', 30, 'potMiso', 'drumette taro'],
  ['beef-burdock', '牛ごぼう丼', 'rice', 18, 'soy', 'beef burdock'],
  ['salmon-maitake', '鮭とまいたけのバター醤油丼', 'rice', 15, 'butter', 'salmon maitake'],
  ['mackerel-eggplant', 'さばとなすの味噌炒め丼', 'rice', 18, 'miso', 'mackerel eggplant'],
  ['yellowtail-turnip', 'ぶりとかぶのだし鍋', 'hotpot', 18, 'potDashi', 'yellowtail turnip'],
  ['cod-mizuna', 'たらと水菜の鍋', 'hotpot', 16, 'potChicken', 'cod mizuna'],
  ['shrimp-asparagus', 'えびとアスパラの塩パスタ', 'pasta', 16, 'salt', 'shrimp asparagus'],
  ['squid-celery', 'いかとセロリの鶏がら焼きそば', 'yakisoba', 14, 'chicken', 'squid celery'],
  ['clam-bokchoy', 'あさりとチンゲン菜の鍋', 'hotpot', 16, 'potChicken', 'clam bok-choy'],
  ['scallop-zucchini', 'ほたてとズッキーニのバターパスタ', 'pasta', 16, 'butter', 'scallop zucchini'],
  ['octopus-tomato', 'たことトマトのパスタ', 'pasta', 15, 'salt', 'octopus tomato', true],
  ['shirasu-nori', 'しらすのり丼', 'rice', 5, 'soy', 'shirasu nori', true],
  ['pumpkin-ganmo', 'かぼちゃとがんもの煮込み鍋', 'hotpot', 20, 'potMen', 'pumpkin ganmo'],
  ['sweet-potato-milk', 'さつまいもの味噌ミルク鍋', 'hotpot', 20, 'potMiso', 'sweet-potato milk'],
  ['lotus-yakitori', 'れんこんと焼き鳥缶の丼', 'rice', 14, 'men', 'lotus yakitori-can'],
  ['spinach-ham', 'ほうれん草とハムのパスタ', 'pasta', 15, 'oilSoy', 'spinach ham'],
  ['nira-gyoza', 'にらぎょうざ丼', 'rice', 15, 'soy', 'gyoza nira'],
  ['okra-nametake', 'オクラなめたけうどん', 'udon', 8, 'men', 'okra nametake', true],
  ['goya-saba', 'ゴーヤとさば缶の丼', 'rice', 14, 'miso', 'goya saba-can'],
  ['paprika-karaage', 'から揚げとパプリカのケチャップ丼', 'rice', 12, 'ketchup', 'karaage paprika'],
  ['avocado-kanikama', 'アボカドとかにかまの丼', 'rice', 6, 'mayo', 'kanikama avocado', true],
  ['toumyou-shumai', '豆苗としゅうまいの丼', 'rice', 12, 'soy', 'shumai toumyou'],
  ['nagaimo-ume', '長芋の梅うどん', 'udon', 8, 'men', 'nagaimo umeboshi', true],
  ['bean-satsumaage', 'いんげんとさつま揚げの焼きうどん', 'udon', 13, 'soy', 'green-bean satsumaage'],
  ['enoki-hanpen', 'えのきとはんぺんの鍋', 'hotpot', 12, 'potDashi', 'enoki hanpen'],
  ['eringi-chikuwa', 'エリンギとちくわの焼きそば', 'yakisoba', 12, 'men', 'eringi chikuwa'],
  ['shiitake-kamaboko', 'しいたけとかまぼこの鍋', 'hotpot', 12, 'potMen', 'shiitake kamaboko'],
  ['atsuage-konnyaku', '厚揚げとこんにゃくの味噌丼', 'rice', 18, 'miso', 'atsuage konnyaku'],
  ['harusame-wakame', '春雨とわかめの鍋', 'hotpot', 10, 'potChicken', 'harusame wakame'],
  ['shirataki-hijiki', 'しらたきとひじきの炒め丼', 'rice', 14, 'soy', 'shirataki hijiki'],
  ['kiriboshi-soybeans', '切り干し大根と大豆の煮込み丼', 'rice', 18, 'soy', 'kiriboshi soybeans'],
  ['kombu-edamame', '塩昆布と枝豆のパスタ', 'pasta', 13, 'oilSoy', 'edamame shio-kombu'],
  ['takana-seafood', '高菜とシーフードの焼きそば', 'yakisoba', 12, 'chicken', 'seafood-mix takana'],
  ['hamburg-onion', 'ハンバーグ丼', 'rice', 18, 'ketchup', 'hamburg'],

  ['daikon-satsumaage', '大根とさつま揚げの鍋', 'hotpot', 22, 'potDashi', 'daikon satsumaage'],

  ['bokchoy-ham', 'チンゲン菜とハムの焼きそば', 'yakisoba', 12, 'chicken', 'bok-choy ham'],

  // 2巡目
  ['pork-belly-nira', '豚バラにらうどん', 'udon', 12, 'chicken', 'pork-belly nira'],
  ['loin-paprika', '豚ロースとパプリカの焼きそば', 'yakisoba', 14, 'soy', 'pork-loin paprika'],
  ['breast-zucchini', '鶏むねとズッキーニのパスタ', 'pasta', 18, 'salt', 'chicken-breast zucchini'],
  ['sasami-umeboshi', '梅ささみ丼', 'rice', 12, 'men', 'sasami umeboshi'],
  ['drumette-daikon', '手羽元と大根の鍋', 'hotpot', 30, 'potDashi', 'drumette daikon'],
  ['beef-tomato', '牛こまとトマトの丼', 'rice', 14, 'soy', 'beef tomato'],
  ['salmon-spinach', '鮭とほうれん草の鍋', 'hotpot', 18, 'potChicken', 'salmon spinach'],
  ['mackerel-turnip', 'さばとかぶの味噌鍋', 'hotpot', 18, 'potMiso', 'mackerel turnip'],
  ['yellowtail-shiitake', 'ぶりとしいたけの照り焼き丼', 'rice', 15, 'sweet', 'yellowtail shiitake'],
  ['cod-enoki', 'たらとえのきのバター丼', 'rice', 15, 'butter', 'cod enoki'],
  ['shrimp-avocado', 'えびアボカド丼', 'rice', 12, 'mayo', 'shrimp avocado'],
  ['squid-okra', 'いかとオクラの丼', 'rice', 12, 'soy', 'squid okra'],
  ['clam-asparagus', 'あさりとアスパラのパスタ', 'pasta', 16, 'oilSoy', 'clam asparagus'],
  ['scallop-broccoli', 'ほたてとブロッコリーの丼', 'rice', 15, 'oilSoy', 'scallop broccoli'],
  ['octopus-cucumber', 'たこときゅうりの丼', 'rice', 8, 'sesame', 'octopus cucumber', true],
  ['shirasu-mizuna', 'しらすと水菜のパスタ', 'pasta', 13, 'sesame', 'mizuna shirasu', true],
  ['pumpkin-milk', 'かぼちゃのミルク鍋', 'hotpot', 18, 'potChicken', 'pumpkin milk'],
  ['sweet-potato-hijiki', 'さつまいもとひじきの甘辛丼', 'rice', 18, 'sweet', 'sweet-potato hijiki'],
  ['lotus-satsumaage', 'れんこんとさつま揚げの丼', 'rice', 14, 'soy', 'lotus satsumaage'],
  ['burdock-chikuwa', 'ごぼうとちくわのうどん', 'udon', 15, 'men', 'burdock chikuwa'],
  ['eggplant-ham', 'なすとハムのケチャップパスタ', 'pasta', 17, 'ketchup', 'eggplant ham'],
  ['goya-ganmo', 'ゴーヤとがんもの丼', 'rice', 15, 'men', 'goya ganmo'],
  ['lettuce-kanikama', 'レタスとかにかまの焼きそば', 'yakisoba', 10, 'chicken', 'lettuce kanikama'],
  ['bokchoy-shumai', 'チンゲン菜としゅうまいの鍋', 'hotpot', 14, 'potChicken', 'shumai bok-choy'],
  ['taro-konnyaku', '里芋とこんにゃくの味噌鍋', 'hotpot', 22, 'potMiso', 'taro konnyaku'],
  ['nagaimo-nori', '長芋とのりの焼きうどん', 'udon', 12, 'oilSoy', 'nagaimo nori'],
  ['green-bean-yakitori', '焼き鳥缶といんげんの丼', 'rice', 12, 'men', 'green-bean yakitori-can'],
  ['celery-seafood', 'セロリとシーフードのパスタ', 'pasta', 16, 'salt', 'celery seafood-mix'],
  ['toumyou-hanpen', '豆苗とはんぺんのバター丼', 'rice', 9, 'butter', 'toumyou hanpen'],
  ['maitake-atsuage', 'まいたけと厚揚げの丼', 'rice', 14, 'soy', 'maitake atsuage'],
  ['eringi-kamaboko', 'エリンギとかまぼこのバター丼', 'rice', 10, 'butter', 'eringi kamaboko'],
  ['harusame-gyoza', 'ぎょうざと春雨の鍋', 'hotpot', 14, 'potChicken', 'gyoza harusame'],
  ['wakame-nametake', 'わかめとなめたけのうどん', 'udon', 7, 'men', 'wakame nametake', true],
  ['shirataki-takana', '高菜しらたき丼', 'rice', 12, 'soy', 'shirataki takana'],
  ['kiriboshi-saba', '切り干し大根とさば缶のパスタ', 'pasta', 18, 'soy', 'kiriboshi saba-can'],
  ['soybeans-hamburg', '大豆とハンバーグのケチャップ丼', 'rice', 18, 'ketchup', 'hamburg soybeans'],
  ['edamame-karaage', 'から揚げ枝豆丼', 'rice', 10, 'mayo', 'karaage edamame'],
  ['kombu-cucumber', '塩昆布きゅうり丼', 'rice', 6, 'oilOnly', 'cucumber shio-kombu', true],

  // 3巡目
  ['pork-belly-eggplant', '豚バラなすの味噌丼', 'rice', 15, 'miso', 'pork-belly eggplant'],
  ['loin-celery', '豚ロースとセロリの丼', 'rice', 14, 'chicken', 'pork-loin celery'],
  ['breast-ume-toumyou', '鶏むねと豆苗の焼きそば', 'yakisoba', 14, 'salt', 'chicken-breast toumyou'],
  ['sasami-avocado', 'ささみアボカド丼', 'rice', 12, 'mayo', 'sasami avocado'],
  ['drumette-onion', '手羽元と玉ねぎの鍋', 'hotpot', 30, 'potChicken', 'drumette onion'],
  ['beef-konnyaku', '牛こまとこんにゃくの甘辛丼', 'rice', 15, 'sweet', 'beef konnyaku'],
  ['salmon-nametake', '鮭なめたけ丼', 'rice', 12, 'soy', 'salmon nametake'],
  ['mackerel-nira', 'さばとにらの焼きうどん', 'udon', 15, 'miso', 'mackerel nira'],
  ['yellowtail-mizuna', 'ぶりと水菜の鍋', 'hotpot', 15, 'potMen', 'yellowtail mizuna'],
  ['cod-tomato', 'たらとトマトのパスタ', 'pasta', 18, 'salt', 'cod tomato'],
  ['shrimp-lettuce', 'えびとレタスの丼', 'rice', 12, 'chicken', 'shrimp lettuce'],
  ['squid-taro', 'いかと里芋の煮込み鍋', 'hotpot', 20, 'potMen', 'squid taro'],
  ['clam-wakame', 'あさりとわかめの鍋', 'hotpot', 14, 'potDashi', 'clam wakame'],
  ['scallop-bean', 'ほたてといんげんのパスタ', 'pasta', 17, 'salt', 'scallop green-bean'],
  ['octopus-kombu', 'たこの塩昆布丼', 'rice', 7, 'oilOnly', 'octopus shio-kombu', true],
  ['shirasu-okra', 'しらすオクラ丼', 'rice', 8, 'soy', 'okra shirasu', true],
  ['pumpkin-soybeans', 'かぼちゃと大豆の丼', 'rice', 14, 'oilSoy', 'pumpkin soybeans'],
  ['sweet-potato-atsuage', 'さつまいもと厚揚げの味噌丼', 'rice', 16, 'miso', 'sweet-potato atsuage'],
  ['lotus-hijiki', 'れんこんとひじきの丼', 'rice', 14, 'soy', 'lotus hijiki'],
  ['burdock-shirataki', 'ごぼうとしらたきの丼', 'rice', 18, 'soy', 'burdock shirataki'],
  ['broccoli-hamburg', 'ハンバーグとブロッコリーのパスタ', 'pasta', 20, 'ketchup', 'hamburg broccoli'],
  ['spinach-kamaboko', 'ほうれん草とかまぼこのうどん', 'udon', 10, 'men', 'spinach kamaboko'],
  ['asparagus-hanpen', 'アスパラとはんぺんのマヨ丼', 'rice', 10, 'mayo', 'asparagus hanpen'],
  ['goya-chikuwa', 'ゴーヤとちくわの焼きそば', 'yakisoba', 13, 'soy', 'goya chikuwa'],
  ['zucchini-yakitori', 'ズッキーニと焼き鳥缶の丼', 'rice', 12, 'soy', 'zucchini yakitori-can'],
  ['paprika-seafood', 'パプリカとシーフードの丼', 'rice', 12, 'chicken', 'paprika seafood-mix'],
  ['turnip-ganmo', 'かぶとがんもの鍋', 'hotpot', 16, 'potDashi', 'turnip ganmo'],
  ['nagaimo-takana', '高菜と長芋の丼', 'rice', 12, 'soy', 'nagaimo takana'],
  ['enoki-ham', 'えのきハムのトースト', 'bread', 9, 'mayo', 'enoki ham'],
  ['maitake-karaage', 'まいたけとから揚げのうどん', 'udon', 12, 'men', 'karaage maitake'],
  ['shiitake-shumai', 'しいたけとしゅうまいの焼きそば', 'yakisoba', 15, 'soy', 'shumai shiitake'],
  ['eringi-gyoza', 'エリンギぎょうざ丼', 'rice', 15, 'sesame', 'gyoza eringi'],
  ['harusame-kanikama', '春雨とかにかまの鍋', 'hotpot', 10, 'potChicken', 'harusame kanikama'],
  ['kiriboshi-satsumaage', '切り干し大根とさつま揚げの鍋', 'hotpot', 18, 'potDashi', 'kiriboshi satsumaage'],
  ['milk-clam-ham', 'ハムとミルクの鍋', 'hotpot', 14, 'potChicken', 'ham milk'],
  ['saba-umeboshi', 'さば缶の梅丼', 'rice', 6, 'men', 'saba-can umeboshi', true],
  ['edamame-nori', '枝豆のりトースト', 'bread', 8, 'mayo', 'edamame nori'],
]

export const extraRecipes: readonly Recipe[] = rows.map(row => build(...row))
