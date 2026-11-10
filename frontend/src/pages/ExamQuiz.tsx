import type { Question } from '../types'
import { DOMAIN_LABEL } from '../lib/exam'
import { Icon } from '../components/Icon'

const LETTERS = 'ABCDEFGH'

interface Props {
  questions: Question[] // 今回の出題(選び終えたもの)
  onExit: () => void
}

// 1-b-1 時点では先頭の1問を表示するだけ。選択と答え合わせは 1-b-2 で作る。
export function ExamQuiz({ questions, onExit }: Props) {
  const index = 0
  const q = questions[index]
  // 正解が複数なら「〇つ選択」を表示する(問題文には書かない決まり)
  const answerCount = q.choices.filter((c) => c.correct).length

  return (
    <section className="page">
      <div className="quiz-top">
        <button type="button" className="btn-link" onClick={onExit}>
          <Icon name="arrow_back" />
          設定に戻る
        </button>
        <span className="counter">
          <strong>{index + 1}</strong> / {questions.length}
        </span>
      </div>
      {/* 進捗バー: あと何問かを一目で分かるようにして、続ける気持ちを保つ */}
      <div
        className="progress"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-valuenow={index + 1}
      >
        <div className="progress__bar" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
      </div>

      <article className="card" data-domain={q.domain}>
        <div className="card__tags">
          <span className="badge badge--domain">{DOMAIN_LABEL[q.domain]}</span>
          <span className="badge">タスク {q.task}</span>
          {answerCount > 1 && <span className="badge badge--multi">{answerCount}つ選択</span>}
        </div>

        <p className="question">{q.question}</p>

        <ul className="choices">
          {q.choices.map((c, i) => (
            <li key={c.text} className="choice">
              <span className="choice__letter">{LETTERS[i]}</span>
              <span className="choice__text">{c.text}</span>
            </li>
          ))}
        </ul>
      </article>
      <p className="footnote">{q.question_id}</p>
    </section>
  )
}
