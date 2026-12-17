import { starter } from '../data'
import { makeableWith } from '../domain/starter'
import type { ItemId, Recipe } from '../types'
import { RecipeCard } from './RecipeCard'

type Props = {
  recipes: readonly Recipe[]
  names: ReadonlyMap<ItemId, string>
  onBack: () => void
  onOpen: (recipe: Recipe) => void
}

const owned = new Set<ItemId>([...starter.ingredients, ...starter.seasonings, ...starter.staples])

export function Starter({ recipes, names, onBack, onOpen }: Props) {
  const makeable = makeableWith(recipes, owned)
  const itemList = (ids: readonly ItemId[]) => (
    <ul className="starter-list">
      {ids.map(id => <li key={id}>{names.get(id)}</li>)}
    </ul>
  )

  return (
    <>
      <button type="button" className="button back" onClick={onBack}><span aria-hidden="true">←</span>一覧に戻る</button>
      <div className="page-heading">
        <h1 id="screen-title" tabIndex={-1}>まずそろえる</h1>
        <p className="lead">{`食材${starter.ingredients.length}つと調味料${starter.seasonings.length}つ、ご飯があれば、${makeable.length}品作れます。`}</p>
      </div>
      <section className="detail-section" aria-labelledby="starter-ingredients-title">
        <h2 id="starter-ingredients-title">食材</h2>
        {itemList(starter.ingredients)}
      </section>
      <section className="detail-section" aria-labelledby="starter-seasonings-title">
        <h2 id="starter-seasonings-title">調味料</h2>
        {itemList(starter.seasonings)}
      </section>
      <section className="detail-section" aria-labelledby="starter-staples-title">
        <h2 id="starter-staples-title">主食</h2>
        {itemList(starter.staples)}
      </section>
      <section className="saved-list" aria-labelledby="starter-recipes-title">
        <h2 id="starter-recipes-title">このそろえ方で作れる料理</h2>
        {makeable.length > 0 ? (
          <>
            <p className="time-note">調理時間は1人分の目安です。</p>
            <div className="recipe-list">
              {makeable.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} names={names} onOpen={onOpen} />)}
            </div>
          </>
        ) : <p className="empty">このそろえ方で作れる料理はまだありません。</p>}
      </section>
    </>
  )
}
