import { useEffect, useRef } from 'react'

export type MenuScreen = 'choose' | 'pantry' | 'saved' | 'starter' | 'about'

const items = [
  { screen: 'choose', label: '料理一覧', hash: '#choose' },
  { screen: 'pantry', label: '食材を選ぶ', hash: '#pantry' },
  { screen: 'saved', label: '保存した料理', hash: '#saved' },
  { screen: 'starter', label: 'まずそろえる', hash: '#starter' },
  { screen: 'about', label: 'このサイトについて', hash: '#about' },
] as const satisfies readonly { screen: MenuScreen, label: string, hash: string }[]

type Props = {
  active: MenuScreen
  open: boolean
  savedCount: number
  onSelect: (hash: string) => void
}

export function Menu({ active, open, savedCount, onSelect }: Props) {
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) first.current?.focus()
  }, [open])

  return (
    <nav className="menu" id="app-menu" aria-label="画面の移動" data-open={open}>
      <ul>
        {items.map(({ screen, label, hash }, index) => (
          <li key={screen}>
            <button
              type="button"
              ref={index === 0 ? first : undefined}
              aria-current={active === screen ? 'page' : undefined}
              onClick={() => onSelect(hash)}
            >
              {label}
              {screen === 'saved' && <span className="count">{savedCount}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
