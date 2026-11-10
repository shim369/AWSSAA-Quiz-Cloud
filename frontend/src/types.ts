// API(/api/questions)と questions.json に共通する問題の型。
// 理由: 段階1-b-3 でデータの取得元を API に切り替えても、画面側のコードを変えずに済むようにする。

export type Domain = 'secure' | 'resilient' | 'performant' | 'cost'

export interface Choice {
  text: string
  correct: boolean
  reason: string
}

export interface Question {
  question_id: string
  domain: Domain
  task: string
  question: string
  choices: Choice[]
  explanation: string
  related_keywords: number[]
}
