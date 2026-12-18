import { describe, expect, it, vi } from 'vitest'
import type { IngredientId, RecipeId, SeasoningId, StapleId } from '../types'
import { createPreferencesStore } from './preferences'

const egg = 'puzzle-recipe:v1:selected:i:egg'
const tofu = 'puzzle-recipe:v1:selected:i:tofu'
const first = 'puzzle-recipe:v1:saved:r:first'
const second = 'puzzle-recipe:v1:saved:r:second'
const servings = 'puzzle-recipe:v1:servings'
const category = 'puzzle-recipe:v1:category'
const rice = 'puzzle-recipe:v1:absent:b:rice'
const salt = 'puzzle-recipe:v1:absent:s:salt'
const ingredientIds = new Set<IngredientId>(['i:egg', 'i:tofu'])
const absentIds = new Set<StapleId | SeasoningId>(['b:rice', 's:salt'])
const recipeIds = new Set<RecipeId>(['r:first', 'r:second'])

function fixture(values = new Map<string, string>()) {
  const storage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value) }),
    removeItem: vi.fn((key: string) => { values.delete(key) }),
  }
  const getStorage = vi.fn(() => storage)

  function open() {
    const windowEvents = new EventTarget()
    const documentEvents = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    const store = createPreferencesStore({ getStorage, ingredientIds, absentIds, recipeIds, windowEvents, documentEvents })
    const changed = vi.fn()
    const unsubscribe = store.subscribe(changed)
    return {
      ...store, changed, unsubscribe, windowEvents, documentEvents,
      notify(key: string | null, newValue: string | null = null, storageArea = storage) {
        windowEvents.dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea }))
      },
    }
  }

  return { values, storage, getStorage, open }
}

describe('preferences', () => {
  it('R-02/R-08/R-09/R-11 restores each preference on reopening', () => {
    const { open, values } = fixture()
    const a = open()
    a.setSelected('i:egg', true)
    a.setAbsent('s:salt', true)
    a.setSaved('r:first', true)
    a.setServings(4)
    a.setCategory('udon')
    expect(values).toEqual(new Map([[egg, '1'], [salt, '1'], [first, '1'], [servings, '4'], [category, 'udon']]))
    const b = open()
    expect(b.getSnapshot()).toEqual({
      selected: new Set(['i:egg']), absent: new Set(['s:salt']), saved: new Set(['r:first']), favorites: new Set(),
      servings: 4, category: 'udon', storageUnavailable: false,
    })
    a.setSelected('i:egg', false)
    a.setAbsent('s:salt', false)
    a.setSaved('r:first', false)
    expect(open().getSnapshot()).toMatchObject({ selected: new Set(), absent: new Set(), saved: new Set(), servings: 4 })
  })

  it('stores only the "not at home" side of staples and seasonings, so an item absent from the store is available', () => {
    const { open, values } = fixture()
    const tab = open()
    tab.setAbsent('b:rice', false)
    expect(values.has(rice)).toBe(false)
    tab.setAbsent('b:rice', true)
    expect(values.get(rice)).toBe('1')
    tab.setAbsent('b:rice', false)
    expect(values.has(rice)).toBe(false)
  })

  it('defaults malformed and missing values, reads only known v1 keys, and leaves storage alone', () => {
    const { open, storage } = fixture(new Map([
      [egg, 'true'], [first, '{"saved":true}'], [servings, ' 2'], [category, 'noodles'],
      [rice, '0'], [salt, 'yes'],
      ['puzzle-recipe:v1:selected:i:unknown', '1'], ['puzzle-recipe:v1:saved:r:unknown', '1'],
      ['puzzle-recipe:v1:absent:s:newer-seasoning', '1'],
      ['puzzle-recipe:v2:selected:i:tofu', '1'], ['selected', '["i:tofu"]'],
    ]))
    const tab = open()
    expect(tab.getSnapshot()).toEqual({
      selected: new Set(), absent: new Set(), saved: new Set(), favorites: new Set(), servings: 1, category: 'all', storageUnavailable: false,
    })
    expect(new Set(storage.getItem.mock.calls.map(([key]) => key)))
      .toEqual(new Set([egg, tofu, first, second, servings, category, rice, salt,
        'puzzle-recipe:v1:favorite:i:egg', 'puzzle-recipe:v1:favorite:i:tofu']))
    tab.setSelected('i:unknown' as IngredientId, true)
    tab.setSaved('r:unknown', true)
    tab.setAbsent('s:unknown' as SeasoningId, true)
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.removeItem).not.toHaveBeenCalled()
  })

  it('R-09 preserves concurrent saves and uses the current value when notifications arrive late', () => {
    const { open, values, storage } = fixture()
    const a = open()
    const b = open()
    a.setSaved('r:first', true)
    b.setSaved('r:second', true)
    b.setServings(3)
    b.setSaved('r:first', true)
    expect(values.get(first)).toBe('1')
    a.notify(null)
    b.notify(null)
    for (const tab of [a, b]) {
      expect(tab.getSnapshot()).toMatchObject({ saved: new Set(['r:first', 'r:second']), servings: 3 })
    }
    a.setSaved('r:first', false)
    b.setSelected('i:egg', true)
    const writes = storage.setItem.mock.calls.length
    b.notify(first, '1')
    expect(b.getSnapshot()).toMatchObject({ saved: new Set(['r:second']), selected: new Set(['i:egg']) })
    expect(values.has(first)).toBe(false)
    expect(storage.setItem).toHaveBeenCalledTimes(writes)
    expect(storage.removeItem).toHaveBeenCalledExactlyOnceWith(first)
  })

  it('clears only selections known to the active tab', () => {
    const { open, values } = fixture()
    const a = open()
    const b = open()
    a.setSelected('i:egg', true)
    b.setSelected('i:tofu', true)
    b.setSaved('r:first', true)
    a.clearSelected()
    expect(a.getSnapshot().selected.size).toBe(0)
    expect(values).toEqual(new Map([[tofu, '1'], [first, '1']]))
  })

  it('resyncs on pageshow and on becoming visible, and releases event subscriptions', () => {
    const { open, values } = fixture()
    const tab = open()
    values.set(category, 'hotpot')
    tab.notify(category, 'hotpot', fixture().storage)
    expect(tab.getSnapshot().category).toBe('all')
    tab.windowEvents.dispatchEvent(new Event('pageshow'))
    expect(tab.getSnapshot().category).toBe('hotpot')
    values.set(category, 'rice')
    tab.documentEvents.visibilityState = 'hidden'
    tab.documentEvents.dispatchEvent(new Event('visibilitychange'))
    expect(tab.getSnapshot().category).toBe('hotpot')
    tab.documentEvents.visibilityState = 'visible'
    tab.documentEvents.dispatchEvent(new Event('visibilitychange'))
    expect(tab.getSnapshot().category).toBe('rice')
    tab.unsubscribe()
    tab.changed.mockClear()
    values.set(category, 'yakisoba')
    tab.notify(category)
    tab.windowEvents.dispatchEvent(new Event('pageshow'))
    tab.documentEvents.dispatchEvent(new Event('visibilitychange'))
    expect(tab.getSnapshot().category).toBe('rice')
    expect(tab.changed).not.toHaveBeenCalled()
  })

  it('handles storage access and read failures and recovers on resync', () => {
    const { open, values, getStorage, storage } = fixture(new Map([[egg, '1']]))
    getStorage.mockImplementationOnce(() => { throw new Error('blocked') })
    const tab = createPreferencesStore({ getStorage, ingredientIds, absentIds, recipeIds })
    expect(tab.getSnapshot()).toMatchObject({ selected: new Set(), storageUnavailable: true })
    const active = open()
    values.delete(egg)
    storage.getItem.mockImplementationOnce(() => { throw new Error('blocked') })
    active.notify(egg)
    expect(active.getSnapshot()).toMatchObject({ selected: new Set(['i:egg']), storageUnavailable: true })
    active.notify(egg)
    expect(active.getSnapshot()).toMatchObject({ selected: new Set(), storageUnavailable: false })
  })

  it('keeps failed writes and removals in memory through sync until the same key succeeds', () => {
    const { open, getStorage, storage, values } = fixture(new Map([[egg, '1']]))
    const tab = open()
    getStorage.mockImplementationOnce(() => { throw new Error('blocked') })
    tab.setSaved('r:first', true)
    storage.removeItem.mockImplementationOnce(() => { throw new Error('blocked') })
    tab.setSelected('i:egg', false)
    storage.setItem.mockImplementationOnce(() => { throw new Error('quota') })
    tab.setServings(4)
    expect(tab.changed).toHaveBeenCalledTimes(3)
    expect(open().getSnapshot()).toMatchObject({ selected: new Set(['i:egg']), saved: new Set(), servings: 1 })
    values.set(second, '1')
    tab.notify(second)
    tab.notify(null)
    expect(tab.getSnapshot()).toMatchObject({
      selected: new Set(), saved: new Set(['r:first', 'r:second']), servings: 4, storageUnavailable: true,
    })
    tab.setSaved('r:first', true)
    tab.setSelected('i:egg', false)
    expect(tab.getSnapshot().storageUnavailable).toBe(true)
    tab.setServings(4)
    expect(tab.getSnapshot().storageUnavailable).toBe(false)
    expect(values).toEqual(new Map([[second, '1'], [first, '1'], [servings, '4']]))
  })
})
