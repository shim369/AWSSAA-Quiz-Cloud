import { Icon, type IconName } from './Icon'

export type PageId = 'keyword' | 'exam' | 'dashboard' | 'howto'

interface Item {
  id: PageId
  label: string
  icon: IconName
  disabledNote?: string // 設定すると押せない(準備中)表示になる
}

const ITEMS: Item[] = [
  { id: 'keyword', label: 'キーワードクイズ', icon: 'abc', disabledNote: '準備中' },
  { id: 'exam', label: '本番形式', icon: 'edit_note' },
  { id: 'dashboard', label: 'ダッシュボード', icon: 'bar_chart', disabledNote: '準備中' },
  { id: 'howto', label: '使い方', icon: 'help' },
]

interface Props {
  current: PageId
  onSelect: (id: PageId) => void
}

export function Sidebar({ current, onSelect }: Props) {
  return (
    <aside className="sidebar">
      <div className="logo">
        <span className="logo__mark">SAA</span>
        <span className="logo__text">Quiz Cloud</span>
      </div>
      <nav aria-label="メインメニュー">
        <ul className="nav">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="nav__item"
                aria-current={current === item.id ? 'page' : undefined}
                disabled={Boolean(item.disabledNote)}
                onClick={() => onSelect(item.id)}
              >
                <Icon name={item.icon} />
                <span className="nav__label">{item.label}</span>
                {item.disabledNote && <span className="nav__note">{item.disabledNote}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}
