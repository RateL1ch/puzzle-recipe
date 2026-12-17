import type { Filter, IngredientId, ItemId, Recipe, RecipeId, SeasoningId, StapleId } from '../types'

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

function isStapleOrSeasoning(id: ItemId): id is StapleId | SeasoningId {
  return id.startsWith('b:') || id.startsWith('s:')
}

export function search(
  recipes: readonly Recipe[],
  selected: ReadonlySet<IngredientId>,
  category: Filter,
  absent: ReadonlySet<StapleId | SeasoningId>,
): SearchResult {
  if (selected.size === 0) return 'emptySelection'

  const ready: Recipe[] = []
  const almost: Almost[] = []
  for (const recipe of recipes) {
    if (category !== 'all' && recipe.category !== category) continue
    // A recipe that needs a staple or seasoning the user does not have is left out of both groups.
    if (recipe.lines.some(({ id }) => isStapleOrSeasoning(id) && absent.has(id))) continue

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
