import type { IngredientId, ItemId, Recipe, SeasoningId, StapleId, WaterId } from '../types'

function grams(id: IngredientId | StapleId, n: number) {
  return { id, unit: 'g', perPerson: { n, d: 1 } } as const
}

function pieces(id: IngredientId, n: number) {
  return { id, unit: '個', perPerson: { n, d: 1 } } as const
}

function teaspoons(id: SeasoningId, n: number, d = 1) {
  return { id, unit: '小さじ', perPerson: { n, d } } as const
}

function seasoningMl(id: SeasoningId, n: number) {
  return { id, unit: 'ml', perPerson: { n, d: 1 } } as const
}

function waterMl(id: WaterId, n: number) {
  return { id, unit: 'ml', perPerson: { n, d: 1 } } as const
}

function use(id: ItemId) {
  return { use: id } as const
}

export const recipes = [
  // ご飯
  {
    id: 'r:egg-rice',
    name: '醤油炒り卵ご飯',
    category: 'rice',
    minutes: 8,
    status: '未確認',
    lines: [
      pieces('i:egg', 2), grams('b:rice', 180), teaspoons('s:soy', 1),
      teaspoons('s:sugar', 1, 2), teaspoons('s:oil', 1),
    ],
    steps: [
      [use('i:egg'), 'をよく溶き、', use('s:soy'), 'と', use('s:sugar'), 'を混ぜ込む。'],
      ['フライパンを中火にかけ、', use('s:oil'), 'が広がったら溶いた液を流す。縁から中央へ寄せるように混ぜる。', { check: 'i:egg', state: '黄身と白身が全体に固まり、液状の部分がなくなるまで炒める。' }],
      ['温かい', use('b:rice'), 'に盛りつける。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:salt-pork-rice',
    name: '豚こまの塩こしょう丼',
    category: 'rice',
    minutes: 12,
    status: '未確認',
    lines: [
      grams('i:pork', 120), grams('b:rice', 180), teaspoons('s:salt', 1, 4),
      teaspoons('s:pepper', 1, 8), teaspoons('s:oil', 1),
    ],
    steps: [
      ['フライパンを中火にかけて', use('s:oil'), 'をなじませ、', use('i:pork'), 'を一枚ずつ広げる。'],
      ['下面に焼き色がついたものから返す。', { check: 'i:pork', state: '厚い一枚を切り開き、中心に赤みが残っていないことも確認する。' }],
      [use('s:salt'), 'と', use('s:pepper'), 'を全体に振って混ぜ、温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:tofu-steak',
    name: '焼き豆腐の醤油丼',
    category: 'rice',
    minutes: 15,
    status: '未確認',
    lines: [
      grams('i:tofu', 200), grams('b:rice', 180), teaspoons('s:soy', 2),
      teaspoons('s:oil', 2),
    ],
    steps: [
      [use('i:tofu'), 'は水気を押さえ、厚さ2cmほどの板状に切る。'],
      ['フライパンに', use('s:oil'), 'を中火で熱し、切り口を下にして並べる。底が色づいたら形を保ったまま返し、反対側にも焼き色をつける。'],
      ['弱火に落として', use('s:soy'), 'を回し、両面に香りをつけて温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:onion-steak',
    name: '焼き玉ねぎの甘辛丼',
    category: 'rice',
    minutes: 16,
    status: '未確認',
    lines: [
      grams('i:onion', 180), grams('b:rice', 180), teaspoons('s:soy', 2),
      teaspoons('s:sugar', 1), teaspoons('s:oil', 1),
    ],
    steps: [
      [use('i:onion'), 'を厚さ1cmほどの輪切りにする。'],
      ['フライパンに', use('s:oil'), 'を熱して切り口を焼き、色づいたら裏返す。ふたをして弱火にし、中心まで柔らかくする。'],
      [use('s:soy'), 'に', use('s:sugar'), 'を混ぜて加え、弱火のまま両面に絡める。温かい', use('b:rice'), 'の上に並べる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:teriyaki-chicken-rice',
    name: '鶏ももの照り焼き丼',
    category: 'rice',
    minutes: 18,
    status: '未確認',
    lines: [
      grams('i:chicken', 140), grams('b:rice', 180), teaspoons('s:soy', 2),
      teaspoons('s:sugar', 1), teaspoons('s:oil', 1),
    ],
    steps: [
      [use('i:chicken'), 'を2〜3cm角にそろえる。フライパンに', use('s:oil'), 'を広げ、皮を下にして中火で焼き始める。'],
      ['皮に焼き色がついたら返し、ふたをして火を少し弱める。', { check: 'i:chicken', state: '厚い一切れを切り、中心が白く不透明になったことも確認する。' }],
      [use('s:soy'), 'と', use('s:sugar'), 'を加え、ふたを外して煮絡める。表面に照りが出たら温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:pork-cabbage',
    name: '豚こまキャベツの甘味噌丼',
    category: 'rice',
    minutes: 16,
    status: '未確認',
    lines: [
      grams('i:pork', 100), grams('i:cabbage', 150), grams('b:rice', 180),
      teaspoons('s:miso', 2), teaspoons('s:sugar', 1), teaspoons('s:oil', 1), waterMl('water', 15),
    ],
    steps: [
      [use('i:cabbage'), 'の芯を薄く切り、葉は食べやすく切る。', use('s:miso'), 'と', use('s:sugar'), 'を', use('water'), 'で溶いておく。'],
      ['フライパンで', use('s:oil'), 'を熱して', use('i:pork'), 'を広げ、片面ずつ焼く。', { check: 'i:pork', state: '厚い一枚を切って、切り口の中心に赤みがないことも確認する。' }],
      ['芯、葉の順で加えて炒め、しんなりしたら最初に溶いた調味液を絡める。温かい', use('b:rice'), 'にのせる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:onion-egg-rice',
    name: '玉ねぎのだし卵とじ丼',
    category: 'rice',
    minutes: 13,
    status: '未確認',
    lines: [
      grams('i:onion', 100), pieces('i:egg', 2), grams('b:rice', 180),
      teaspoons('s:soy', 2), teaspoons('s:sugar', 1), teaspoons('s:dashi', 1, 4), waterMl('water', 80),
    ],
    steps: [
      [use('i:onion'), 'を薄く切る。別の器で', use('i:egg'), 'を溶きほぐす。'],
      ['鍋に', use('water'), '、', use('s:soy'), '、', use('s:sugar'), '、', use('s:dashi'), 'と切った具を入れ、縁が透けるまで中火で煮る。'],
      ['溶いた液を円を描くように注ぎ、ふたをして弱火で煮る。', { check: 'i:egg', state: '黄身と白身が固まり、どこにも液状の部分が残らないことを確認する。' }, '温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 2000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:miso-tofu-mince',
    name: '豆腐とひき肉の味噌そぼろ丼',
    category: 'rice',
    minutes: 15,
    status: '未確認',
    lines: [
      grams('i:mince', 90), grams('i:tofu', 150), grams('b:rice', 180),
      teaspoons('s:miso', 2), teaspoons('s:sugar', 1), teaspoons('s:oil', 1), waterMl('water', 20),
    ],
    steps: [
      [use('i:tofu'), 'の水気を切る。小さな器で', use('s:miso'), '、', use('s:sugar'), '、', use('water'), 'を混ぜる。'],
      [
        'フライパンに',
        use('s:oil'),
        'を熱し、',
        use('i:mince'),
        'を薄い塊にして両面を焼く。',
        { check: 'i:mince', state: '最も厚い塊を割り、中心に赤みが残っていないことも確認する。' },
        'へらで細かく崩す。',
      ],
      ['水切りした具を手で大きく割って入れ、合わせた調味液を注ぐ。余分な汁気がなくなるまで炒め、温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:chicken-shimeji',
    name: '鶏ももとしめじの塩こしょう丼',
    category: 'rice',
    minutes: 17,
    status: '未確認',
    lines: [
      grams('i:chicken', 120), grams('i:shimeji', 100), grams('b:rice', 180),
      teaspoons('s:salt', 1, 4), teaspoons('s:pepper', 1, 8), teaspoons('s:oil', 1),
    ],
    steps: [
      [use('i:chicken'), 'を2〜3cm角に切り、', use('i:shimeji'), 'は石づきを除いて小房に分ける。'],
      [
        'フライパンに',
        use('s:oil'),
        'を熱し、皮を下にして切った角切りを焼く。底が色づいたら返して小房を加え、ふたをして火を通す。',
        { check: 'i:chicken', state: '厚い一切れの中心を切り、白く不透明になったことも確認する。' },
      ],
      ['ふたを外して汁気を飛ばし、', use('s:salt'), 'と', use('s:pepper'), 'を振る。温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:carrot-dashi-rice',
    name: 'にんじんのだし炒めご飯',
    category: 'rice',
    minutes: 12,
    status: '未確認',
    lines: [
      grams('i:carrot', 120), grams('b:rice', 180), teaspoons('s:dashi', 1, 2),
      teaspoons('s:salt', 1, 8), teaspoons('s:oil', 2),
    ],
    steps: [
      [use('i:carrot'), 'を細い短冊にそろえる。フライパンに', use('s:oil'), 'を中火で熱し、短冊を広げて炒める。'],
      ['しんなりしたら温かい', use('b:rice'), 'を加え、へらで大きな塊をほぐしながら混ぜる。'],
      [use('s:dashi'), 'と', use('s:salt'), 'を全体に散らし、粒がぱらりとするまで返しながら炒める。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:green-onion-sesame-rice',
    name: '長ねぎのごま油炒めご飯',
    category: 'rice',
    minutes: 10,
    status: '未確認',
    lines: [
      grams('i:green-onion', 60), grams('b:rice', 180), teaspoons('s:sesame-oil', 1), teaspoons('s:salt', 1, 4),
    ],
    steps: [
      [use('i:green-onion'), 'を小口切りにする。'],
      ['フライパンを中火にかけて', use('s:sesame-oil'), 'を熱し、', use('i:green-onion'), 'を入れて香りが立つまで炒める。'],
      ['温かい', use('b:rice'), 'を加えてほぐしながら炒め、', use('s:salt'), 'を全体に振って混ぜる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:napa-cabbage-egg-rice',
    name: '白菜と卵の塩こしょう炒めご飯',
    category: 'rice',
    minutes: 12,
    status: '未確認',
    lines: [
      grams('i:napa-cabbage', 100), pieces('i:egg', 2), grams('b:rice', 180),
      teaspoons('s:oil', 1), teaspoons('s:salt', 1, 4), teaspoons('s:pepper', 1, 8),
    ],
    steps: [
      [use('i:napa-cabbage'), 'の芯は薄いそぎ切りに、葉は一口大に切る。', use('i:egg'), 'はよく溶いておく。'],
      [
        'フライパンに',
        use('s:oil'),
        'を熱して中火で',
        use('i:napa-cabbage'),
        'の芯を炒める。しんなりしたら葉を加えて炒め、端に寄せた空きに',
        use('i:egg'),
        'を流し入れる。',
        { check: 'i:egg', state: '黄身と白身が全体に固まり、液状の部分がなくなるまで炒める。' },
      ],
      ['温かい', use('b:rice'), 'を加えて全体をほぐし、', use('s:salt'), 'と', use('s:pepper'), 'で味をととのえて炒め合わせる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:green-pepper-pork-rice',
    name: 'ピーマンと豚こまの甘辛丼',
    category: 'rice',
    minutes: 14,
    status: '未確認',
    lines: [
      grams('i:green-pepper', 100), grams('i:pork', 100), grams('b:rice', 180),
      teaspoons('s:soy', 2), teaspoons('s:sugar', 1), teaspoons('s:oil', 1),
    ],
    steps: [
      [use('i:green-pepper'), 'は縦に細切りにし、へたと種を除く。', use('i:pork'), 'は一枚ずつ広げておく。'],
      [
        'フライパンに',
        use('s:oil'),
        'を中火で熱し、',
        use('i:pork'),
        'を広げて焼く。',
        { check: 'i:pork', state: '厚い一枚を切り開き、中心まで赤みが残っていないことも確認する。' },
        'ここに',
        use('i:green-pepper'),
        'を加えて炒める。',
      ],
      [use('s:soy'), 'と', use('s:sugar'), 'を回し入れて煮絡め、温かい', use('b:rice'), 'に盛る。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  // 麺
  {
    id: 'r:salt-cabbage-yakisoba',
    name: 'キャベツの塩だし焼きそば',
    category: 'noodles',
    minutes: 11,
    status: '未確認',
    lines: [
      grams('i:cabbage', 180), grams('b:yakisoba', 150), teaspoons('s:chicken-stock', 1, 2),
      teaspoons('s:oil', 2), waterMl('water', 20),
    ],
    steps: [
      [use('i:cabbage'), 'の芯を薄切りにし、葉はざく切りにする。', use('s:chicken-stock'), 'を', use('water'), 'に溶かす。'],
      ['フライパンに', use('s:oil'), 'を広げ、中火で芯を炒める。芯が透けてきたら葉を加えて返す。'],
      [use('b:yakisoba'), 'を入れて先に作った調味液を回しかけ、ほぐしながら炒める。汁気がなくなったら軽く焼き色をつける。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:shimeji-soy-pasta',
    name: 'しめじの焦がし醤油パスタ',
    category: 'noodles',
    minutes: 16,
    status: '未確認',
    lines: [
      grams('i:shimeji', 130), grams('b:pasta', 100), teaspoons('s:soy', 2),
      teaspoons('s:oil', 2), waterMl('boilWater', 1000),
    ],
    steps: [
      [use('i:shimeji'), 'は石づきを切り、ばらしておく。鍋で', use('boilWater'), 'を沸かし、', use('b:pasta'), 'を袋の時間どおりにゆでてざるに上げる。'],
      ['フライパンに', use('s:oil'), 'を熱し、ばらした具を広げる。片面が色づいてから返し、全体がしんなりするまで加熱する。'],
      ['ざるに上げた分を加える。空けた鍋肌に', use('s:soy'), 'を流し、香りが立ったところで全体を手早く返す。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }, { kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:salt-sprouts',
    name: 'もやしの塩こしょう焼きそば',
    category: 'noodles',
    minutes: 10,
    status: '未確認',
    lines: [
      grams('i:sprouts', 180), grams('b:yakisoba', 150), teaspoons('s:salt', 1, 4),
      teaspoons('s:pepper', 1, 8), teaspoons('s:sesame-oil', 2),
    ],
    steps: [
      [use('i:sprouts'), 'を洗って水気をよく切る。フライパンを中火にかけ、', use('s:sesame-oil'), 'を広げる。'],
      [use('b:yakisoba'), 'を広げ、下面が軽く色づいたら返してほぐす。水切りした具を加えて、全体が熱くなって透き通るまで炒める。'],
      [use('s:salt'), 'と', use('s:pepper'), 'を散らし、余分な水気が飛ぶまで混ぜる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:komatsuna-udon',
    name: '小松菜のかけうどん',
    category: 'noodles',
    minutes: 10,
    status: '未確認',
    lines: [
      grams('i:komatsuna', 140), grams('b:udon', 200), seasoningMl('s:mentsuyu', 40),
      waterMl('water', 280),
    ],
    steps: [
      [use('i:komatsuna'), 'を食べやすい長さに切り、茎と葉を分ける。'],
      ['鍋に', use('water'), 'と', use('s:mentsuyu'), 'を入れて中火にかける。沸いたら茎を先に煮て、しんなりしてきたら葉を加える。'],
      [use('b:udon'), 'を袋の表示どおり電子レンジで温めて器に入れ、鍋の中身をかける。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:mince-miso-udon',
    name: '甘味噌そぼろの混ぜうどん',
    category: 'noodles',
    minutes: 14,
    status: '未確認',
    lines: [
      grams('i:mince', 110), grams('b:udon', 200), teaspoons('s:miso', 2),
      teaspoons('s:sugar', 1), teaspoons('s:oil', 1), waterMl('water', 30),
    ],
    steps: [
      [use('s:miso'), 'と', use('s:sugar'), 'を', use('water'), 'で溶く。', use('b:udon'), 'は袋の表示どおり電子レンジで温める。'],
      [
        'フライパンに',
        use('s:oil'),
        'を広げて中火にし、',
        use('i:mince'),
        'を薄い塊にして表裏を焼く。',
        { check: 'i:mince', state: '厚い塊を割って中心まで赤みがないことも確認する。' },
        '小さくほぐす。',
      ],
      ['溶いておいた調味液を加えて軽く煮詰め、温めておいた主食と絡める。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 28 }], maxPerBatch: 2 },
  },
  {
    id: 'r:potato-yakisoba',
    name: 'じゃがいもの醤油焼きそば',
    category: 'noodles',
    minutes: 17,
    status: '未確認',
    lines: [
      grams('i:potato', 150), grams('b:yakisoba', 150), teaspoons('s:soy', 2),
      teaspoons('s:pepper', 1, 8), teaspoons('s:oil', 2), waterMl('water', 20),
    ],
    steps: [
      [use('i:potato'), 'の皮と芽を除き、5mmほどの角切りにそろえる。'],
      ['フライパンに', use('s:oil'), 'を熱して角切りを並べ、中火で返しながら、竹串が中心まですっと通るまで焼く。'],
      [use('b:yakisoba'), 'と', use('water'), 'を入れ、ほぐしながら炒める。汁気が飛んだら', use('s:soy'), 'と', use('s:pepper'), 'を絡める。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:onion-egg-udon',
    name: '玉ねぎと卵の味噌煮込みうどん',
    category: 'noodles',
    minutes: 15,
    status: '未確認',
    lines: [
      grams('i:onion', 100), pieces('i:egg', 2), grams('b:udon', 200),
      teaspoons('s:miso', 3), teaspoons('s:dashi', 1, 2), waterMl('water', 300),
    ],
    steps: [
      [use('i:onion'), 'を薄く切り、鍋に', use('water'), 'と', use('s:dashi'), 'と一緒に入れて柔らかくなるまで煮る。'],
      ['弱火に落として', use('s:miso'), 'を溶かす。', use('b:udon'), 'を袋の表示どおり電子レンジで温めて鍋に加える。'],
      [use('i:egg'), 'を重ならない場所に割り入れ、ふたをして弱火で煮る。', { check: 'i:egg', state: '黄身と白身が中まで固まり、液状の部分がなくなったら火を止める。' }],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:pork-greens',
    name: '豚こまと小松菜の醤油焼きそば',
    category: 'noodles',
    minutes: 15,
    status: '未確認',
    lines: [
      grams('i:pork', 100), grams('i:komatsuna', 120), grams('b:yakisoba', 150),
      teaspoons('s:soy', 2), teaspoons('s:pepper', 1, 8), teaspoons('s:oil', 2), waterMl('water', 20),
    ],
    steps: [
      [use('i:komatsuna'), 'を食べやすい長さに切り、茎と葉を分けておく。'],
      [
        'フライパンに',
        use('s:oil'),
        'を中火で熱して',
        use('i:pork'),
        'を広げ、端から返して焼く。',
        { check: 'i:pork', state: '厚い一枚を切り、中心まで赤みが残っていないことも確認する。' },
      ],
      [
        '茎、葉の順に加えて炒める。しんなりしたら',
        use('b:yakisoba'),
        'と',
        use('water'),
        'を入れてほぐし、汁気が引いたら',
        use('s:soy'),
        'と',
        use('s:pepper'),
        'を絡める。',
      ],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:chicken-shimeji-udon',
    name: '鶏ももとしめじのだしうどん',
    category: 'noodles',
    minutes: 18,
    status: '未確認',
    lines: [
      grams('i:chicken', 110), grams('i:shimeji', 90), grams('b:udon', 200),
      teaspoons('s:dashi', 1, 2), teaspoons('s:soy', 2), teaspoons('s:salt', 1, 8), waterMl('water', 300),
    ],
    steps: [
      [use('i:chicken'), 'を2〜3cm角に切り、', use('i:shimeji'), 'は石づきを落としてほぐす。'],
      [
        '鍋に',
        use('water'),
        'と',
        use('s:dashi'),
        'を入れて沸かし、切った角切りと小房を加えて煮る。',
        { check: 'i:chicken', state: '厚い一切れを切り開き、中心が白く不透明になったことも確認する。' },
      ],
      ['鍋に', use('s:soy'), 'と', use('s:salt'), 'を入れる。', use('b:udon'), 'を袋の表示どおり電子レンジで温めて器に移し、鍋の中身をかける。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:carrot-mince-pasta',
    name: 'にんじんとそぼろの甘辛パスタ',
    category: 'noodles',
    minutes: 20,
    status: '未確認',
    lines: [
      grams('i:carrot', 100), grams('i:mince', 90), grams('b:pasta', 100),
      teaspoons('s:soy', 2), teaspoons('s:sugar', 1), teaspoons('s:oil', 2), waterMl('boilWater', 1000),
    ],
    steps: [
      [use('i:carrot'), 'を細い短冊にする。鍋で', use('boilWater'), 'を沸かし、', use('b:pasta'), 'を袋の時間どおりにゆでてざるに上げる。'],
      [
        'フライパンに',
        use('s:oil'),
        'を熱し、',
        use('i:mince'),
        'を薄い塊にして両面を焼く。',
        { check: 'i:mince', state: '最も厚い塊を割り、中心に赤みが残っていないことも確認する。' },
        'へらで小さく崩す。',
      ],
      ['短冊切りにした具を加えてしんなりするまで炒める。ざるに上げた分を入れ、', use('s:soy'), 'と', use('s:sugar'), 'を加えてさっと混ぜる。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }, { kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:green-onion-udon',
    name: '長ねぎのかけうどん',
    category: 'noodles',
    minutes: 9,
    status: '未確認',
    lines: [
      grams('i:green-onion', 60), grams('b:udon', 200), seasoningMl('s:mentsuyu', 40), waterMl('water', 280),
    ],
    steps: [
      [use('i:green-onion'), 'は斜め薄切りにする。'],
      ['鍋に', use('water'), 'と', use('s:mentsuyu'), 'を入れて中火にかけ、沸いたら火を弱める。'],
      [use('b:udon'), 'を袋の表示どおり電子レンジで温めて器に入れ、鍋の中身をかける。', use('i:green-onion'), 'を散らす。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:napa-cabbage-yakisoba',
    name: '白菜の醤油焼きそば',
    category: 'noodles',
    minutes: 11,
    status: '未確認',
    lines: [
      grams('i:napa-cabbage', 150), grams('b:yakisoba', 150), teaspoons('s:soy', 2),
      teaspoons('s:oil', 2), waterMl('water', 20),
    ],
    steps: [
      [use('i:napa-cabbage'), 'の芯は削ぎ切りに、葉はざく切りにする。'],
      ['フライパンに', use('s:oil'), 'を広げ、中火で芯を炒める。芯が透けてきたら葉を加えてしんなりするまで炒める。'],
      [use('b:yakisoba'), 'と', use('water'), 'を入れてほぐし、汁気が引いたら', use('s:soy'), 'を回しかけて炒め合わせる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:green-pepper-sesame-yakisoba',
    name: 'ピーマンのごま醤油焼きそば',
    category: 'noodles',
    minutes: 10,
    status: '未確認',
    lines: [
      grams('i:green-pepper', 100), grams('b:yakisoba', 150), teaspoons('s:sesame-oil', 2),
      teaspoons('s:soy', 2), waterMl('water', 20),
    ],
    steps: [
      [use('i:green-pepper'), 'は縦に細切りにし、へたと種を除く。'],
      ['フライパンに', use('s:sesame-oil'), 'を熱し、', use('i:green-pepper'), 'を中火で炒める。緑が鮮やかになってしんなりしたら火を弱める。'],
      [use('b:yakisoba'), 'と', use('water'), 'を入れてほぐし、', use('s:soy'), 'を回しかけて全体を炒め合わせる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  {
    id: 'r:green-pepper-udon',
    name: 'ピーマンの焼きうどん',
    category: 'noodles',
    minutes: 9,
    status: '未確認',
    lines: [
      grams('i:green-pepper', 80), grams('b:udon', 200), teaspoons('s:oil', 2),
      teaspoons('s:soy', 2), teaspoons('s:sugar', 1, 2),
    ],
    steps: [
      [use('i:green-pepper'), 'は縦に細切りにする。', use('b:udon'), 'は袋の表示どおり電子レンジで温めてほぐしておく。'],
      ['フライパンに', use('s:oil'), 'を熱し、', use('i:green-pepper'), 'を中火で炒める。緑が鮮やかになったら', use('b:udon'), 'を加えて炒める。'],
      [use('s:soy'), 'と', use('s:sugar'), 'を回しかけ、香ばしい香りが立つまで炒め合わせる。'],
    ],
    cooking: { vessels: [{ kind: 'pan', diameterCm: 26 }], maxPerBatch: 1 },
  },
  // 鍋
  {
    id: 'r:pork-cabbage-hotpot',
    name: '豚こまとキャベツの重ね鍋',
    category: 'hotpot',
    minutes: 18,
    status: '未確認',
    lines: [
      grams('i:pork', 150), grams('i:cabbage', 220), teaspoons('s:dashi', 1, 2),
      teaspoons('s:soy', 2), waterMl('water', 250),
    ],
    steps: [
      [use('i:cabbage'), 'の硬い芯を薄切りにし、葉は大きめに切る。鍋に', use('i:pork'), 'を一枚ずつ広げ、葉をはさみながら重ね、芯は隙間に置く。'],
      [use('water'), 'に', use('s:dashi'), 'と', use('s:soy'), 'を混ぜて注ぎ、ふたをして中火にかける。煮立ったら弱めの中火にし、途中で層を少し開いて煮汁を行き渡らせる。'],
      [{ check: 'i:pork', state: '重なったところから厚い一枚を取り、中心に赤みが残っていないことも確認する。' }, '芯まで柔らかくなったら火を止める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 4000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:chicken-shimeji-hotpot',
    name: '鶏ももとしめじの味噌鍋',
    category: 'hotpot',
    minutes: 20,
    status: '未確認',
    lines: [
      grams('i:chicken', 160), grams('i:shimeji', 150), teaspoons('s:miso', 3),
      teaspoons('s:dashi', 1, 2), waterMl('water', 300),
    ],
    steps: [
      [use('i:chicken'), 'を2〜3cm角に切り、', use('i:shimeji'), 'は石づきを除いて手で分ける。'],
      [
        '鍋に',
        use('water'),
        'と',
        use('s:dashi'),
        'を入れて沸かす。角切りと小房を加え、再び沸いたら火を少し弱めて煮る。',
        { check: 'i:chicken', state: '厚い一切れを切り、中心が白く不透明になったことも確認する。' },
      ],
      ['火を弱め、鍋の煮汁で', use('s:miso'), 'を溶き入れ、全体が温まったら火を止める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:tofu-potato-hotpot',
    name: '豆腐とじゃがいもの味噌鍋',
    category: 'hotpot',
    minutes: 20,
    status: '未確認',
    lines: [
      grams('i:tofu', 220), grams('i:potato', 180), teaspoons('s:miso', 3),
      teaspoons('s:dashi', 1, 2), waterMl('water', 300),
    ],
    steps: [
      [use('i:potato'), 'の皮と芽を除いて厚さ1cmの半月切りにする。', use('i:tofu'), 'は食べやすい大きさに切る。'],
      ['鍋に', use('water'), '、', use('s:dashi'), 'と半月切りを入れて中火にかける。厚い一切れにも竹串がすっと通るまで煮る。'],
      ['残りの具を加えて中まで温める。弱火にしてから鍋の煮汁で', use('s:miso'), 'を溶き入れる。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:chicken-potato-hotpot',
    name: '鶏ももとじゃがいもの塩鍋',
    category: 'hotpot',
    minutes: 23,
    status: '未確認',
    lines: [
      grams('i:chicken', 150), grams('i:potato', 170), teaspoons('s:salt', 1, 2),
      teaspoons('s:pepper', 1, 8), waterMl('water', 320),
    ],
    steps: [
      [use('i:potato'), 'の皮と芽を除き、厚さ1cmほどに切る。', use('i:chicken'), 'は2〜3cm角にする。'],
      ['切った根菜と', use('water'), 'を鍋に入れて中火にかける。煮立ったら角切りも加え、具がときどき動く火加減で煮る。'],
      [
        '根菜に竹串が通るまで煮る。',
        { check: 'i:chicken', state: '厚い一切れを切って、中心が白く不透明になったことも確認する。' },
        use('s:salt'),
        'と',
        use('s:pepper'),
        'を加える。',
      ],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:mince-potato-hotpot',
    name: '肉だんごとじゃがいもの醤油鍋',
    category: 'hotpot',
    minutes: 24,
    status: '未確認',
    lines: [
      grams('i:mince', 150), grams('i:potato', 170), teaspoons('s:salt', 1, 4),
      teaspoons('s:soy', 2), teaspoons('s:dashi', 1, 2), waterMl('water', 320),
    ],
    steps: [
      [use('i:mince'), 'に', use('s:salt'), 'を加えて粘りが出るまで練り、直径2〜3cmのだんごにする。'],
      [use('i:potato'), 'の皮と芽を除き、厚さ1cmの半月切りにする。鍋に', use('water'), 'と', use('s:dashi'), '、切った具を入れて中火で温める。'],
      [
        '煮立ったらだんごを加える。半月切りに竹串が通るまで煮る。',
        { check: 'i:mince', state: '一番大きなだんごを割って、中心に赤みが残っていないことも確認する。' },
        '仕上げに',
        use('s:soy'),
        'を入れる。',
      ],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:greens-tofu',
    name: '豆腐と小松菜の塩だし鍋',
    category: 'hotpot',
    minutes: 13,
    status: '未確認',
    lines: [
      grams('i:tofu', 250), grams('i:komatsuna', 170), teaspoons('s:dashi', 1, 2),
      teaspoons('s:salt', 1, 2), waterMl('water', 280),
    ],
    steps: [
      [use('i:tofu'), 'は大きめに切る。', use('i:komatsuna'), 'は食べやすい長さに切って茎と葉に分ける。'],
      ['鍋に', use('water'), '、', use('s:dashi'), '、', use('s:salt'), 'を入れて中火で沸かす。大きく切った具と茎を先に入れ、中心まで温まるのを待つ。'],
      ['最後に葉を加えて沈める。葉がしんなりしたら火を止める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:pork-sprouts-hotpot',
    name: '豚こまともやしのこしょう鍋',
    category: 'hotpot',
    minutes: 15,
    status: '未確認',
    lines: [
      grams('i:pork', 150), grams('i:sprouts', 200), teaspoons('s:salt', 1, 2),
      teaspoons('s:pepper', 1, 4), waterMl('water', 300),
    ],
    steps: [
      ['鍋に', use('water'), 'を沸かす。', use('i:pork'), 'を一枚ずつ広げながら入れて、重なりをほぐす。'],
      ['再び煮立ったら', use('i:sprouts'), 'を加え、中火で全体に火を通す。', { check: 'i:pork', state: '厚い一枚を切って、中心まで赤みがないことも確認する。' }],
      ['後から加えた具が透き通ったら、', use('s:salt'), 'と', use('s:pepper'), 'を入れて煮汁を混ぜる。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:tofu-carrot-hotpot',
    name: '豆腐とにんじんの甘だし鍋',
    category: 'hotpot',
    minutes: 17,
    status: '未確認',
    lines: [
      grams('i:tofu', 240), grams('i:carrot', 170), teaspoons('s:dashi', 1, 2),
      teaspoons('s:soy', 2), teaspoons('s:sugar', 1, 2), waterMl('water', 280),
    ],
    steps: [
      [use('i:carrot'), 'は厚さ3mmほどの半月切りにする。', use('i:tofu'), 'は一口大に切る。'],
      ['鍋に', use('water'), '、', use('s:dashi'), '、', use('s:soy'), '、', use('s:sugar'), 'と半月切りを入れる。ふつふつする火加減で、半月切りが柔らかくなるまで煮る。'],
      ['残りの具を加え、崩れないよう煮汁をすくってかけながら中まで温める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:chicken-onion-hotpot',
    name: '鶏ももと玉ねぎのすき煮鍋',
    category: 'hotpot',
    minutes: 22,
    status: '未確認',
    lines: [
      grams('i:chicken', 160), grams('i:onion', 180), teaspoons('s:soy', 3),
      teaspoons('s:sugar', 2), teaspoons('s:oil', 1), waterMl('water', 230),
    ],
    steps: [
      [use('i:onion'), 'をくし形に、', use('i:chicken'), 'を2〜3cm角に切る。'],
      ['鍋に', use('s:oil'), 'を熱し、角切りを皮から中火で焼く。皮が色づいたら返し、くし形の具と', use('water'), '、', use('s:soy'), '、', use('s:sugar'), 'を加える。'],
      ['ふたをして火を弱め、くし形の具が透けるまで煮る。', { check: 'i:chicken', state: '厚い一切れの中心を切り、白く不透明になったことも確認する。' }],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 1 },
  },
  {
    id: 'r:sprout-egg',
    name: 'もやしと卵のふんわりだし鍋',
    category: 'hotpot',
    minutes: 12,
    status: '未確認',
    lines: [
      grams('i:sprouts', 200), pieces('i:egg', 2), teaspoons('s:dashi', 1, 2),
      teaspoons('s:soy', 2), teaspoons('s:salt', 1, 8), waterMl('water', 280),
    ],
    steps: [
      [
        '鍋に',
        use('water'),
        '、',
        use('s:dashi'),
        '、',
        use('s:soy'),
        '、',
        use('s:salt'),
        'を入れて沸かす。',
        use('i:sprouts'),
        'を加え、透き通るまで煮る。',
      ],
      [use('i:egg'), 'を別の器で溶き、煮立った鍋に少しずつ円を描くように流す。'],
      ['弱火に落として加熱する。', { check: 'i:egg', state: '黄身と白身が全体に固まって液状の部分がなくなったことを確かめて火を止める。' }],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:green-onion-dashi-hotpot',
    name: '長ねぎのだし鍋',
    category: 'hotpot',
    minutes: 10,
    status: '未確認',
    lines: [
      grams('i:green-onion', 150), teaspoons('s:dashi', 1, 2), teaspoons('s:soy', 1, 2), waterMl('water', 300),
    ],
    steps: [
      [use('i:green-onion'), 'は4cm長さに切り、白い部分と緑の部分に分ける。'],
      ['鍋に', use('water'), 'と', use('s:dashi'), 'を入れて中火にかけ、沸いたら白い部分を加えて煮る。'],
      ['白い部分が柔らかくなったら緑の部分を加え、', use('s:soy'), 'を入れて味を調えてから火を止める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
  {
    id: 'r:napa-cabbage-tofu-hotpot',
    name: '白菜と豆腐の塩だし鍋',
    category: 'hotpot',
    minutes: 13,
    status: '未確認',
    lines: [
      grams('i:napa-cabbage', 200), grams('i:tofu', 150), teaspoons('s:dashi', 1, 2),
      teaspoons('s:salt', 1, 4), waterMl('water', 300),
    ],
    steps: [
      [use('i:napa-cabbage'), 'は芯と葉に分け、芯は斜めに切り、葉は大きめに切る。', use('i:tofu'), 'は食べやすい大きさに切る。'],
      ['鍋に', use('water'), '、', use('s:dashi'), '、', use('s:salt'), 'を入れて中火で沸かし、芯を先に入れて柔らかくなるまで煮る。'],
      ['葉と', use('i:tofu'), 'を加えて中まで温め、葉がしんなりしたら火を止める。'],
    ],
    cooking: { vessels: [{ kind: 'pot', capacityMl: 3000 }], maxPerBatch: 2 },
  },
] as const satisfies readonly Recipe[]
