import type { Question } from '../types'

/** 問題を API から取得する。同じ URL の /api を呼ぶ(開発中は Vite が、本番は CloudFront が中継する)。 */
export async function fetchQuestions(signal?: AbortSignal): Promise<Question[]> {
  const res = await fetch('/api/questions', { signal })
  if (!res.ok) throw new Error(`問題の取得に失敗しました(HTTP ${res.status})`)
  const body = (await res.json()) as { questions: Question[] }
  return body.questions
}
