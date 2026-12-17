import type { ItemId, Recipe } from '../types'
import { RecipeCard } from './RecipeCard'

type Props = {
  recipes: readonly Recipe[]
  names: ReadonlyMap<ItemId, string>
  onBack: () => void
  onOpen: (recipe: Recipe) => void
}

export function Saved({ recipes, names, onBack, onOpen }: Props) {
  return (
    <>
      <button type="button" className="button back" onClick={onBack}><span aria-hidden="true">←</span>一覧に戻る</button>
      <div className="page-heading"><h1 id="screen-title" tabIndex={-1}>保存した料理</h1></div>
      <div className="saved-list">
        {recipes.length > 0 ? (
          <>
            <p className="time-note">調理時間は1人分の目安です。</p>
            <div className="recipe-list">
              {recipes.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} names={names} onOpen={onOpen} />)}
            </div>
          </>
        ) : <p className="empty">まだ保存した料理がありません。レシピの「保存する」から追加できます。</p>}
      </div>
    </>
  )
}
