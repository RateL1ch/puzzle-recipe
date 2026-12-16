import type { Filter, IngredientId, ItemId, Recipe, RecipeId } from '../types'

type Almost = Readonly<{ recipe: Recipe, missingId: IngredientId }>
export type SearchResult = 'emptySelection' | Readonly<{
  ready: readonly Recipe[]
  almost: readonly Almost[]
}>

function byMinutes(a: Recipe, b: Recipe): number {
  return a.minutes - b.minutes
}

function isIngredient(id: ItemId): id is IngredientId {
  return id.startsWith('i:')
}

export function search(
  recipes: readonly Recipe[],
  selected: ReadonlySet<IngredientId>,
  category: Filter,
): SearchResult {
  if (selected.size === 0) return 'emptySelection'

  const ready: Recipe[] = []
  const almost: Almost[] = []
  for (const recipe of recipes) {
    if (category !== 'all' && recipe.category !== category) continue

    const missing = new Set<IngredientId>()
    for (const { id } of recipe.lines) {
      if (isIngredient(id) && !selected.has(id)) missing.add(id)
    }

    if (missing.size === 0) ready.push(recipe)
    if (missing.size === 1) {
      const [missingId] = missing
      almost.push({ recipe, missingId })
    }
  }

  return { ready: ready.sort(byMinutes), almost: almost.sort((a, b) => byMinutes(a.recipe, b.recipe)) }
}

export function savedRecipes(recipes: readonly Recipe[], saved: ReadonlySet<RecipeId>): readonly Recipe[] {
  return recipes.filter(recipe => saved.has(recipe.id)).sort(byMinutes)
}
