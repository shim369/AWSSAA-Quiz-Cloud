import type { Domain, Question } from '../types'

export const DOMAINS: Domain[] = ['secure', 'resilient', 'performant', 'cost']

export const DOMAIN_LABEL: Record<Domain, string> = {
  secure: 'セキュア',
  resilient: '回復性',
  performant: '高パフォーマンス',
  cost: 'コスト最適化',
}

export type Count = 10 | 20 | 'all'

export interface ExamSettings {
  domains: Domain[] // 空なら全分野
  tasks: string[] // タスクid(例 "4.2")。空なら絞り込まない
  count: Count
}

/** 条件に合う問題(分野とタスクで絞り込み)。 */
export function filterQuestions(all: Question[], settings: ExamSettings): Question[] {
  return all.filter(
    (q) =>
      (settings.domains.length === 0 || settings.domains.includes(q.domain)) &&
      (settings.tasks.length === 0 || settings.tasks.includes(q.task)),
  )
}

/** 今回の出題数。条件に合う問題より多くは出せない。 */
export function plannedCount(pool: number, count: Count): number {
  return count === 'all' ? pool : Math.min(count, pool)
}

/** 並べ替えた新しい配列を返す(Fisher–Yates)。理由: 偏りなく並べ替えるため。元の配列は変えない。 */
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** ランダムに選ぶ。 */
export function pickQuestions(all: Question[], settings: ExamSettings): Question[] {
  const pool = shuffle(filterQuestions(all, settings))
  return pool.slice(0, plannedCount(pool.length, settings.count))
}

/** 正解の数(1なら単一選択、2以上なら複数選択)。 */
export function answerCount(q: Question): number {
  return q.choices.filter((c) => c.correct).length
}

/** 選んだ選択肢(元データでの位置)が、正解と完全に一致するか。 */
export function isCorrect(q: Question, selected: readonly number[]): boolean {
  const correct = q.choices.flatMap((c, i) => (c.correct ? [i] : []))
  return correct.length === selected.length && correct.every((i) => selected.includes(i))
}
