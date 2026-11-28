# AWSSAA-Quiz-Cloud

[English](README.md) | **日本語**

AWS 認定ソリューションアーキテクト アソシエイト(SAA-C03)の学習用の、サーバーレスなクイズ Web アプリです。AWS へのデプロイを経験するための個人開発です。

> **現在の状態:AWS の環境は削除済みです。** AWS に公開して動作を確認したあと、継続的な課金を避けるため、2026-11-28 に削除しました。公開中のデモはありません。

## 画面

ダッシュボードの数値は、サンプルデータです。

| 出題設定 | 答え合わせ | ダッシュボード |
|---|---|---|
| <img src="docs/images/mobile-setup.png" width="240" alt="スマホの出題設定画面"> | <img src="docs/images/mobile-quiz.png" width="240" alt="スマホの答え合わせ画面"> | <img src="docs/images/mobile-dashboard.png" width="240" alt="スマホのダッシュボード"> |

<img src="docs/images/pc-dashboard.png" width="720" alt="PC のダッシュボード">

## 機能

- シナリオ形式の38問を使った練習モード(複数選択の問題を含む)
- 分野・タスクでの絞り込み、問題数は10問・20問・全問
- 回答後に、選択肢ごとの理由と解説を表示
- 回答履歴を DynamoDB に保存
- 分野別の正答数を見るダッシュボード
- スマホ対応、ライト・ダークの両テーマ

未実装:キーワードクイズ、模擬試験、弱点優先・復習の出題。

## 構成

```mermaid
flowchart LR
  B[ブラウザ] -->|HTTPS| CF["CloudFront<br/>+ Basic 認証の関数"]
  CF -->|"/* (OAC)"| S3[("S3<br/>非公開バケット")]
  CF -->|"/api/* + 秘密ヘッダー"| API["API Gateway<br/>HTTP API"]
  API --> Q["Lambda<br/>問題"]
  API --> A["Lambda<br/>回答"]
  Q --> DQ[("DynamoDB<br/>問題")]
  A --> DA[("DynamoDB<br/>回答")]
```

| 層 | 技術 |
|---|---|
| フロントエンド | React 19、TypeScript、Vite、SCSS |
| バックエンド | AWS Lambda(Python 3.12)、API Gateway(HTTP API) |
| データ | DynamoDB(オンデマンド) |
| 配信 | S3、CloudFront、CloudFront Functions |

リソースは、AWS CLI とコンソールで作成しました。構成のコード化(IaC)は含みません。

## 設計の判断

**費用**(目標:月1ドル未満)

- 時間で課金されるリソースを使わない(EC2、RDS、NAT Gateway、WAF)
- Lambda は VPC の外で実行
- API のスロットリング:毎秒2件(バースト5件)
- ログの保持は7日、AWS Budgets で通知

**セキュリティ**

- S3 は非公開で、CloudFront 経由だけで読み取れる(Origin Access Control)
- 画面と API の両方に、CloudFront Functions で Basic 認証
- API Gateway への直接アクセスは拒否(CloudFront が付ける秘密ヘッダーを Lambda が検証)
- 関数ごとに IAM ロールを分け、必要な操作だけを許可
- 入力はサーバー側で検証し、回答日時もサーバー側で付ける
- 秘密情報は `.env` に置き、コミットしない

**割り切り:** 採点はブラウザで行い、API は結果を記録するだけです。1人用の学習ツールとしては十分ですが、本物の試験システムには向きません。

## API

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/questions` | 問題の一覧(`?domain=secure\|resilient\|performant\|cost`) |
| POST | `/api/answers` | 回答を1件保存 |
| GET | `/api/answers/summary` | 全体と分野別の回答数・正解数 |

## 削除前の動作確認

| リクエスト | 結果 |
|---|---|
| 認証なし、誤ったパスワード | 401 |
| 正しい認証(画面、問題、集計) | 200 |
| 不正な回答データ | 400 |
| HTTP でのアクセス | 301(HTTPS へ転送) |
| S3 と API Gateway への直接アクセス | 403 |

## ローカルでの開発

必要なもの:Node.js 22.12 以降、Python 3.10 以降(Lambda では 3.12 を使用)。

```sh
# バックエンドのテスト(AWS アカウントも boto3 も不要)
python3 -m unittest discover -s backend/questions -v
python3 -m unittest discover -s backend/answers -v

# フロントエンド
cd frontend
npm install
npm run lint
npm run build
npm run dev   # http://localhost:5173
```

問題の読み込みには API が必要です。開発サーバーをデプロイ済みの API につなぐには、`.env.example` をコピーして `.env` を作り、`API_URL` と `ORIGIN_SECRET` を設定します。AWS の環境は削除したので、先にリソースを作る必要があります。

YAML から `data/questions.json` を作り直すとき(PyYAML が必要):

```sh
python3 scripts/yaml_to_json.py
```

## フォルダ構成

```
backend/    Lambda 関数と単体テスト
data/       問題(元の YAML と、生成した JSON)
docs/       画面の画像と、AWS の作業記録
frontend/   React アプリ
scripts/    データ変換スクリプト
```

## 資料

- [AWS の構築・確認・削除の記録](docs/aws-notes.ja.md)
