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

/** ランダムに選ぶ(Fisher–Yates)。理由: 偏りなく並べ替えるため。元の配列は変えない。 */
export function pickQuestions(all: Question[], settings: ExamSettings): Question[] {
  const pool = [...filterQuestions(all, settings)]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, plannedCount(pool.length, settings.count))
}
