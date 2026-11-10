"""GET /api/questions: DynamoDB の問題を返す Lambda(API Gateway HTTP API 想定)。

環境変数:
  TABLE_NAME     DynamoDB テーブル名(既定 saa-questions)
  ORIGIN_SECRET  設定すると、ヘッダー x-origin-verify が一致しない要求を 403 で拒否する
                 (CloudFront 経由以外のアクセスを防ぐため。値はコードに書かない)
"""

import hmac
import json
import os
from decimal import Decimal

DOMAINS = {"secure", "resilient", "performant", "cost"}

_table = None


def _get_table():
    """boto3 は初回だけ読み込む(テストで偽のテーブルを差し込めるようにするため)。"""
    global _table
    if _table is None:
        import boto3

        _table = boto3.resource("dynamodb").Table(os.environ.get("TABLE_NAME", "saa-questions"))
    return _table


def _json_default(o):
    # DynamoDB の数値は Decimal で返るため、JSON にできる形へ直す
    if isinstance(o, Decimal):
        return int(o) if o == o.to_integral_value() else float(o)
    raise TypeError(f"JSON にできない型: {type(o)}")


def _response(status: int, body) -> dict:
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"},
        "body": json.dumps(body, ensure_ascii=False, default=_json_default),
    }


def _scan_all(table) -> list[dict]:
    items, kwargs = [], {}
    while True:
        res = table.scan(**kwargs)
        items.extend(res.get("Items", []))
        if "LastEvaluatedKey" not in res:
            return items
        kwargs["ExclusiveStartKey"] = res["LastEvaluatedKey"]


def lambda_handler(event, context=None):
    # 秘密ヘッダーの検証(定数時間で比較)
    secret = os.environ.get("ORIGIN_SECRET")
    if secret:
        given = (event.get("headers") or {}).get("x-origin-verify", "")
        if not hmac.compare_digest(given, secret):
            return _response(403, {"message": "forbidden"})

    if event.get("requestContext", {}).get("http", {}).get("method", "GET") != "GET":
        return _response(405, {"message": "method not allowed"})

    domain = (event.get("queryStringParameters") or {}).get("domain")
    if domain is not None and domain not in DOMAINS:
        return _response(400, {"message": f"domain は {sorted(DOMAINS)} のどれか"})

    items = _scan_all(_get_table())
    if domain:
        items = [q for q in items if q.get("domain") == domain]
    items.sort(key=lambda q: q["question_id"])
    return _response(200, {"count": len(items), "questions": items})
