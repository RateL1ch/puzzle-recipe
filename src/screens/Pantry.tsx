import { useState } from 'react'
import type { Catalog, Ingredient, Group, IngredientId, Preferences, SeasoningId, StapleId } from '../types'

const groups = [
  ['meat', '肉'], ['seafood', '魚介'], ['vegetable', '野菜'], ['mushroom', 'きのこ'], ['eggTofu', '卵と豆腐'],
  ['processed', '加工品・缶詰'], ['frozen', '冷凍'],
] as const satisfies readonly (readonly [Group, string])[]

type Props = {
  catalog: Catalog
  preferences: Preferences
  onBack: () => void
  onSelect: (id: IngredientId, selected: boolean) => void
  onClear: () => void
  onFavorite: (id: IngredientId, favorite: boolean) => void
  onAbsent: (id: StapleId | SeasoningId, absent: boolean) => void
}

export function Pantry({ catalog, preferences, onBack, onSelect, onClear, onFavorite, onAbsent }: Props) {
  const { ingredients, staples, seasonings } = catalog
  const { selected, absent, favorites } = preferences
  // 編集中は、食材を押すと選択ではなくお気に入りが切り替わる
  const [editing, setEditing] = useState(false)
  const favoriteItems = ingredients.filter(ingredient => favorites.has(ingredient.id))
  const chip = ({ id, name, group }: Ingredient) => (
    <button
      type="button"
      className="chip"
      data-group={group}
      key={id}
      aria-pressed={editing ? favorites.has(id) : selected.has(id)}
      onClick={() => editing ? onFavorite(id, !favorites.has(id)) : onSelect(id, !selected.has(id))}
    >
      {favorites.has(id)
        ? <><span aria-hidden="true">★</span><span className="sr-only">お気に入り </span></>
        : <span className="ingredient-dot" aria-hidden="true" />}
      {name}
    </button>
  )

  return (
    <>
      <button type="button" className="button back" onClick={onBack}><span aria-hidden="true">←</span>一覧に戻る</button>
      <div className="page-heading">
        <h1 id="screen-title" tabIndex={-1}>食材を選ぶ</h1>
        <p>家にあるものを選ぶと、料理一覧に反映されます。</p>
      </div>
      <section className="picker" aria-labelledby="ingredients-title">
        <div className="section-head">
          <div>
            <h2 id="ingredients-title">食材</h2>
            <span className="selected-count">{selected.size} / {ingredients.length} 選択</span>
          </div>
          <button type="button" className="clear" disabled={selected.size === 0} onClick={onClear}>選択をクリア</button>
        </div>
        <button type="button" className="button favorite-edit" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          {editing ? 'お気に入りの編集を終える' : 'お気に入りを編集'}
        </button>
        {editing && <p className="notice" role="status">食材を押すと、お気に入り（★）に追加・解除します。</p>}
        <section className="ingredient-group" aria-labelledby="favorites-title">
          <h3 id="favorites-title">お気に入り</h3>
          {favoriteItems.length > 0
            ? <div className="chips">{favoriteItems.map(chip)}</div>
            : <p className="time-note">よく使う食材を登録すると、ここにすぐ出ます。</p>}
        </section>
        {groups.map(([group, label]) => {
          const items = ingredients.filter(ingredient => ingredient.group === group)
          return (
            <details className="ingredient-group" key={group}>
              <summary>{label}<span className="group-count">{items.filter(item => selected.has(item.id)).length} / {items.length} 選択</span></summary>
              <div className="chips">{items.map(chip)}</div>
            </details>
          )
        })}
      </section>
      <section className="picker" aria-labelledby="staples-title">
        <h2 id="staples-title">主食</h2>
        <p className="time-note">緑は家にあり、白は無いものとして扱います。無いものを使う料理は一覧から外れます。</p>
        <div className="chips">
          {staples.map(({ id, name }) => (
            <button type="button" className="chip" key={id} aria-pressed={!absent.has(id)} onClick={() => onAbsent(id, !absent.has(id))}>
              {!absent.has(id) && <span aria-hidden="true">✓</span>}{name}
            </button>
          ))}
        </div>
      </section>
      <section className="picker" aria-labelledby="seasonings-title">
        <h2 id="seasonings-title">調味料</h2>
        <p className="time-note">緑は家にあり、白は無いものとして扱います。</p>
        <div className="chips">
          {seasonings.map(({ id, name }) => (
            <button type="button" className="chip" key={id} aria-pressed={!absent.has(id)} onClick={() => onAbsent(id, !absent.has(id))}>
              {!absent.has(id) && <span aria-hidden="true">✓</span>}{name}
            </button>
          ))}
        </div>
      </section>
    </>
  )
}
