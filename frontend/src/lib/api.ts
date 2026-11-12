import type { Domain, Question } from '../types'

export interface Summary {
  total: number
  correct: number
  by_domain: Record<Domain, { total: number; correct: number }>
}

export interface AnswerPayload {
  question_id: string
  domain: Domain
  selected: number[] // 選択肢の「元データでの位置」(画面でシャッフルした順ではない)
  correct: boolean
}

/** 回答を保存する。失敗したら例外を投げる(呼び出し側で、クイズを止めずに知らせる)。 */
export async function saveAnswer(payload: AnswerPayload): Promise<void> {
  const res = await fetch('/api/answers', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`回答の保存に失敗しました(HTTP ${res.status})`)
}

/** 問題を API から取得する。同じ URL の /api を呼ぶ(開発中は Vite が、本番は CloudFront が中継する)。 */
export async function fetchQuestions(signal?: AbortSignal): Promise<Question[]> {
  const res = await fetch('/api/questions', { signal })
  if (!res.ok) throw new Error(`問題の取得に失敗しました(HTTP ${res.status})`)
  const body = (await res.json()) as { questions: Question[] }
  return body.questions
}

/** 保存した回答の、分野別の集計を取得する。 */
export async function fetchSummary(signal?: AbortSignal): Promise<Summary> {
  const res = await fetch('/api/answers/summary', { signal })
  if (!res.ok) throw new Error(`集計の取得に失敗しました(HTTP ${res.status})`)
  return (await res.json()) as Summary
}
