# AWSSAA-Quiz-Cloud

AWS 認定ソリューションアーキテクト アソシエイト(SAA-C03)の学習クイズを、ブラウザで使えるクラウド版にする個人開発。

## 構成

- フロント: React + Vite + TypeScript(S3 に配置)
- バックエンド: API Gateway + Lambda(Python)+ DynamoDB
- 配信: S3 + CloudFront(Basic 認証は CloudFront Functions)
- 費用目標: 月1ドル未満(NAT Gateway・EC2・RDS・WAF は使わない)

## 準備(段階0)

1. AWS Budgets に月1ドルの予算 `monthly-1usd` を作成済み。
2. IAM ユーザー `admin-shim` を作成し、CLI プロファイル `saa` を設定。
   - 確認: `aws sts get-caller-identity --profile saa` の Arn が `user/admin-shim`
3. `.env.example` をコピーして `.env` を作る(`.env` はコミットしない)。

## 問題データ(段階1-a)

- 元データ: `data/exam_questions/*.yaml`(既存アプリからコピー。38問)
- 変換: `python3 scripts/yaml_to_json.py` → `data/questions.json`
  - 確認: 「38問を data/questions.json に書き出しました」と表示される
- DynamoDB テーブル: `saa-questions`(キー `question_id`、オンデマンド、ap-northeast-1)
  - 確認: `aws dynamodb describe-table --table-name saa-questions --profile saa`
  - 削除(元に戻す): `aws dynamodb delete-table --table-name saa-questions --profile saa`

## 問題を返す Lambda(段階1-a)

- コード: `backend/questions/app.py`(`GET /api/questions`、`?domain=cost` で絞り込み)
- テスト(ローカル): `python3 -m unittest discover -s backend/questions -v` → `OK`
- AWS 上のリソース(ap-northeast-1):
  - IAM ロール `saa-questions-role`(`saa-questions` の Scan とログ出力のみ許可)
  - Lambda 関数 `saa-questions`(Python 3.12、128MB、10秒、VPC 外)
  - CloudWatch Logs `/aws/lambda/saa-questions`(保持7日)
- 動作確認: `aws lambda invoke` にテスト用イベントを渡し、`count` が 38(cost 指定で 9)になる
- 外部公開はしていない(API Gateway は段階1-c で作る)
- 削除(元に戻す):
  ```
  aws lambda delete-function --function-name saa-questions --profile saa
  aws logs delete-log-group --log-group-name /aws/lambda/saa-questions --profile saa
  aws iam delete-role-policy --role-name saa-questions-role --policy-name saa-questions-access --profile saa
  aws iam delete-role --role-name saa-questions-role --profile saa
  ```

## 画面(段階1-b、`frontend/`)

- 構成: React + Vite + TypeScript + SCSS。アイコンは Google の Material Symbols。
- 起動: `cd frontend && npm install && npm run dev` → `http://localhost:5173`
- ビルド: `npm run build`(成功すれば `dist/` ができる。`dist/` はコミットしない)
- 画面: 左のサイドバー(本番形式・使い方。ダッシュボードとキーワードクイズは準備中)と、出題設定(分野・問題数)。
- データ: 開発中は `frontend/src/data/questions.json`(`data/questions.json` のコピー)を読む。API への切り替えは段階1-b-3。
  - 問題を更新したら、`python3 scripts/yaml_to_json.py` のあと `cp data/questions.json frontend/src/data/` を実行する。
- 元に戻す: `frontend/` フォルダを削除すれば、画面だけが消える(AWS 側には影響しない)。

## 元に戻す方法

- アクセスキーが漏れたら: IAM → ユーザー → セキュリティ認証情報で無効化して削除。
- 課金が心配なら: Billing の無料プラン画面でクレジット残高を確認。

## 注意

- 無料プランは 2027-05-09 またはクレジット消化で終了。以降は継続可否を判断する。
- 秘密情報(キー・パスワード・秘密のヘッダー値)はコミットしない。
