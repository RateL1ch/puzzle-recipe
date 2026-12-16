import { AdSlot } from '../ads/AdSlot'
import { introduction } from '../brand'
import type { SearchResult } from '../domain/search'
import type { Catalog, Filter, Group, IngredientId, ItemId, Preferences, Recipe } from '../types'
import { RecipeCard } from './RecipeCard'

const filters = [
  ['all', 'すべて'], ['rice', 'ご飯'], ['noodles', '麺'], ['hotpot', '鍋'],
] as const satisfies readonly (readonly [Filter, string])[]

const groups = [
  ['meat', '肉'], ['vegetable', '野菜'], ['mushroom', 'きのこ'], ['eggTofu', '卵と豆腐'],
] as const satisfies readonly (readonly [Group, string])[]

type Props = {
  catalog: Catalog
  names: ReadonlyMap<ItemId, string>
  preferences: Preferences
  results: SearchResult
  onFilter: (category: Filter) => void
  onSelect: (id: IngredientId, selected: boolean) => void
  onClear: () => void
  onOpen: (recipe: Recipe) => void
}

export function Choose({ catalog, names, preferences, results, onFilter, onSelect, onClear, onOpen }: Props) {
  const { ingredients } = catalog
  const { category, selected } = preferences

  return (
    <>
      <div className="hero">
        <div>
          <h1 id="screen-title" tabIndex={-1}>今日、何つくる？</h1>
          <p>{introduction(ingredients.length)}</p>
          <p>主食・調味料・水は家にあるものとして探します。</p>
        </div>
        <div className="plate" aria-hidden="true">
          <i className="leaf-a" /><i className="leaf-b" /><i className="leaf-c" />
          <i className="egg-art" /><i className="carrot-art" />
        </div>
      </div>
      <section className="picker" aria-labelledby="picker-title">
        <div className="categories" role="group" aria-label="料理の分類">
          {filters.map(([id, label]) => (
            <button type="button" className="chip" key={id} aria-pressed={category === id} onClick={() => onFilter(id)}>
              {category === id && <span aria-hidden="true">✓</span>}{label}
            </button>
          ))}
        </div>
        <div className="section-head">
          <div>
            <h2 id="picker-title">家にある食材</h2>
            <span className="selected-count">{selected.size} / {ingredients.length} 選択</span>
          </div>
          <button type="button" className="clear" disabled={selected.size === 0} onClick={onClear}>選択をクリア</button>
        </div>
        {groups.map(([group, label]) => (
          <section className="ingredient-group" key={group} aria-labelledby={`group-${group}`}>
            <h3 id={`group-${group}`}>{label}</h3>
            <div className="chips">
              {ingredients.filter(ingredient => ingredient.group === group).map(({ id, name }) => (
                <button
                  type="button"
                  className="chip"
                  data-group={group}
                  key={id}
                  aria-pressed={selected.has(id)}
                  onClick={() => onSelect(id, !selected.has(id))}
                >
                  <span className="ingredient-dot" aria-hidden="true" />{name}
                </button>
              ))}
            </div>
          </section>
        ))}
      </section>
      <div className="sr-only" role="status">
        {results !== 'emptySelection' && `作れる ${results.ready.length}品、あと1つ ${results.almost.length}品`}
      </div>
      <div className="results">
        {results === 'emptySelection' ? (
          <p className="empty">食材をタップすると、作れる料理がここに出ます。</p>
        ) : (
          <>
            <p className="time-note">調理時間は1人分の目安です。</p>
            <section className="result-group" aria-labelledby="ready-title">
              <div className="result-head"><h2 id="ready-title">作れる</h2><span className="count">{results.ready.length}品</span></div>
              {results.ready.length > 0 ? (
                <div className="recipe-list">
                  {results.ready.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} names={names} onOpen={onOpen} />)}
                </div>
              ) : <p className="empty">該当する料理はありません。食材を追加するか、分類を変えてみてください。</p>}
            </section>
            <section className="result-group missing" aria-labelledby="almost-title">
              <div className="result-head"><h2 id="almost-title">あと1つ</h2><span className="count">{results.almost.length}品</span></div>
              {results.almost.length > 0 ? (
                <div className="recipe-list">
                  {results.almost.map(({ recipe, missingId }) => (
                    <RecipeCard key={recipe.id} recipe={recipe} names={names} missingName={names.get(missingId)} onOpen={onOpen} />
                  ))}
                </div>
              ) : <p className="empty">該当する料理はありません。食材の選択や分類を変えてみてください。</p>}
            </section>
          </>
        )}
      </div>
      {results !== 'emptySelection' && (results.ready.length > 0 || results.almost.length > 0) && <AdSlot placement="results" />}
    </>
  )
}
