import { useState } from 'react'
import type { Question } from '../types'
import { DOMAIN_LABEL, DOMAINS, answerCount, isCorrect, shuffle } from '../lib/exam'
import { Icon } from '../components/Icon'
import { saveAnswer } from '../lib/api'

const LETTERS = 'ABCDEFGH'

interface Props {
  questions: Question[] // 今回の出題(選び終えたもの)
  onExit: () => void
}

export function ExamQuiz({ questions, onExit }: Props) {
  // 問題ごとの選択肢の表示順。order[i] は「表示i番目の、元データでの位置」(履歴保存のため元の位置を持つ)
  const [orders] = useState(() => questions.map((q) => shuffle(q.choices.map((_, i) => i))))
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number[]>([]) // 元データでの位置
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<boolean[]>([])
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  if (index >= questions.length) {
    return <ExamResult questions={questions} results={results} onExit={onExit} />
  }

  const q = questions[index]
  const order = orders[index]
  const need = answerCount(q) // 選ぶ数。2以上なら複数選択

  const toggle = (orig: number) => {
    if (checked) return
    setSelected((cur) => {
      if (need === 1) return [orig] // 単一選択は選び直しで入れ替える
      if (cur.includes(orig)) return cur.filter((x) => x !== orig)
      return cur.length < need ? [...cur, orig] : cur // 複数選択は指定数まで
    })
  }

  const check = () => {
    const correct = isCorrect(q, selected)
    setChecked(true)
    setResults((r) => [...r, correct])
    // 保存の成否にかかわらず、クイズは止めない(失敗は小さく知らせるだけ)
    setSaveState('saving')
    saveAnswer({ question_id: q.question_id, domain: q.domain, selected: [...selected].sort((a, b) => a - b), correct })
      .then(() => setSaveState('saved'))
      .catch(() => setSaveState('error'))
  }

  const next = () => {
    setIndex((i) => i + 1)
    setSelected([])
    setChecked(false)
    setSaveState('idle')
  }

  const correctNow = results[index]
  const isLast = index === questions.length - 1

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
          {need > 1 && <span className="badge badge--multi">{need}つ選択</span>}
        </div>

        <p className="question">{q.question}</p>

        <ul className="choices">
          {order.map((orig, pos) => {
            const c = q.choices[orig]
            const isSel = selected.includes(orig)
            // 答え合わせ後の状態: 正解 / 選んだ不正解 / 選ばなかった正解(見落とし)
            const state = !checked
              ? isSel
                ? 'selected'
                : undefined
              : c.correct
                ? isSel
                  ? 'correct'
                  : 'missed'
                : isSel
                  ? 'wrong'
                  : undefined
            return (
              <li key={orig}>
                <button
                  type="button"
                  className="choice"
                  data-state={state}
                  aria-pressed={isSel}
                  aria-disabled={checked}
                  onClick={() => toggle(orig)}
                >
                  <span className="choice__letter">{LETTERS[pos]}</span>
                  <span className="choice__body">
                    <span className="choice__text">{c.text}</span>
                    {checked && (
                      <span className="choice__reason">
                        <Icon name={c.correct ? 'check_circle' : 'cancel'} />
                        {c.reason}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        {checked && (
          <div className="verdict" data-ok={correctNow}>
            <p className="verdict__title">
              <Icon name={correctNow ? 'check_circle' : 'cancel'} />
              {correctNow ? '正解' : '不正解'}
            </p>
            {q.explanation && <p className="verdict__text">{q.explanation}</p>}
            {saveState !== 'idle' && (
              <p className="save-note" data-state={saveState} role="status">
                {saveState === 'saving' && '回答を保存中…'}
                {saveState === 'saved' && '回答を保存しました'}
                {saveState === 'error' && '回答を保存できませんでした(クイズは続けられます)'}
              </p>
            )}
          </div>
        )}

        <div className="actions">
          {!checked ? (
            <button type="button" className="btn-primary" disabled={selected.length !== need} onClick={check}>
              答え合わせ
              {selected.length !== need && <small>({need}つ選んでください)</small>}
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={next}>
              {isLast ? '結果を見る' : '次の問題'}
            </button>
          )}
        </div>
      </article>
      <p className="footnote">{q.question_id}</p>
    </section>
  )
}

function ExamResult({
  questions,
  results,
  onExit,
}: {
  questions: Question[]
  results: boolean[]
  onExit: () => void
}) {
  const total = questions.length
  const correct = results.filter(Boolean).length
  const rate = Math.round((100 * correct) / total)

  // 分野別の正答数(段階2で、保存した履歴からの集計に置き換える)
  const byDomain = DOMAINS.map((d) => {
    const idx = questions.flatMap((q, i) => (q.domain === d ? [i] : []))
    return { domain: d, total: idx.length, correct: idx.filter((i) => results[i]).length }
  }).filter((x) => x.total > 0)

  return (
    <section className="page">
      <h1 className="page__title">結果</h1>
      <div className="panel result">
        <p className="result__score">
          <strong>{correct}</strong> / {total} 問正解
          <span className="result__rate">{rate}%</span>
        </p>
        <ul className="result__domains">
          {byDomain.map((x) => (
            <li key={x.domain} data-domain={x.domain}>
              <span className="result__name">{DOMAIN_LABEL[x.domain]}</span>
              <span className="result__bar">
                <span style={{ width: `${(100 * x.correct) / x.total}%` }} />
              </span>
              <span className="result__num">
                {x.correct} / {x.total}
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-primary" onClick={onExit}>
          設定に戻る
        </button>
      </div>
    </section>
  )
}
