import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { APP_NAME } from './brand'
import { catalog, itemNames, recipes } from './data'
import { savedRecipes, search } from './domain/search'
import { Choose } from './screens/Choose'
import { Detail } from './screens/Detail'
import { Saved } from './screens/Saved'
import { createPreferencesStore } from './storage/preferences'
import type { Recipe, RecipeId } from './types'
import './App.css'

type ListScreen = 'choose' | 'saved'

type Screen =
  | { name: ListScreen }
  | { name: 'detail'; recipe: Recipe }

type Entry = {
  hash: string
  from?: ListScreen
  scroll?: number
  focusId?: RecipeId | 'open-saved'
}

const byId = new Map<string, Recipe>(recipes.map(recipe => [recipe.id, recipe]))
const store = createPreferencesStore({
  getStorage: () => window.localStorage,
  ingredientIds: new Set(catalog.ingredients.map(ingredient => ingredient.id)),
  recipeIds: new Set(recipes.map(recipe => recipe.id)),
  windowEvents: window,
  documentEvents: document,
})

function readScreen(hash: string): Screen {
  if (hash === '#saved') return { name: 'saved' }
  if (hash.startsWith('#recipe/')) {
    try {
      const recipe = byId.get(decodeURIComponent(hash.slice('#recipe/'.length)))
      if (recipe) return { name: 'detail', recipe }
    } catch {
      // A malformed encoded ID uses the same fallback as an unknown ID.
    }
  }
  return { name: 'choose' }
}

function currentEntry(): Entry {
  const { hash } = window.location
  const entry = window.history.state as Entry | null
  return entry?.hash === hash ? entry : { hash }
}

function App() {
  const preferences = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [entry, setEntry] = useState(currentEntry)
  const screen = readScreen(entry.hash)

  useLayoutEffect(() => {
    const original = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'

    function syncLocation() {
      const next = currentEntry()
      setEntry(previous => previous.hash === next.hash && previous.scroll === next.scroll &&
        previous.focusId === next.focusId && previous.from === next.from ? previous : next)
    }

    window.addEventListener('popstate', syncLocation)
    window.addEventListener('hashchange', syncLocation)
    return () => {
      window.history.scrollRestoration = original
      window.removeEventListener('popstate', syncLocation)
      window.removeEventListener('hashchange', syncLocation)
    }
  }, [])

  useLayoutEffect(() => {
    if (readScreen(entry.hash).name === 'choose' && entry.hash && entry.hash !== '#choose') {
      window.history.replaceState({ hash: '#choose' }, '', '#choose')
      setEntry(currentEntry())
      return
    }
    const target = entry.focusId && document.getElementById(entry.focusId)
    const heading = document.getElementById('screen-title')
    const focus = target || heading
    focus?.focus({ preventScroll: true })
    window.scrollTo(0, entry.focusId && !target ? 0 : entry.scroll ?? 0)
  }, [entry])

  useLayoutEffect(() => {
    document.title = APP_NAME
  }, [])

  function navigate(hash: string, from?: ListScreen, focusId?: Entry['focusId']) {
    if (window.location.hash === hash) return
    window.history.replaceState({ ...currentEntry(), scroll: window.scrollY, focusId }, '')
    const next = { hash, from }
    window.history.pushState(next, '', hash)
    setEntry(next)
  }

  function openRecipe(recipe: Recipe) {
    if (screen.name !== 'detail') navigate(`#recipe/${encodeURIComponent(recipe.id)}`, screen.name, recipe.id)
  }

  function backFromDetail() {
    if (entry.from) window.history.back()
    else navigate('#choose')
  }

  function openSaved() {
    if (screen.name === 'detail' && entry.from === 'saved') window.history.back()
    else navigate('#saved', screen.name === 'choose' ? 'choose' : undefined, 'open-saved')
  }

  function backFromSaved() {
    if (entry.from === 'choose') window.history.back()
    else navigate('#choose')
  }

  return (
    <>
      <header className="top">
        <div className="shell bar">
          <div className="brand"><span className="brand-mark" aria-hidden="true" />{APP_NAME}</div>
          <button type="button" className="button" id="open-saved" onClick={openSaved} aria-current={screen.name === 'saved' ? 'page' : undefined}>
            <span className="bookmark" aria-hidden="true" />保存した料理<span className="count">{preferences.saved.size}</span>
          </button>
        </div>
      </header>
      <main className="shell">
        {preferences.storageUnavailable && (
          <p className="notice storage-notice" role="status">この端末に保存できません。変更はこのタブを閉じると失われます。</p>
        )}
        {screen.name === 'choose' && (
          <Choose
            catalog={catalog} names={itemNames} preferences={preferences}
            results={search(recipes, preferences.selected, preferences.category)}
            onFilter={store.setCategory} onSelect={store.setSelected} onClear={store.clearSelected} onOpen={openRecipe}
          />
        )}
        {screen.name === 'saved' && (
          <Saved recipes={savedRecipes(recipes, preferences.saved)} names={itemNames} onBack={backFromSaved} onOpen={openRecipe} />
        )}
        {screen.name === 'detail' && (
          <Detail
            key={screen.recipe.id} recipe={screen.recipe} catalog={catalog} names={itemNames}
            servings={preferences.servings} saved={preferences.saved.has(screen.recipe.id)} backToSaved={entry.from === 'saved'}
            onBack={backFromDetail} onSave={saved => store.setSaved(screen.recipe.id, saved)} onServings={store.setServings}
          />
        )}
      </main>
      <footer className="shell">
        <nav aria-label="運営情報">
          <a href="./privacy.html">プライバシーポリシー</a>
          <a href="./operator.html">運営者情報</a>
          <a href="./contact.html">お問い合わせ</a>
        </nav>
      </footer>
    </>
  )
}

export default App
