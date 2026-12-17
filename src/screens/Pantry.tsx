import type { Catalog, Group, IngredientId, Preferences, SeasoningId, StapleId } from '../types'

const groups = [
  ['meat', '肉'], ['vegetable', '野菜'], ['mushroom', 'きのこ'], ['eggTofu', '卵と豆腐'],
  ['processed', '加工品・缶詰'], ['frozen', '冷凍'],
] as const satisfies readonly (readonly [Group, string])[]

type Props = {
  catalog: Catalog
  preferences: Preferences
  onBack: () => void
  onSelect: (id: IngredientId, selected: boolean) => void
  onClear: () => void
  onAbsent: (id: StapleId | SeasoningId, absent: boolean) => void
}

export function Pantry({ catalog, preferences, onBack, onSelect, onClear, onAbsent }: Props) {
  const { ingredients, staples, seasonings } = catalog
  const { selected, absent } = preferences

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
