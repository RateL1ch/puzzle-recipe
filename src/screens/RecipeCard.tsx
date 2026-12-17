import type { ItemId, Recipe } from '../types'

type Props = {
  recipe: Recipe
  names: ReadonlyMap<ItemId, string>
  missingName?: string
  onOpen: (recipe: Recipe) => void
}

export function RecipeCard({ recipe, names, missingName, onOpen }: Props) {
  const seasonings = recipe.lines
    .filter(line => line.id.startsWith('s:'))
    .map(line => names.get(line.id))

  return (
    <button type="button" className="recipe-link" id={recipe.id} onClick={() => onOpen(recipe)}>
      <span>
        <span className="recipe-name">{recipe.name}</span>
        <span className="recipe-meta">
          {missingName && <em>{missingName}があれば</em>}
        </span>
        {seasonings.length > 0 && <span className="seasonings">調味料　{seasonings.join('・')}</span>}
      </span>
      <span className="time">{recipe.minutes}分<span className="sr-only">（1人分の目安）</span></span>
      <span className="chevron" aria-hidden="true" />
    </button>
  )
}
