const timeoutMs = 10_000

type AdWindow = Window & { adsbygoogle?: { push: (request: object) => unknown } }

let scriptLoad: Promise<boolean> | undefined

export function loadAdScript(client: string): Promise<boolean> {
  scriptLoad ??= new Promise<boolean>(resolve => {
    const script = document.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client)

    function finish(loaded: boolean) {
      window.clearTimeout(timeout)
      script.onload = null
      script.onerror = null
      if (!loaded) script.remove()
      resolve(loaded)
    }

    const timeout = window.setTimeout(() => finish(false), timeoutMs)
    script.onload = () => finish(true)
    script.onerror = () => finish(false)
    try {
      document.head.append(script)
    } catch {
      finish(false)
    }
  })
  return scriptLoad
}

export function requestAd(
  element: HTMLElement,
  onFilled: () => void,
  onUnavailable: () => void,
): () => void {
  if (typeof MutationObserver === 'undefined' || typeof ResizeObserver === 'undefined') {
    onUnavailable()
    return () => {}
  }

  let active = true
  let filled = false
  const status = new MutationObserver(inspect)
  const size = new ResizeObserver(inspect)
  const timeout = window.setTimeout(() => {
    inspect()
    if (!filled) unavailable()
  }, timeoutMs)

  function stop() {
    active = false
    status.disconnect()
    size.disconnect()
    window.clearTimeout(timeout)
  }

  function unavailable() {
    if (!active) return
    stop()
    onUnavailable()
  }

  function inspect() {
    if (!active) return
    const state = element.dataset.adStatus
    const bounds = element.getBoundingClientRect()
    if ((state && state !== 'filled') || bounds.width === 0 || (filled && bounds.height === 0)) {
      unavailable()
    } else if (state === 'filled' && bounds.height > 0 && !filled) {
      filled = true
      window.clearTimeout(timeout)
      onFilled()
    }
  }

  try {
    status.observe(element, { attributes: true, attributeFilter: ['data-ad-status'] })
    size.observe(element)
    inspect()
    if (active) {
      const adWindow = window as AdWindow
      const queue = adWindow.adsbygoogle ??= [] as object[]
      queue.push({})
    }
  } catch {
    unavailable()
  }

  return stop
}
