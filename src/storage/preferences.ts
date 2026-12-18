import type { Filter, IngredientId, Preferences, RecipeId, SeasoningId, Servings, StapleId } from '../types'

type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Events = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
type AbsentId = StapleId | SeasoningId
type StoreOptions = Readonly<{
  getStorage: () => StorageAccess
  ingredientIds: ReadonlySet<IngredientId>
  absentIds: ReadonlySet<AbsentId>
  recipeIds: ReadonlySet<RecipeId>
  windowEvents?: Events
  documentEvents?: Events & { readonly visibilityState: string }
}>

export type PreferencesSnapshot = Preferences & Readonly<{ storageUnavailable: boolean }>

const prefix = 'puzzle-recipe:v1:'
const servingsKey = `${prefix}servings`
const categoryKey = `${prefix}category`

function selectedKey(id: IngredientId): string {
  return `${prefix}selected:${id}`
}

// Only the "not at home" side is stored, so items added later count as available.
function absentKey(id: AbsentId): string {
  return `${prefix}absent:${id}`
}

function savedKey(id: RecipeId): string {
  return `${prefix}saved:${id}`
}

function favoriteKey(id: IngredientId): string {
  return `${prefix}favorite:${id}`
}

function readServings(value: string | undefined): Servings {
  if (value === '2') return 2
  if (value === '3') return 3
  if (value === '4') return 4
  return 1
}

function readCategory(value: string | undefined): Filter {
  if (value === 'rice' || value === 'bread' || value === 'udon' || value === 'pasta' || value === 'yakisoba' || value === 'hotpot') return value
  return 'all'
}

export function createPreferencesStore({
  getStorage, ingredientIds, absentIds, recipeIds, windowEvents, documentEvents,
}: StoreOptions) {
  const keys = new Set([
    ...Array.from(ingredientIds, selectedKey),
    ...Array.from(absentIds, absentKey),
    ...Array.from(recipeIds, savedKey),
    ...Array.from(ingredientIds, favoriteKey),
    servingsKey,
    categoryKey,
  ])
  const values = new Map<string, string>()
  const readErrors = new Set<string>()
  const pendingWrites = new Set<string>()
  const listeners = new Set<() => void>()
  let area: StorageAccess | undefined
  let dirty = false
  let snapshot = buildSnapshot()

  function buildSnapshot(): PreferencesSnapshot {
    return {
      selected: new Set([...ingredientIds].filter(id => values.get(selectedKey(id)) === '1')),
      absent: new Set([...absentIds].filter(id => values.get(absentKey(id)) === '1')),
      saved: new Set([...recipeIds].filter(id => values.get(savedKey(id)) === '1')),
      favorites: new Set([...ingredientIds].filter(id => values.get(favoriteKey(id)) === '1')),
      servings: readServings(values.get(servingsKey)),
      category: readCategory(values.get(categoryKey)),
      storageUnavailable: readErrors.size > 0 || pendingWrites.size > 0,
    }
  }

  function updateValue(key: string, value: string | null) {
    if (value === null) {
      if (values.delete(key)) dirty = true
    } else if (values.get(key) !== value) {
      values.set(key, value)
      dirty = true
    }
  }

  function publish() {
    const unavailable = readErrors.size > 0 || pendingWrites.size > 0
    if (!dirty && snapshot.storageUnavailable === unavailable) return
    snapshot = buildSnapshot()
    dirty = false
    for (const listener of listeners) listener()
  }

  function refresh(targets: Iterable<string>) {
    let storage: StorageAccess
    try {
      storage = area = getStorage()
    } catch {
      for (const key of targets) readErrors.add(key)
      publish()
      return
    }

    for (const key of targets) {
      // Preserve the local intent after failed writes until an explicit write succeeds.
      if (pendingWrites.has(key)) continue
      try {
        updateValue(key, storage.getItem(key))
        readErrors.delete(key)
      } catch {
        readErrors.add(key)
      }
    }
    publish()
  }

  function write(key: string, value: string | null) {
    updateValue(key, value)
    try {
      const storage = area = getStorage()
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
      pendingWrites.delete(key)
      readErrors.delete(key)
    } catch {
      pendingWrites.add(key)
    }
  }

  function refreshAll() {
    refresh(keys)
  }

  function onStorage(event: Event) {
    const { key, storageArea } = event as StorageEvent
    if (area && storageArea && storageArea !== area) return
    if (key === null) refreshAll()
    else if (keys.has(key)) refresh([key])
  }

  function onVisibilityChange() {
    if (documentEvents?.visibilityState === 'visible') refreshAll()
  }

  function subscribe(listener: () => void): () => void {
    const first = listeners.size === 0
    listeners.add(listener)
    if (first) {
      windowEvents?.addEventListener('storage', onStorage)
      windowEvents?.addEventListener('pageshow', refreshAll)
      documentEvents?.addEventListener('visibilitychange', onVisibilityChange)
      refreshAll()
    }

    return () => {
      if (!listeners.delete(listener) || listeners.size > 0) return
      windowEvents?.removeEventListener('storage', onStorage)
      windowEvents?.removeEventListener('pageshow', refreshAll)
      documentEvents?.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }

  refreshAll()

  return {
    getSnapshot: () => snapshot,
    subscribe,
    setSelected(id: IngredientId, selected: boolean) {
      if (!ingredientIds.has(id)) return
      write(selectedKey(id), selected ? '1' : null)
      publish()
    },
    setAbsent(id: AbsentId, absent: boolean) {
      if (!absentIds.has(id)) return
      write(absentKey(id), absent ? '1' : null)
      publish()
    },
    setSaved(id: RecipeId, saved: boolean) {
      if (!recipeIds.has(id)) return
      write(savedKey(id), saved ? '1' : null)
      publish()
    },
    setFavorite(id: IngredientId, favorite: boolean) {
      if (!ingredientIds.has(id)) return
      write(favoriteKey(id), favorite ? '1' : null)
      publish()
    },
    setServings(servings: Servings) {
      write(servingsKey, String(servings))
      publish()
    },
    setCategory(category: Filter) {
      write(categoryKey, category)
      publish()
    },
    clearSelected() {
      for (const id of snapshot.selected) write(selectedKey(id), null)
      publish()
    },
  }
}
