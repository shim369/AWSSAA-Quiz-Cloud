# AWSSAA-Quiz-Cloud

AWS 認定ソリューションアーキテクト アソシエイト(SAA-C03)の学習クイズを、ブラウザで使えるクラウド版にする個人開発。

> **現在の状態(2026-11-28):AWS の環境は削除済みです。** S3 + CloudFront での公開と動作確認まで行ったあと、費用がかからないように、このアプリ用のリソースをすべて削除しました。以下の AWS に関する記述は、削除前の構成と手順の記録です。いま動かすには、リソースを作り直す必要があります(手順の完全な自動化はしていません)。

## 画面

画像のダッシュボードの数値は、サンプルデータです。

| 出題設定(スマホ) | 答え合わせ(スマホ) | ダッシュボード(スマホ) |
|---|---|---|
| <img src="docs/images/mobile-setup.png" width="240" alt="出題設定の画面"> | <img src="docs/images/mobile-quiz.png" width="240" alt="答え合わせの画面"> | <img src="docs/images/mobile-dashboard.png" width="240" alt="ダッシュボードの画面"> |

PC のダッシュボード:

<img src="docs/images/pc-dashboard.png" width="720" alt="PC のダッシュボード画面">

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
- 外部からは API Gateway と CloudFront 経由で呼ぶ(下の「API」「配信」を参照)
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
- データ: 問題は API(`/api/questions`)から取得する。`npm run dev` では、Vite が `/api` を API Gateway に中継し、秘密ヘッダーを付ける(設定は `frontend/vite.config.ts`)。
  - 前提: ルートの `.env` に `API_URL` と `ORIGIN_SECRET` が入っていること(`.env.example` を参照。`.env` はコミットしない)。
  - 問題を更新したら: `python3 scripts/yaml_to_json.py` → DynamoDB に再投入する。
- 元に戻す: `frontend/` フォルダを削除すれば、画面だけが消える(AWS 側には影響しない)。

## API(段階1-b-3、API Gateway)

- API Gateway(HTTP API)`saa-quiz-api`、ステージは `$default`。ルートは `GET /api/questions`(回答の保存と集計は下の節で追加)。
- スロットリング: 毎秒2件・バースト5件(野ざらし時の無料枠消費と課金を抑えるため)。
- 保護: Lambda が秘密ヘッダー `x-origin-verify` を検証し、なければ 403。値は `.env` と Lambda の環境変数 `ORIGIN_SECRET`(コミットしない)。
  - 本番では、CloudFront がこのヘッダーを付けて API を呼ぶ。
- 確認(`.env` を読み込んだ状態で):
  - ヘッダーなし → 403: `curl -s -o /dev/null -w '%{http_code}\n' "${API_URL}/api/questions"`
  - ヘッダーあり → 200: `curl -s -o /dev/null -w '%{http_code}\n' -H "x-origin-verify: ${ORIGIN_SECRET}" "${API_URL}/api/questions"`
- 元に戻す(削除): `aws apigatewayv2 delete-api --api-id <API_URL のホスト名の先頭部分> --profile saa`
  - あわせて Lambda の許可を外す: `aws lambda remove-permission --function-name saa-questions --statement-id apigw-invoke --profile saa`

## 回答の保存(段階2-a)

- API: `POST /api/answers`。本文は `{"question_id":"E0012","domain":"cost","selected":[0],"correct":true}`。成功すると 201 と `answered_at` を返す。
  - `selected` は選択肢の「元データでの位置」。回答日時はサーバー側で付ける。入力が不正なら 400(保存されない)。
- コード: `backend/answers/app.py`。テスト: `python3 -m unittest discover -s backend/answers -v` → `OK`
- AWS 上のリソース(ap-northeast-1):
  - DynamoDB `saa-answers`(キー `user` + `answered_at`、オンデマンド)
  - IAM ロール `saa-answers-role`(`saa-answers` への PutItem とログ出力のみ)
  - Lambda `saa-answers`(Python 3.12、128MB、10秒、VPC 外)、ログ `/aws/lambda/saa-answers`(保持7日)
  - API Gateway `saa-quiz-api` のルート `POST /api/answers`
- 確認: ヘッダーなしの POST は 403、正しいヘッダーと本文なら 201、不正な本文なら 400。
- 元に戻す(削除):
  ```
  aws apigatewayv2 get-routes --api-id <API ID> --profile saa   # RouteId を調べて delete-route
  aws lambda delete-function --function-name saa-answers --profile saa
  aws logs delete-log-group --log-group-name /aws/lambda/saa-answers --profile saa
  aws iam delete-role-policy --role-name saa-answers-role --policy-name saa-answers-access --profile saa
  aws iam delete-role --role-name saa-answers-role --profile saa
  aws dynamodb delete-table --table-name saa-answers --profile saa
  ```

## ダッシュボード(段階2-c)

- API: `GET /api/answers/summary`。保存した回答を分野別に数えて `{total, correct, by_domain}` を返す(Lambda `saa-answers` が兼ねる)。
- 画面: サイドバーの「ダッシュボード」。全体の正解数・正答率と、分野別のバー。回答がなければ「まだ回答がありません」。
- AWS の変更(ap-northeast-1):
  - IAM ロール `saa-answers-role` に `dynamodb:Query`(`saa-answers` のみ)を追加
  - API Gateway にルート `GET /api/answers/summary`、Lambda に呼び出し許可 `apigw-invoke-summary`
- 確認(`.env` を読み込んだ状態で): ヘッダーなし → 403、`-H "x-origin-verify: ${ORIGIN_SECRET}"` あり → 200 と集計。画面は `npm run dev` で開く。
- 元に戻す:
  ```
  aws apigatewayv2 delete-route --api-id <API ID> --route-id <GET /api/answers/summary の RouteId> --profile saa
  aws lambda remove-permission --function-name saa-answers --statement-id apigw-invoke-summary --profile saa
  # IAM ポリシーは Action を "dynamodb:PutItem" だけに戻して put-role-policy し直す
  ```

## 配信(段階1-c、S3 + CloudFront)

### 使い方

ブラウザで `.env` の `WEB_URL`(`https://xxxx.cloudfront.net`)を開き、Basic 認証のユーザー名とパスワード(`.env` の `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD`)を入れる。スマホでも同じ。

### 構成

- S3 バケット(`.env` の `WEB_BUCKET`): 非公開。画面のファイルを置く。
- CloudFront ディストリビューション(`CF_DIST_ID`): HTTPS、`PriceClass_100`、WAF とアクセスログは使わない。
  - `/*` → S3(OAC `saa-quiz-oac`)
  - `/api/*` → API Gateway。秘密ヘッダー `x-origin-verify` を付ける。キャッシュ無効。
  - 両方に CloudFront Function `saa-quiz-basic-auth`(Basic 認証)
- バケットポリシー: このディストリビューションからの `s3:GetObject` だけを許可。

### 画面の更新(`.env` を読み込んだ状態で、リポジトリのルートから)

```
(cd frontend && npm run build)
aws s3 sync frontend/dist "s3://${WEB_BUCKET}" --delete --exclude index.html --cache-control 'public,max-age=31536000,immutable' --profile saa
aws s3 cp frontend/dist/index.html "s3://${WEB_BUCKET}/index.html" --cache-control 'no-cache' --content-type 'text/html; charset=utf-8' --profile saa
```

古い画面が残るときは: `aws cloudfront create-invalidation --distribution-id "${CF_DIST_ID}" --paths '/*' --profile saa`

### 確認

認証なし → 401、認証あり → 画面と `/api/questions` が 200、S3 の URL に直接アクセス → 403、API Gateway の URL に直接アクセス → 403。

### 元に戻す(公開をやめる)

1. コンソールの CloudFront で対象を「無効化」し、反映を待ってから「削除」する(すぐ止めたいだけなら無効化でよい)。
2. `aws s3 rm "s3://${WEB_BUCKET}" --recursive --profile saa`
3. `aws s3api delete-bucket --bucket "${WEB_BUCKET}" --profile saa`
4. CloudFront の関数 `saa-quiz-basic-auth` と OAC `saa-quiz-oac` はコンソールから削除する。

## 元に戻す方法

- アクセスキーが漏れたら: IAM → ユーザー → セキュリティ認証情報で無効化して削除。
- 課金が心配なら: Billing の無料プラン画面でクレジット残高を確認。

## 注意

- 無料プランは 2027-05-09 またはクレジット消化で終了。以降は継続可否を判断する。
- 秘密情報(キー・パスワード・秘密のヘッダー値)はコミットしない。
