import { useState } from 'react'
import rawQuestions from './data/questions.json'
import type { Question } from './types'
import { pickQuestions, type ExamSettings } from './lib/exam'
import { Sidebar, type PageId } from './components/Sidebar'
import { ExamSetup } from './pages/ExamSetup'
import { ExamQuiz } from './pages/ExamQuiz'
import { HowTo } from './pages/HowTo'
import './App.scss'

// 開発用: 今は JSON ファイルから読む(1-b-3 で API に切り替える)
const allQuestions = rawQuestions as Question[]

function App() {
  const [page, setPage] = useState<PageId>('exam')
  // 出題中の問題。null のときは出題設定を表示する
  const [session, setSession] = useState<Question[] | null>(null)

  const start = (settings: ExamSettings) => setSession(pickQuestions(allQuestions, settings))

  const selectPage = (id: PageId) => {
    setPage(id)
    setSession(null)
  }

  return (
    <div className="shell">
      <Sidebar current={page} onSelect={selectPage} />
      <main className="main">
        {page === 'exam' &&
          (session ? (
            <ExamQuiz questions={session} onExit={() => setSession(null)} />
          ) : (
            <ExamSetup questions={allQuestions} onStart={start} />
          ))}
        {page === 'howto' && <HowTo />}
      </main>
    </div>
  )
}

export default App
