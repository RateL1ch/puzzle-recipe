import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdSlot } from './AdSlot'
import { adSettings } from './config'
import { requestAd } from './loader'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('renders no ad markup at either placement with empty settings', () => {
  expect(renderToStaticMarkup(<AdSlot placement="results" />)).toBe('')
  expect(renderToStaticMarkup(<AdSlot placement="recipe" />)).toBe('')
  const enabled = adSettings.enabled
  adSettings.enabled = true
  try {
    expect(renderToStaticMarkup(<AdSlot placement="results" />)).toBe('')
    expect(renderToStaticMarkup(<AdSlot placement="recipe" />)).toBe('')
  } finally {
    adSettings.enabled = enabled
  }
})

describe('ad script loading', () => {
  it.each(['load', 'error', 'timeout'])('settles once on %s without a real script request', async outcome => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.stubGlobal('window', { setTimeout, clearTimeout })
    const script = { onload: null, onerror: null, remove: vi.fn() } as {
      onload: (() => void) | null
      onerror: (() => void) | null
      remove: () => void
    }
    const append = vi.fn()
    vi.stubGlobal('document', { createElement: () => script, head: { append } })
    const { loadAdScript } = await import('./loader')

    const loading = loadAdScript('test-client')
    expect(loadAdScript('test-client')).toBe(loading)
    expect(append).toHaveBeenCalledTimes(1)

    if (outcome === 'load') script.onload?.()
    if (outcome === 'error') script.onerror?.()
    vi.advanceTimersByTime(10_000)
    expect(await loading).toBe(outcome === 'load')
    expect(script.onload).toBeNull()
    expect(script.onerror).toBeNull()
    expect(script.remove).toHaveBeenCalledTimes(outcome === 'load' ? 0 : 1)
  })
})

function fakeAdUnit() {
  vi.useFakeTimers()
  const push = vi.fn()
  vi.stubGlobal('window', { setTimeout, clearTimeout, adsbygoogle: { push } })

  const callbacks: (() => void)[] = []
  const disconnect = vi.fn()
  class Observer {
    constructor(callback: () => void) {
      callbacks.push(callback)
    }
    observe = vi.fn()
    disconnect = disconnect
  }
  vi.stubGlobal('MutationObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)

  const bounds = { width: 300, height: 0 }
  const dataset: DOMStringMap = {}
  const element = { dataset, getBoundingClientRect: () => bounds } as HTMLElement
  const filled = vi.fn()
  const unavailable = vi.fn()
  return { callbacks, disconnect, bounds, dataset, element, filled, unavailable, push }
}

describe('manual ad request', () => {
  it.each(['unfilled', 'unfill-optimized'])('closes on %s and ignores later callbacks', state => {
    const ad = fakeAdUnit()
    requestAd(ad.element, ad.filled, ad.unavailable)
    expect(ad.push).toHaveBeenCalledTimes(1)
    ad.dataset.adStatus = state
    ad.callbacks[0]()
    expect(ad.unavailable).toHaveBeenCalledTimes(1)
    expect(ad.disconnect).toHaveBeenCalledTimes(2)

    ad.dataset.adStatus = 'filled'
    ad.bounds.height = 100
    ad.callbacks[0]()
    vi.advanceTimersByTime(10_000)
    expect(ad.filled).not.toHaveBeenCalled()
    expect(ad.unavailable).toHaveBeenCalledTimes(1)
  })

  it('keeps a filled unit past the timeout and closes if its size goes to zero', () => {
    const ad = fakeAdUnit()
    requestAd(ad.element, ad.filled, ad.unavailable)
    ad.dataset.adStatus = 'filled'
    ad.bounds.height = 100
    ad.callbacks[0]()
    vi.advanceTimersByTime(10_000)
    expect(ad.filled).toHaveBeenCalledTimes(1)
    expect(ad.unavailable).not.toHaveBeenCalled()

    ad.bounds.height = 0
    ad.callbacks[1]()
    expect(ad.unavailable).toHaveBeenCalledTimes(1)
  })

  it('closes after 10 seconds without an ad response', () => {
    const ad = fakeAdUnit()
    requestAd(ad.element, ad.filled, ad.unavailable)
    vi.advanceTimersByTime(9_999)
    expect(ad.unavailable).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(ad.unavailable).toHaveBeenCalledTimes(1)
  })

  it('closes if the request throws', () => {
    const ad = fakeAdUnit()
    ad.push.mockImplementation(() => { throw new Error('blocked') })
    requestAd(ad.element, ad.filled, ad.unavailable)
    expect(ad.unavailable).toHaveBeenCalledTimes(1)
  })

  it('ignores callbacks and the timeout after leaving the screen', () => {
    const ad = fakeAdUnit()
    const stop = requestAd(ad.element, ad.filled, ad.unavailable)
    stop()
    ad.dataset.adStatus = 'filled'
    ad.bounds.height = 100
    ad.callbacks[0]()
    vi.advanceTimersByTime(10_000)
    expect(ad.filled).not.toHaveBeenCalled()
    expect(ad.unavailable).not.toHaveBeenCalled()
  })
})
