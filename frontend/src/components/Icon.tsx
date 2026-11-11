// Google の Material Symbols(Rounded)を表示する。
// 使えるアイコンは index.html の icon_names で読み込んだものだけ。増やすときは両方に足す。
export type IconName = 'abc' | 'arrow_back' | 'bar_chart' | 'cancel' | 'check_circle' | 'edit_note' | 'help'

export function Icon({ name }: { name: IconName }) {
  // 装飾なので読み上げ対象から外す(意味は隣のテキストが伝える)
  return (
    <span className="icon" aria-hidden="true">
      {name}
    </span>
  )
}
