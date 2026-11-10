export function HowTo() {
  return (
    <section className="page">
      <h1 className="page__title">使い方</h1>
      <div className="panel prose">
        <h2>練習モード</h2>
        <ol>
          <li>「本番形式」で分野と問題数を選び、「開始する」を押します。</li>
          <li>選択肢を選んで答え合わせをすると、正解と解説が表示されます。</li>
          <li>回答は履歴として保存され、分野別の正答率が見られるようになります(順次追加)。</li>
        </ol>
        <h2>準備中の機能</h2>
        <ul>
          <li>模擬試験、弱点優先・復習の出題</li>
          <li>ダッシュボード</li>
          <li>キーワードクイズ</li>
        </ul>
      </div>
    </section>
  )
}
