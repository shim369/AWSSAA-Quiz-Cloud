import type { Domain } from '../types'

// SAA-C03 試験ガイドのタスクステートメント。問題の task(例 "4.2")に対応する。
export interface Task {
  id: string
  domain: Domain
  title: string
}

export const TASKS: Task[] = [
  { id: '1.1', domain: 'secure', title: 'AWSリソースへのセキュアなアクセスの設計' },
  { id: '1.2', domain: 'secure', title: 'セキュアなワークロードとアプリケーションの設計' },
  { id: '1.3', domain: 'secure', title: '適切なデータセキュリティ管理の決定' },
  { id: '2.1', domain: 'resilient', title: 'スケーラブルで疎結合なアーキテクチャの設計' },
  { id: '2.2', domain: 'resilient', title: '高可用性と耐障害性のあるアーキテクチャの設計' },
  { id: '3.1', domain: 'performant', title: '高性能でスケーラブルなストレージの決定' },
  { id: '3.2', domain: 'performant', title: '高性能で伸縮性のあるコンピューティングの設計' },
  { id: '3.3', domain: 'performant', title: '高性能なデータベースの決定' },
  { id: '3.4', domain: 'performant', title: '高性能でスケーラブルなネットワークの決定' },
  { id: '3.5', domain: 'performant', title: '高性能なデータの取り込みと変換の決定' },
  { id: '4.1', domain: 'cost', title: 'コストを最適化したストレージの設計' },
  { id: '4.2', domain: 'cost', title: 'コストを最適化したコンピューティングの設計' },
  { id: '4.3', domain: 'cost', title: 'コストを最適化したデータベースの設計' },
  { id: '4.4', domain: 'cost', title: 'コストを最適化したネットワークの設計' },
]
