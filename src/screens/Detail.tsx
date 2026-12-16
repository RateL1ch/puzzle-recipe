import { AdSlot } from '../ads/AdSlot'
import { allergyOf, allergenNotice } from '../data'
import { portions, type PortionLine } from '../domain/portions'
import type { Catalog, ItemId, Recipe, Servings, Vessel } from '../types'
import { unverifiedNotice } from './RecipeCard'

const servingOptions = [1, 2, 3, 4] as const
const noAllergens = '登録した材料では該当品目を特定していません'

type Props = {
  recipe: Recipe
  catalog: Catalog
  names: ReadonlyMap<ItemId, string>
  servings: Servings
  saved: boolean
  backToSaved: boolean
  onBack: () => void
  onSave: (saved: boolean) => void
  onServings: (servings: Servings) => void
}

function vesselLabel(vessel: Vessel) {
  if (vessel.kind === 'pan') return `フライパン（直径 ${vessel.diameterCm} cm）`
  return `鍋（容量 ${vessel.capacityMl / 1000} L）`
}

type AmountListProps = {
  lines: readonly PortionLine[]
  names: Props['names']
  specs: ReadonlyMap<ItemId, string>
}

function AmountList({ lines, names, specs }: AmountListProps) {
  const materials = lines.filter(line => !line.id.startsWith('s:'))
  const seasonings = lines.filter(line => line.id.startsWith('s:'))

  return (
    <>
      <h4>材料</h4>
      <AmountRows lines={materials} names={names} specs={specs} />
      <h4>調味料</h4>
      {seasonings.length > 0 ? <AmountRows lines={seasonings} names={names} specs={specs} /> : <p>なし</p>}
    </>
  )
}

function AmountRows({ lines, names, specs }: AmountListProps) {
  return (
    <dl className="amounts">
      {lines.map(({ id, text }) => (
        <div key={id}>
          <dt>
            {names.get(id)}
            {specs.has(id) && <small className="item-spec">{specs.get(id)}</small>}
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Detail({ recipe, catalog, names, servings, saved, backToSaved, onBack, onSave, onServings }: Props) {
  const { total, single, batches, vessels, seasoningWarning } = portions(recipe, servings)
  const { allergens, possible } = allergyOf(recipe, catalog)
  const specs = new Map<ItemId, string>()
  for (const food of [...catalog.ingredients, ...catalog.staples, ...catalog.seasonings]) {
    if (food.spec) specs.set(food.id, food.spec)
  }

  return (
    <>
      <button type="button" className="button back" onClick={onBack}>
        <span aria-hidden="true">←</span>{backToSaved ? '保存した料理へ' : '料理の一覧へ'}
      </button>
      <div className="detail-head">
        <h1 id="screen-title" tabIndex={-1}>{recipe.name}</h1>
        <div className="detail-meta">
          <span className="time">約{recipe.minutes}分（1人分の目安）</span>
          <span className="badge" data-status={recipe.status}>{recipe.status}</span>
        </div>
        {recipe.status === '未確認' && <p className="recipe-note">{unverifiedNotice}</p>}
        <button type="button" className="button save-button" aria-pressed={saved} onClick={() => onSave(!saved)}>
          <span className="bookmark" aria-hidden="true" />{saved ? '保存済み・解除する' : '保存する'}
        </button>
      </div>
      <section className="detail-section" aria-labelledby="amount-title">
        <h2 id="amount-title">分量</h2>
        <div className="serving-controls" role="group" aria-label="人数">
          {servingOptions.map(count => (
            <button type="button" key={count} aria-pressed={servings === count} onClick={() => onServings(count)}>
              {servings === count && <span aria-hidden="true">✓</span>}{count}人分
            </button>
          ))}
        </div>
        <div className="cooking-plan">
          <p><strong>器具の目安</strong>　{vessels.map(vesselLabel).join('、')}</p>
          <p><strong>調理回数</strong>　{batches.length}回（1回に{recipe.cooking.maxPerBatch}人分まで）</p>
          {batches.length > 1 && (
            <p>先に各回の分量を取り分け、毎回手順1から最後まで繰り返します。複数回に分けると表示時間より長くかかります。</p>
          )}
          <p>入らないときは1人分ずつ。1人分でも収まらない場合は大きい器具を使ってください。各回ごとに加熱状態を確認してください。</p>
        </div>
        {seasoningWarning && (
          <p className="notice">味付けは1回分ずつ、まず控えめに。火が通ってから味をみて、分量を目安に調整してください。</p>
        )}
        <div className="portion-block">
          <h3>合計（{servings}人分）</h3>
          <AmountList lines={total} names={names} specs={specs} />
        </div>
        {batches.length > 1 && batches.map((batch, index) => (
          <div className="portion-block" key={index}>
            <h3>{index + 1}回目（{batch.servings}人分）</h3>
            <AmountList lines={batch.lines} names={names} specs={specs} />
          </div>
        ))}
        {servings > 1 && (
          <details className="portion-block">
            <summary>1人分ずつ作るときの分量</summary>
            <AmountList lines={single} names={names} specs={specs} />
          </details>
        )}
      </section>
      <section className="detail-section" aria-labelledby="allergy-title">
        <h2 id="allergy-title">アレルギー表示</h2>
        <dl className="allergy-list">
          <div><dt>含むもの</dt><dd>{allergens.join('・') || noAllergens}</dd></div>
          <div><dt>商品によって含むもの</dt><dd>{possible.join('・') || noAllergens}</dd></div>
        </dl>
        <p className="notice">{allergenNotice}</p>
      </section>
      <section className="detail-section" aria-labelledby="steps-title">
        <h2 id="steps-title">作り方</h2>
        <ol className="steps" role="list">
          {recipe.steps.map((step, index) => (
            <li key={index}>
              {step.map((part, partIndex) => {
                if (typeof part === 'string') return part
                if ('use' in part) return names.get(part.use)
                return <strong className="heat-check" key={partIndex}>{names.get(part.check)}の加熱確認　{part.state}</strong>
              })}
            </li>
          ))}
        </ol>
      </section>
      <AdSlot placement="recipe" />
    </>
  )
}
