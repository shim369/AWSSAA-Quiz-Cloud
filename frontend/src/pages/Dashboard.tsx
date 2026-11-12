import { useEffect, useState } from 'react'
import { DOMAIN_LABEL, DOMAINS } from '../lib/exam'
import { fetchSummary, type Summary } from '../lib/api'

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; summary: Summary }

const pct = (correct: number, total: number) => (total === 0 ? 0 : Math.round((100 * correct) / total))

export function Dashboard() {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0) // 増やすと取得をやり直す

  useEffect(() => {
    const ctrl = new AbortController()
    fetchSummary(ctrl.signal)
      .then((summary) => setLoad({ status: 'ready', summary }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return
        setLoad({ status: 'error', message: e instanceof Error ? e.message : '集計の取得に失敗しました' })
      })
    return () => ctrl.abort()
  }, [attempt])

  const reload = () => {
    setLoad({ status: 'loading' })
    setAttempt((a) => a + 1)
  }

  if (load.status === 'loading') return <p className="status">集計を読み込み中…</p>
  if (load.status === 'error') {
    return (
      <div className="status status--error" role="alert">
        <p>{load.message}</p>
        <button type="button" className="btn-link" onClick={reload}>
          もう一度試す
        </button>
      </div>
    )
  }

  const { summary } = load
  return (
    <section className="page">
      <h1 className="page__title">ダッシュボード</h1>
      {summary.total === 0 ? (
        <p className="status">まだ回答がありません。本番形式で問題を解くと、ここに表示されます。</p>
      ) : (
        <div className="panel result">
          <p className="result__score">
            <strong>{summary.correct}</strong> / {summary.total} 回正解
            <span className="result__rate">{pct(summary.correct, summary.total)}%</span>
          </p>
          <ul className="result__domains">
            {DOMAINS.map((d) => {
              const x = summary.by_domain[d]
              return (
                <li key={d} data-domain={d}>
                  <span className="result__name">{DOMAIN_LABEL[d]}</span>
                  <span className="result__bar">
                    <span style={{ width: `${pct(x.correct, x.total)}%` }} />
                  </span>
                  <span className="result__num">
                    {x.total === 0 ? '—' : `${x.correct} / ${x.total}`}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
