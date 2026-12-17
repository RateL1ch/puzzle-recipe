import { AdSlot } from '../ads/AdSlot'
import { introduction } from '../brand'
import type { SearchResult } from '../domain/search'
import type { Catalog, Filter, ItemId, Preferences, Recipe } from '../types'
import { RecipeCard } from './RecipeCard'

const filters = [
  ['all', 'すべて'], ['rice', 'ご飯'], ['bread', 'パン'], ['udon', 'うどん'], ['pasta', 'パスタ'], ['yakisoba', '焼きそば'], ['hotpot', '鍋'],
] as const satisfies readonly (readonly [Filter, string])[]

type Props = {
  catalog: Catalog
  names: ReadonlyMap<ItemId, string>
  preferences: Preferences
  results: SearchResult
  onFilter: (category: Filter) => void
  onOpenPantry: () => void
  onOpen: (recipe: Recipe) => void
}

export function Choose({ catalog, names, preferences, results, onFilter, onOpenPantry, onOpen }: Props) {
  const { ingredients } = catalog
  const { category, selected, absent } = preferences
  const stock = absent.size === 0 ? '主食と調味料はすべてあり' : `主食と調味料のうち${absent.size}品が無し`

  return (
    <>
      <div className="hero">
        <div>
          <h1 id="screen-title" tabIndex={-1}>今日、何つくる？</h1>
          <p>{introduction(ingredients.length)}</p>
          <p>水は家にあるものとして探します。主食と調味料は「食材を変える」で外せます。</p>
        </div>
        <div className="plate" aria-hidden="true">
          <i className="leaf-a" /><i className="leaf-b" /><i className="leaf-c" />
          <i className="egg-art" /><i className="carrot-art" />
        </div>
      </div>
      <section className="pantry-summary" aria-labelledby="pantry-title">
        <div>
          <h2 id="pantry-title">家にあるもの</h2>
          <p>食材 {selected.size}品を選択中・{stock}</p>
        </div>
        <button type="button" className="button" onClick={onOpenPantry}>食材を変える</button>
      </section>
      <div className="picker">
        <div className="categories" role="group" aria-label="料理の分類">
          {filters.map(([id, label]) => (
            <button type="button" className="chip" key={id} aria-pressed={category === id} onClick={() => onFilter(id)}>
              {category === id && <span aria-hidden="true">✓</span>}{label}
            </button>
          ))}
        </div>
      </div>
      <div className="sr-only" role="status">
        {results !== 'emptySelection' && `作れる ${results.ready.length}品、あと1つ ${results.almost.length}品`}
      </div>
      <div className="results">
        {results === 'emptySelection' ? (
          <div className="empty">
            <p>食材を選ぶと、作れる料理がここに出ます。</p>
            <button type="button" className="button" onClick={onOpenPantry}>食材を選ぶ</button>
          </div>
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
