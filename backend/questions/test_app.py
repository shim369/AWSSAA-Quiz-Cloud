"""app.py のテスト。偽のテーブルを使うので AWS にも boto3 にも依存しない。
実行: python3 -m unittest discover -s backend/questions
"""

import json
import os
import unittest
from decimal import Decimal

import app


class FakeTable:
    """scan を2ページに分けて返し、ページ送りの処理も確かめる。"""

    ITEMS = [
        {"question_id": "E0002", "domain": "cost", "related_keywords": [Decimal("5")]},
        {"question_id": "E0001", "domain": "secure", "related_keywords": []},
        {"question_id": "E0003", "domain": "cost", "related_keywords": []},
    ]

    def scan(self, **kwargs):
        if "ExclusiveStartKey" not in kwargs:
            return {"Items": self.ITEMS[:2], "LastEvaluatedKey": {"question_id": "E0001"}}
        return {"Items": self.ITEMS[2:]}


def call(query=None, headers=None, method="GET"):
    event = {
        "requestContext": {"http": {"method": method}},
        "queryStringParameters": query,
        "headers": headers or {},
    }
    res = app.lambda_handler(event)
    return res["statusCode"], json.loads(res["body"])


class HandlerTest(unittest.TestCase):
    def setUp(self):
        app._table = FakeTable()
        os.environ.pop("ORIGIN_SECRET", None)

    def test_all_questions_sorted_and_paged(self):
        status, body = call()
        self.assertEqual(status, 200)
        self.assertEqual([q["question_id"] for q in body["questions"]], ["E0001", "E0002", "E0003"])
        self.assertEqual(body["questions"][1]["related_keywords"], [5])  # Decimal が int になる

    def test_filter_by_domain(self):
        status, body = call({"domain": "cost"})
        self.assertEqual((status, body["count"]), (200, 2))

    def test_invalid_domain(self):
        self.assertEqual(call({"domain": "xxx"})[0], 400)

    def test_wrong_method(self):
        self.assertEqual(call(method="POST")[0], 405)

    def test_secret_header(self):
        os.environ["ORIGIN_SECRET"] = "test-secret"
        self.assertEqual(call()[0], 403)
        self.assertEqual(call(headers={"x-origin-verify": "wrong"})[0], 403)
        self.assertEqual(call(headers={"x-origin-verify": "test-secret"})[0], 200)


if __name__ == "__main__":
    unittest.main()
