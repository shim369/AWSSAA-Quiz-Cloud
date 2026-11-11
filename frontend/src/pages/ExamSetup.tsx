import { useState } from 'react'
import type { Domain, Question } from '../types'
import { TASKS } from '../lib/tasks'
import { DOMAINS, DOMAIN_LABEL, filterQuestions, plannedCount, type Count, type ExamSettings } from '../lib/exam'

const COUNTS: { value: Count; label: string }[] = [
  { value: 10, label: '10問' },
  { value: 20, label: '20問' },
  { value: 'all', label: '全問' },
]

interface Props {
  questions: Question[]
  onStart: (settings: ExamSettings) => void
}

export function ExamSetup({ questions, onStart }: Props) {
  const [domains, setDomains] = useState<Domain[]>([])
  const [tasks, setTasks] = useState<string[]>([])
  const [count, setCount] = useState<Count>(10)

  const settings: ExamSettings = { domains, tasks, count }
  const pool = filterQuestions(questions, settings).length
  const planned = plannedCount(pool, count)

  // 分野を選んでいるときは、その分野のタスクだけを表示する
  const visibleTasks = TASKS.filter((t) => domains.length === 0 || domains.includes(t.domain))

  const toggleDomain = (d: Domain) => {
    const next = domains.includes(d) ? domains.filter((x) => x !== d) : [...domains, d]
    setDomains(next)
    // 表示から外れた分野のタスクは、選択も外す(見えない条件で絞り込まれないようにする)
    setTasks((cur) =>
      cur.filter((id) => next.length === 0 || next.includes(TASKS.find((t) => t.id === id)!.domain)),
    )
  }

  const toggleTask = (id: string) =>
    setTasks((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  return (
    <section className="page">
      <h1 className="page__title">本番形式</h1>
      <p className="page__lead">
        試験ガイドのタスクに沿った、シナリオ形式の問題です。正解が複数の問題(複数選択)も本番と同じく含まれます。
      </p>

      <div className="panel">
        <fieldset className="field">
          <legend>出題モード</legend>
          <div className="radio-row">
            <label className="radio">
              <input type="radio" name="mode" defaultChecked />
              <span>練習(1問ずつ答え合わせ)</span>
            </label>
            <label className="radio radio--disabled">
              <input type="radio" name="mode" disabled />
              <span>模擬試験(最後にまとめて採点)</span>
              <em className="soon">準備中</em>
            </label>
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>分野 {domains.length === 0 && <small>(すべて)</small>}</legend>
          <div className="chips">
            {DOMAINS.map((d) => (
              <button
                key={d}
                type="button"
                className="chip"
                data-domain={d}
                aria-pressed={domains.includes(d)}
                onClick={() => toggleDomain(d)}
              >
                {DOMAIN_LABEL[d]}
                <span className="chip__count">{questions.filter((q) => q.domain === d).length}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>
            タスク {tasks.length === 0 ? <small>(すべて)</small> : <small>({tasks.length}件選択中)</small>}
          </legend>
          <details className="tasks" open={tasks.length > 0 || undefined}>
            <summary>タスクを選ぶ</summary>
            <ul className="task-list">
              {visibleTasks.map((t) => (
                <li key={t.id}>
                  <label className="task" data-domain={t.domain}>
                    <input type="checkbox" checked={tasks.includes(t.id)} onChange={() => toggleTask(t.id)} />
                    <span className="task__title">
                      <b>{t.id}</b> {t.title}
                    </span>
                    <span className="task__count">{questions.filter((q) => q.task === t.id).length}問</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        </fieldset>

        <fieldset className="field">
          <legend>問題数</legend>
          <div className="segmented" role="group">
            {COUNTS.map((c) => (
              <button
                key={c.label}
                type="button"
                className="segmented__item"
                aria-pressed={count === c.value}
                onClick={() => setCount(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>問題の選び方</legend>
          <label className="radio radio--block">
            <input type="radio" name="order" defaultChecked />
            <span>
              ランダム
              <small>条件に合う問題からランダムに出題</small>
            </span>
          </label>
          <label className="radio radio--block radio--disabled">
            <input type="radio" name="order" disabled />
            <span>
              弱点優先 <em className="soon">準備中</em>
              <small>直近の不正解が多い問題・未回答の問題を優先(回答履歴が必要)</small>
            </span>
          </label>
          <label className="radio radio--block radio--disabled">
            <input type="radio" name="order" disabled />
            <span>
              間違えた問題だけ復習 <em className="soon">準備中</em>
              <small>直近3回の回答に不正解がある問題だけ</small>
            </span>
          </label>
        </fieldset>

        <p className="summary">
          条件に合う問題: <strong>{pool}問</strong> → 今回の出題: <strong>{planned}問</strong>
        </p>

        <button type="button" className="btn-primary" disabled={planned === 0} onClick={() => onStart(settings)}>
          開始する
        </button>
      </div>
    </section>
  )
}
