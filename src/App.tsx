import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { APP_NAME } from './brand'
import { catalog, itemNames, recipes } from './data'
import { savedRecipes, search } from './domain/search'
import { About } from './screens/About'
import { Choose } from './screens/Choose'
import { Detail } from './screens/Detail'
import { Menu, type MenuScreen } from './screens/Menu'
import { Pantry } from './screens/Pantry'
import { Saved } from './screens/Saved'
import { Starter } from './screens/Starter'
import { createPreferencesStore } from './storage/preferences'
import type { Recipe, RecipeId, SeasoningId, StapleId } from './types'
import './App.css'

type Screen =
  | { name: MenuScreen }
  | { name: 'detail'; recipe: Recipe }

type Entry = {
  hash: string
  from?: MenuScreen
  // True while the menu is open. The open menu is a history entry, so the device back action closes it.
  menu?: boolean
  scroll?: number
  focusId?: RecipeId
}

const wideQuery = '(min-width: 60rem)'
const byId = new Map<string, Recipe>(recipes.map(recipe => [recipe.id, recipe]))
const absentIds = new Set<StapleId | SeasoningId>([
  ...catalog.staples.map(staple => staple.id),
  ...catalog.seasonings.map(seasoning => seasoning.id),
])
const store = createPreferencesStore({
  getStorage: () => window.localStorage,
  ingredientIds: new Set(catalog.ingredients.map(ingredient => ingredient.id)),
  absentIds,
  recipeIds: new Set(recipes.map(recipe => recipe.id)),
  windowEvents: window,
  documentEvents: document,
})

function subscribeWide(listener: () => void) {
  const query = window.matchMedia(wideQuery)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

function isWide() {
  return window.matchMedia(wideQuery).matches
}

function readScreen(hash: string): Screen {
  if (hash === '#pantry') return { name: 'pantry' }
  if (hash === '#saved') return { name: 'saved' }
  if (hash === '#starter') return { name: 'starter' }
  if (hash === '#about') return { name: 'about' }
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
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false)
  const [entry, setEntry] = useState(currentEntry)
  const screen = readScreen(entry.hash)
  // On wide screens the menu is always visible beside the content, so it is never a modal.
  const menuOpen = entry.menu === true && !wide
  const activeScreen: MenuScreen = screen.name === 'detail' ? (entry.from ?? 'choose') : screen.name

  useLayoutEffect(() => {
    const original = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'

    function syncLocation() {
      const next = currentEntry()
      setEntry(previous => previous.hash === next.hash && previous.scroll === next.scroll &&
        previous.focusId === next.focusId && previous.from === next.from && previous.menu === next.menu ? previous : next)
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
    // Opening the menu must keep focus on the menu, so the screen heading is not moved.
    if (entry.menu) return
    const target = entry.focusId && document.getElementById(entry.focusId)
    const heading = document.getElementById('screen-title')
    const focus = target || heading
    focus?.focus({ preventScroll: true })
    window.scrollTo(0, entry.focusId && !target ? 0 : entry.scroll ?? 0)
  }, [entry])

  useLayoutEffect(() => {
    document.title = APP_NAME
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  function openMenu() {
    window.history.replaceState({ ...currentEntry(), scroll: window.scrollY }, '')
    window.history.pushState({ hash: window.location.hash, menu: true }, '')
    setEntry(currentEntry())
  }

  function closeMenu() {
    if (currentEntry().menu) window.history.back()
  }

  function navigate(hash: string, from?: MenuScreen, focusId?: RecipeId) {
    const current = currentEntry()
    const next: Entry = { hash, from }
    if (current.menu) {
      // The open menu's entry becomes the chosen screen, so back returns to the screen before the menu.
      window.history.replaceState(next, '', hash)
    } else {
      if (window.location.hash === hash) return
      window.history.replaceState({ ...current, scroll: window.scrollY, focusId }, '')
      window.history.pushState(next, '', hash)
    }
    setEntry(next)
  }

  function openRecipe(recipe: Recipe) {
    if (screen.name !== 'detail') navigate(`#recipe/${encodeURIComponent(recipe.id)}`, screen.name, recipe.id)
  }

  function backToList() {
    if (entry.from) window.history.back()
    else navigate('#choose')
  }

  return (
    <div className="frame">
      <Menu
        active={activeScreen} open={menuOpen} savedCount={preferences.saved.size}
        onSelect={hash => navigate(hash)}
      />
      {menuOpen && <div className="menu-backdrop" aria-hidden="true" onClick={closeMenu} />}
      <div className="content" inert={menuOpen}>
        <header className="top">
          <div className="shell bar">
            <button
              type="button"
              className="button menu-toggle"
              aria-controls="app-menu"
              aria-expanded={menuOpen}
              onClick={menuOpen ? closeMenu : openMenu}
            >
              <span aria-hidden="true">☰</span><span className="sr-only">メニュー</span>
            </button>
            <div className="brand"><span className="brand-mark" aria-hidden="true" />{APP_NAME}</div>
          </div>
        </header>
        <main className="shell">
          {preferences.storageUnavailable && (
            <p className="notice storage-notice" role="status">この端末に保存できません。変更はこのタブを閉じると失われます。</p>
          )}
          {screen.name === 'choose' && (
            <Choose
              catalog={catalog} names={itemNames} preferences={preferences}
              results={search(recipes, preferences.selected, preferences.category, preferences.absent)}
              onFilter={store.setCategory} onOpenPantry={() => navigate('#pantry', 'choose')} onOpen={openRecipe}
            />
          )}
          {screen.name === 'pantry' && (
            <Pantry
              catalog={catalog} preferences={preferences} onBack={backToList}
              onSelect={store.setSelected} onClear={store.clearSelected} onFavorite={store.setFavorite} onAbsent={store.setAbsent}
            />
          )}
          {screen.name === 'saved' && (
            <Saved recipes={savedRecipes(recipes, preferences.saved)} names={itemNames} onBack={backToList} onOpen={openRecipe} />
          )}
          {screen.name === 'starter' && (
            <Starter recipes={recipes} names={itemNames} onBack={backToList} onOpen={openRecipe} />
          )}
          {screen.name === 'about' && (
            <About onBack={backToList} onStarter={() => navigate('#starter', 'about')} />
          )}
          {screen.name === 'detail' && (
            <Detail
              key={screen.recipe.id} recipe={screen.recipe} catalog={catalog} names={itemNames}
              servings={preferences.servings} saved={preferences.saved.has(screen.recipe.id)} backToSaved={entry.from === 'saved'}
              onBack={backToList} onSave={saved => store.setSaved(screen.recipe.id, saved)} onServings={store.setServings}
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
      </div>
    </div>
  )
}

export default App
