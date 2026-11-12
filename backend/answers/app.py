"""回答の保存と集計をする Lambda(HTTP API v2 想定)。
  POST /api/answers          回答を DynamoDB(saa-answers)に1件保存する
  GET  /api/answers/summary  保存した回答を分野別に集計して返す

環境変数:
  TABLE_NAME     DynamoDB テーブル名(既定 saa-answers)
  ORIGIN_SECRET  設定すると、ヘッダー x-origin-verify が一致しない要求を 403 で拒否する
"""

import base64
import binascii
import hmac
import json
import os
import re
from datetime import datetime, timezone

DOMAINS = {"secure", "resilient", "performant", "cost"}
ID_RE = re.compile(r"^E\d{4}$")
USER = "me"  # 1人用なのでパーティションキーは固定値
MAX_BODY_BYTES = 2000  # 理由: 想定より大きい要求は、検証の前に捨てて無駄な処理を避ける
MAX_CHOICES = 8

_table = None


def _get_table():
    """boto3 は初回だけ読み込む(テストで偽のテーブルを差し込めるようにするため)。"""
    global _table
    if _table is None:
        import boto3

        _table = boto3.resource("dynamodb").Table(os.environ.get("TABLE_NAME", "saa-answers"))
    return _table


def _response(status: int, body) -> dict:
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"},
        "body": json.dumps(body, ensure_ascii=False),
    }


def _parse_body(event) -> dict | None:
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        try:
            raw = base64.b64decode(raw).decode("utf-8")
        except (binascii.Error, UnicodeDecodeError):
            return None
    if len(raw.encode("utf-8")) > MAX_BODY_BYTES:
        return None
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _validate(data: dict) -> str | None:
    """問題があればメッセージ、なければ None。"""
    if not isinstance(data.get("question_id"), str) or not ID_RE.match(data["question_id"]):
        return "question_id は E と4桁の数字"
    if data.get("domain") not in DOMAINS:
        return f"domain は {sorted(DOMAINS)} のどれか"
    selected = data.get("selected")
    if not isinstance(selected, list) or not 1 <= len(selected) <= MAX_CHOICES:
        return f"selected は1〜{MAX_CHOICES}個の整数の並び"
    # bool は int の仲間なので、明示的に除く
    if not all(isinstance(i, int) and not isinstance(i, bool) and 0 <= i < MAX_CHOICES for i in selected):
        return f"selected の各値は 0〜{MAX_CHOICES - 1} の整数"
    if len(set(selected)) != len(selected):
        return "selected に重複があります"
    if not isinstance(data.get("correct"), bool):
        return "correct は true か false"
    return None


def _summary() -> dict:
    """全回答を分野別に数える。1人用で件数が少ないので、Query を全ページ読んで Lambda 側で集計する。"""
    by_domain = {d: {"total": 0, "correct": 0} for d in sorted(DOMAINS)}
    kwargs = {
        "KeyConditionExpression": "#u = :u",
        # 理由: user は DynamoDB の予約語。必要な列だけ読んで転送量を減らす
        "ExpressionAttributeNames": {"#u": "user", "#d": "domain", "#c": "correct"},
        "ExpressionAttributeValues": {":u": USER},
        "ProjectionExpression": "#d, #c",
    }
    table = _get_table()
    while True:
        page = table.query(**kwargs)
        for item in page.get("Items", []):
            row = by_domain.get(item.get("domain"))
            if row is None:
                continue
            row["total"] += 1
            row["correct"] += 1 if item.get("correct") else 0
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    return {
        "total": sum(r["total"] for r in by_domain.values()),
        "correct": sum(r["correct"] for r in by_domain.values()),
        "by_domain": by_domain,
    }


def lambda_handler(event, context=None):
    secret = os.environ.get("ORIGIN_SECRET")
    if secret:
        given = (event.get("headers") or {}).get("x-origin-verify", "")
        if not hmac.compare_digest(given, secret):
            return _response(403, {"message": "forbidden"})

    http = event.get("requestContext", {}).get("http", {})
    if http.get("method") == "GET" and (http.get("path") or event.get("rawPath", "")).rstrip("/").endswith("/api/answers/summary"):
        return _response(200, _summary())

    if http.get("method") != "POST":
        return _response(405, {"message": "method not allowed"})

    data = _parse_body(event)
    if data is None:
        return _response(400, {"message": "本文は JSON オブジェクト(2KB 以内)で送ってください"})
    if (error := _validate(data)) is not None:
        return _response(400, {"message": error})

    # 回答日時はサーバー側で付ける(ブラウザの時計を信用しない)
    answered_at = datetime.now(timezone.utc).isoformat(timespec="milliseconds")
    _get_table().put_item(
        Item={
            "user": USER,
            "answered_at": answered_at,
            "question_id": data["question_id"],
            "domain": data["domain"],
            "selected": sorted(data["selected"]),
            "correct": data["correct"],
        }
    )
    return _response(201, {"answered_at": answered_at})
