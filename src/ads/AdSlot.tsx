import { useEffect, useRef, useState } from 'react'
import { adSettings } from './config'
import { loadAdScript, requestAd } from './loader'

type Placement = keyof typeof adSettings.slots

export function AdSlot({ placement }: { placement: Placement }) {
  const client = adSettings.client.trim()
  const slot = adSettings.slots[placement].trim()
  if (!adSettings.enabled || !client || !slot) return null

  return <ConfiguredAd key={slot} client={client} slot={slot} />
}

function ConfiguredAd({ client, slot }: { client: string; slot: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'filled' | 'closed'>('loading')
  const unit = useRef<HTMLModElement>(null)

  useEffect(() => {
    if (!navigator.onLine || !adSettings.canRequest()) return

    let active = true
    function close() {
      if (!active) return
      active = false
      setState('closed')
    }

    window.addEventListener('offline', close)
    void loadAdScript(client).then(loaded => {
      if (!active) return
      if (loaded && navigator.onLine && adSettings.canRequest()) setState('ready')
      else close()
    }, close)
    return () => {
      active = false
      window.removeEventListener('offline', close)
    }
  }, [client])

  const hasUnit = state === 'ready' || state === 'filled'
  useEffect(() => {
    const element = unit.current
    if (!hasUnit || !element) return

    let active = true
    let stop: (() => void) | undefined
    // An effect cleaned up before the microtask never submits an ad request.
    queueMicrotask(() => {
      if (!active) return
      if (!navigator.onLine || !adSettings.canRequest()) {
        setState('closed')
        return
      }
      stop = requestAd(element, () => setState(current => current === 'ready' ? 'filled' : current), () => setState('closed'))
    })
    return () => {
      active = false
      stop?.()
    }
  }, [hasUnit])

  if (!hasUnit) return null

  return (
    <aside aria-label={state === 'filled' ? '広告' : undefined} className={state === 'filled' ? 'ad-filled' : undefined}>
      <ins ref={unit} className="adsbygoogle" style={{ display: 'block' }}
        data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      {state === 'filled' && <p>広告</p>}
    </aside>
  )
}
