# パズルレシピ

手元の食材を選ぶと、作れる料理と、食材があと1つあれば作れる料理が見つかります。主食・調味料は家にあるものとして探し、無いものは「食材を選ぶ」で外せます。1〜4人分の分量を表示します。

## 構成

```text
src/data/ ──→ src/domain/ ──→ App ──→ src/screens/
 食材・料理       検索・分量・表示        ↕
                                src/storage/ ↔ localStorage

Vite ─┬─→ dist/     → Firebase Hosting の本体サイト
      │    アプリ、固定ページ、PWA
      └─→ dist-apex/ → Firebase Hosting の紹介サイト
           ads.txt だけ（ページは置かない）
```

- データと検索処理を Vite・React・TypeScript のアプリに同梱し、端末だけで候補を計算します。食材の選択、家にない主食・調味料、人数、保存した料理は localStorage に保存します。
- レシピの分量表を手順と一覧の調味料名と共有します。食材とレシピをデータとして追加でき、Vitest で参照や分量を検査できます。
- PWA は初回にインターネット接続で取得した本体と固定ページをキャッシュします。広告は別に読み込み、通信できない場合もレシピを使えます。
- Firebase Hosting で本体と紹介サイトを別々に配信します。紹介サイトは広告申請に使う `ads.txt` だけを配信し、ページは置きません。本体のサービスワーカーは本体サイトを担当します。配信には GitHub Actions の Workload Identity 連携で短期認証を使います。

## ローカルで起動・検査する

Node.js 24 と Git を使います。

```sh
npm ci
npm run dev
```

```sh
node scripts/check_public.mjs
npm test
npm run build
node scripts/check_public.mjs --build
```

ビルド後は `npm run preview` で本体を確認できます。

## 料理と食材を追加する

料理と食材の中身は `data/` の JSON にあります。直接書き換えず、`scripts/data.mjs` で追加・変更・削除・絞り込みをします。命令は書く前に変更後のデータ全体を検査し、1つでも外れたら何も書かず理由を表示します。

| ファイル | 中身 |
| --- | --- |
| `data/ingredients.json` | 食材（分類・加熱の種類・アレルゲン） |
| `data/seasonings.json` | 調味料 |
| `data/staples.json` | 主食（ご飯・麺・パン） |
| `data/recipes.json` | 料理（材料の行と手順を持つ基本の料理） |
| `data/extra.json` | 追加の料理（下ごしらえと味付けの組み合わせから組み立てる） |
| `data/starter.json` | まずそろえる（食材・調味料・主食の初期の一覧） |

使い方は次のとおりです。種類は `ingredient`・`seasoning`・`staple`・`recipe`・`extra`・`starter`、動作は `add`・`set`・`rm`・`list` です。どの決まり（分類・単位・アレルゲンの名前など）も `src/data/rules.ts` と `src/types.ts` に従い、命令の側には写しません。

```sh
node scripts/data.mjs ingredient add --id i:shungiku --name 春菊 --group vegetable --heat other --allergens none --possible none --spec 生
node scripts/data.mjs ingredient set i:shungiku --name 春菊（生）
node scripts/data.mjs ingredient rm i:shungiku
node scripts/data.mjs ingredient list --category vegetable --text 春菊 --json
node scripts/data.mjs recipe add --file ./new-recipe.json
node scripts/data.mjs recipe set r:sesame-egg-soy-rice --file ./new-recipe.json
node scripts/data.mjs recipe list --uses i:egg --allergen 卵 --category rice
node scripts/data.mjs extra add --slug mabo-tofu --name 麻婆豆腐 --category rice --minutes 12 --season sweet --keys onion --mix false
node scripts/data.mjs starter list
```

- アレルゲンの欄（`--allergens`・`--possible`）は、無いときも `none` と書きます。複数は `,` で区切ります。
- `rm` は、料理・まずそろえる・味付け・下ごしらえが使っている項目を消せません。先に使っている側を変えます。
- `starter` は `add`・`rm` に食材・調味料・主食の id を、`set` に `ingredients`・`seasonings`・`staples` のどれかと id の並びを渡します。`list` は一覧を表示します。
- `recipe add`・`recipe set` は料理の JSON を `--file` で渡します。`set` の `--file` の `id` は、指定した `id` と同じにします。
- `list` の絞り込みは、食材が `--category`（食材の分類）・`--allergen`・`--text`、料理が `--category`・`--uses <id>`・`--allergen`・`--text`、追加の料理が `--category`・`--text` です。`--json` で機械で読める形にできます。
- `--data <フォルダ>` は試験用に別の `data/` の場所を渡します。省略すると、このリポジトリの `data/` を使います。

料理の JSON の例です（`recipe add --file` に渡す形）。

```json
{
  "id": "r:sesame-egg-soy-rice",
  "name": "ごま油と卵のしょうゆご飯",
  "category": "rice",
  "minutes": 8,
  "status": "未確認",
  "lines": [
    { "id": "i:egg", "unit": "個", "perPerson": { "n": 2, "d": 1 } },
    { "id": "b:rice", "unit": "g", "perPerson": { "n": 180, "d": 1 } },
    { "id": "s:soy", "unit": "小さじ", "perPerson": { "n": 1, "d": 1 } },
    { "id": "s:sesame-oil", "unit": "小さじ", "perPerson": { "n": 1, "d": 1 } }
  ],
  "steps": [
    [{ "use": "s:sesame-oil" }, "を熱したフライパンに", { "use": "i:egg" }, "を流し入れ、", { "use": "s:soy" }, "を加えて混ぜる。", { "check": "i:egg", "state": "黄身と白身が全体に固まるまで炒める。" }],
    ["温かい", { "use": "b:rice" }, "に盛る。"]
  ]
}
```

- 手順は1〜5工程とし、材料名や分量の数字を文に書かず `{ "use": "id" }` で分量の行を参照します。肉・卵・生の魚介は使用後の加熱工程に `{ "check": "id", "state": "…" }` を置き、火の通りを具体的に書きます。
- 新しい食材を使う料理は、手順を揃えてから `npm test` と `npm run build` で確かめます。`status` は手元の記録で、画面には表示しません。実際に作って確かめた料理は `確認済み` に変えられます。
- `data/*.json` は LF・2字下げ・末尾改行で保ちます（`.gitattributes` で指定）。命令はこの形で書きます。

## 既知の限界

- 肉の中心温度を指定する加熱指示はありません。

## 公開前の手順

各 clone で一度、Git のローカル設定からフックを有効にします。

```sh
git config --local core.hooksPath .githooks
git config --local --get core.hooksPath
git ls-files --stage .githooks/pre-push .githooks/commit-msg
```

設定値が `.githooks`、2つのファイルのモードが `100755` であることを確かめます。初回登録時は `git add --chmod=+x -- .githooks/pre-push .githooks/commit-msg` で実行可能属性を付けます。作者・コミッターには GitHub の noreply アドレスを使います。 コミットの文にもメールアドレスを書きません（公開の検査で落ちるため、`git commit` と `--amend` の時点で止めます）。

初回公開、料理の更新、作業ブランチの送信でも、以下を毎回行います。

1. ステージに含めるファイル、追跡差分、送信先を目視で確認する。
2. `node scripts/check_public.mjs` を実行する。作業ツリーとステージの追跡ファイルが対象になる。
3. コミットする。
4. 送る各ブランチの先端 SHA で `node scripts/check_public.mjs --history <先端SHA>` を実行する。先端が変わったら再検査する。
5. 本人から送信の直前承認を得る。main の push では自動配信も承認範囲に含める。
6. フックを有効にしたまま push する。

改行・パス・大文字小文字・外部の命令など、OS で動きが変わりうる変更は、main の前に作業ブランチへ push し、GitHub の検査(Linux)が合格してから main に入れます。手元の試験は Windows だけなので、main で初めて落ちると配信が止まります。

公開用の運営者名と問い合わせ先を確定し、固定ページの仮文字を置き換えます。メールを公開窓口にする場合は、承認済みアドレスの完全一致の SHA-256 を検査器の `approvedContactHashes` に登録します。例外はお問い合わせページの表示とそのビルド成果物に限ります。

push とプルリクエストで公開前検査・テスト・ビルドを実行し、成功した main への push だけが同じコミットの成果物を配信します。リポジトリの公開、初回配信、DNS の変更、広告申込にも操作直前の承認が必要です。公開前に Spark のまま2サイトと認証を使えることを確認し、配信後も保存量・転送量・保持リリース数を確認します。月額費用は1,000円以内を条件とし、課金が必要なら有効化前に判断します。

## 公開前検査の限界

公開前検査はすべての書き方を防げるわけではありません。YAML で秘密の値を次の行に書いた場合や、`mailto:` の宛先をパーセントエンコードした場合は検出できません。鍵や個人のアドレスをファイルに書かないでください。
