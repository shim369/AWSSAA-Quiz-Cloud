import { useEffect, useState } from 'react'
import type { Question } from './types'
import { fetchQuestions } from './lib/api'
import { pickQuestions, type ExamSettings } from './lib/exam'
import { Sidebar, type PageId } from './components/Sidebar'
import { ExamSetup } from './pages/ExamSetup'
import { ExamQuiz } from './pages/ExamQuiz'
import { HowTo } from './pages/HowTo'
import { Dashboard } from './pages/Dashboard'
import './App.scss'

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; questions: Question[] }

function App() {
  const [page, setPage] = useState<PageId>('exam')
  // 出題中の問題。null のときは出題設定を表示する
  const [session, setSession] = useState<Question[] | null>(null)
  const [load, setLoad] = useState<Load>({ status: 'loading' })

  const [attempt, setAttempt] = useState(0) // 増やすと取得をやり直す

  useEffect(() => {
    const ctrl = new AbortController()
    fetchQuestions(ctrl.signal)
      .then((questions) => setLoad({ status: 'ready', questions }))
      .catch((e: unknown) => {
        if (ctrl.signal.aborted) return // 画面を離れたときの中断はエラーにしない
        setLoad({ status: 'error', message: e instanceof Error ? e.message : '問題の取得に失敗しました' })
      })
    return () => ctrl.abort()
  }, [attempt])

  const reload = () => {
    setLoad({ status: 'loading' })
    setAttempt((a) => a + 1)
  }

  const selectPage = (id: PageId) => {
    setPage(id)
    setSession(null)
  }

  return (
    <div className="shell">
      <Sidebar current={page} onSelect={selectPage} />
      <main className="main">
        {page === 'exam' && load.status === 'loading' && <p className="status">問題を読み込み中…</p>}
        {page === 'exam' && load.status === 'error' && (
          <div className="status status--error" role="alert">
            <p>{load.message}</p>
            <button type="button" className="btn-link" onClick={reload}>
              もう一度試す
            </button>
          </div>
        )}
        {page === 'exam' &&
          load.status === 'ready' &&
          (session ? (
            <ExamQuiz questions={session} onExit={() => setSession(null)} />
          ) : (
            <ExamSetup
              questions={load.questions}
              onStart={(settings: ExamSettings) => setSession(pickQuestions(load.questions, settings))}
            />
          ))}
        {page === 'dashboard' && <Dashboard />}
        {page === 'howto' && <HowTo />}
      </main>
    </div>
  )
}

export default App
